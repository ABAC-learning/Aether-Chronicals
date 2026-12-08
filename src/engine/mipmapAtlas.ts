import { computeAlignedCellUV, generateMipmapLevelRGBA } from '../game/rules';
import type { AlignedUVRect } from '../game/types';

export interface MipmapAtlasOptions {
  width: number;  // Must be power-of-two (e.g. 512, 1024)
  height: number; // Must be power-of-two
  cellW: number;
  cellH: number;
  padPx?: number;
  pixelArtMag?: boolean;
}

/**
 * Power-of-two WebGL2 Texture Atlas with:
 * 1) 2px extruded border gutter around every sprite cell (zero UV bleed)
 * 2) Half-texel aligned UV calculation
 * 3) Full premultiplied-alpha mipmap pyramid uploaded per level (0..maxLevel)
 * 4) Trilinear mipmap filtering (LINEAR_MIPMAP_LINEAR) + optional anisotropic filtering
 */
export class MipmapAtlasTexture {
  readonly width: number;
  readonly height: number;
  readonly cellW: number;
  readonly cellH: number;
  readonly padPx: number;
  readonly cols: number;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private texture: WebGLTexture | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private dirty = true;
  private pixelArtMag: boolean;
  private maxAnisotropy = 1;

  constructor(opts: MipmapAtlasOptions) {
    this.width = opts.width;
    this.height = opts.height;
    this.cellW = opts.cellW;
    this.cellH = opts.cellH;
    this.padPx = opts.padPx ?? 2;
    this.cols = Math.floor(this.width / this.cellW);
    this.pixelArtMag = opts.pixelArtMag ?? true;

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    const context = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('2D context unavailable for atlas');
    context.imageSmoothingEnabled = false;
    this.ctx = context;
  }

  initGL(gl: WebGL2RenderingContext, isSoftwareGl: boolean) {
    this.gl = gl;
    this.texture = gl.createTexture();
    if (!this.texture) throw new Error('Failed to create WebGL texture');

    if (!isSoftwareGl) {
      const anisoExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (anisoExt) {
        const max = gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
        this.maxAnisotropy = Math.min(8, Math.max(1, max || 1));
      }
    }
    this.dirty = true;
  }

  drawCell(
    slotIndex: number,
    src: CanvasImageSource,
    srcW: number,
    srcH: number,
  ): AlignedUVRect {
    const col = slotIndex % this.cols;
    const row = Math.floor(slotIndex / this.cols);
    const dstX = col * this.cellW + this.padPx;
    const dstY = row * this.cellH + this.padPx;
    const innerW = Math.min(srcW, this.cellW - this.padPx * 2);
    const innerH = Math.min(srcH, this.cellH - this.padPx * 2);

    this.ctx.clearRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
    this.ctx.drawImage(src, 0, 0, srcW, srcH, dstX, dstY, innerW, innerH);

    // Extrude 2px edge gutter from the drawn sprite border so mipmapping/bilinear never samples empty black/alpha
    if (this.padPx > 0) {
      // Top & bottom border extrusion
      this.ctx.drawImage(this.canvas, dstX, dstY, innerW, 1, dstX, dstY - this.padPx, innerW, this.padPx);
      this.ctx.drawImage(this.canvas, dstX, dstY + innerH - 1, innerW, 1, dstX, dstY + innerH, innerW, this.padPx);
      // Left & right border extrusion (including corners)
      this.ctx.drawImage(this.canvas, dstX, dstY - this.padPx, 1, innerH + this.padPx * 2, dstX - this.padPx, dstY - this.padPx, this.padPx, innerH + this.padPx * 2);
      this.ctx.drawImage(this.canvas, dstX + innerW - 1, dstY - this.padPx, 1, innerH + this.padPx * 2, dstX + innerW, dstY - this.padPx, this.padPx, innerH + this.padPx * 2);
    }

    this.dirty = true;
    return computeAlignedCellUV(
      col,
      row,
      this.cellW,
      this.cellH,
      this.width,
      this.height,
      this.padPx,
      innerW,
      innerH,
    );
  }

  getCellUV(slotIndex: number, contentW?: number, contentH?: number): AlignedUVRect {
    const col = slotIndex % this.cols;
    const row = Math.floor(slotIndex / this.cols);
    return computeAlignedCellUV(
      col,
      row,
      this.cellW,
      this.cellH,
      this.width,
      this.height,
      this.padPx,
      contentW ?? this.cellW - this.padPx * 2,
      contentH ?? this.cellH - this.padPx * 2,
    );
  }

  bind(unit = 0) {
    if (!this.gl || !this.texture) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    if (this.dirty) {
      this.uploadMipmapChain();
      this.dirty = false;
    }
  }

  private uploadMipmapChain() {
    if (!this.gl || !this.texture) return;
    const gl = this.gl;
    const imgData = this.ctx.getImageData(0, 0, this.width, this.height);
    let levelData: Uint8Array = new Uint8Array(imgData.data.buffer);
    let w = this.width;
    let h = this.height;
    let level = 0;

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, levelData);

    // Build complete premultiplied-alpha mipmap pyramid down to 1x1
    while (w > 1 || h > 1) {
      const next = generateMipmapLevelRGBA(levelData, w, h);
      level++;
      w = next.width;
      h = next.height;
      levelData = next.data;
      gl.texImage2D(gl.TEXTURE_2D, level, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, levelData);
    }

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, level);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, this.pixelArtMag ? gl.NEAREST : gl.LINEAR);

    if (this.maxAnisotropy > 1) {
      const anisoExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (anisoExt) {
        gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, this.maxAnisotropy);
      }
    }
  }

  dispose() {
    if (this.gl && this.texture) {
      this.gl.deleteTexture(this.texture);
      this.texture = null;
    }
  }
}
