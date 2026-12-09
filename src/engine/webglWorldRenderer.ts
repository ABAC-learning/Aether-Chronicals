import { ITEMS_DEF, MONSTERS_DEF, PETS_DEF, SQUAD_CLASSES } from '../game/data';
import {
  buildCharacterFaceMeshTopology,
  createDefaultAppearance,
  getArmorTierPenalty,
  getArmorWarningColor,
  getMobLevelDiffStyle,
  type GroundLootTier,
  selectSpriteAnimFrame,
  WEATHER_DEFS,
} from '../game/rules';
import { getItemSvg } from '../game/svgIcons';
import type {
  AlignedUVRect,
  BuildingDef,
  CharacterAppearance,
  CityGuardEntity,
  EnemyEntity,
  EquipmentMap,
  FacialExpression,
  SquadRuntimeMember,
  TownNpcEntity,
  WeatherState,
  WildlifeEntity,
  WildlifeSpecies,
  WorldObject,
} from '../game/types';
import { BOSS_SANCTUARIES, getTile, MAP_H, MAP_W, TILE_SIZE, T_AETHER_DEEP } from '../game/worldMap';
import {
  CHAR_H,
  CHAR_TEX_H,
  CHAR_TEX_W,
  CHAR_W,
  FACE_BOX,
  FACE_TEX_H,
  FACE_TEX_W,
  INK_OUTLINE,
  renderCharacterLayerSet,
  renderCompositeCharacterCanvas,
} from './characterSprite';
import {
  drawCityGuardModel,
  drawClosedBuildingModel,
  drawCritterModel,
  drawMonsterModel,
  drawPetModel,
  drawWildlifeModel,
  drawWorldPropModel,
  MODEL_CELL_INNER,
  MONSTER_CELL_INNER,
} from './creatureSprite';
import { MipmapAtlasTexture } from './mipmapAtlas';
import { compileShaderProgram, INSTANCED_FRAG_SHADER, INSTANCED_VERT_SHADER } from './shaders';

const MAX_INSTANCES = 6144;
const INSTANCE_FLOATS = 16; // 4 x vec4

interface CharAtlasSlot {
  baseUv: AlignedUVRect;
  walkBaseUvs: [AlignedUVRect, AlignedUVRect];
  faceUvs: Record<FacialExpression, AlignedUVRect>;
  overlayUv: AlignedUVRect;
  lastUsedFrame: number;
}

export interface RenderFrameInput {
  camX: number;
  camY: number;
  zoom: number;
  shakeX: number;
  shakeY: number;
  viewW: number;
  viewH: number;
  nowSec: number;
  playerX: number;
  playerY: number;
  playerVisX: number;
  playerVisY: number;
  playerSpeech?: string | null;
  playerMoving?: boolean;
  playerAtkAnim?: number;
  playerHpPct: number;
  playerCombatLevel: number;
  partyArmorTiers: number[];
  skillingRadial?: { progress: number; secondsLeft: number; color: string; label: string; sub?: string } | null;
  playerAppearance: CharacterAppearance;
  playerEquipment: EquipmentMap;
  playerExpression: FacialExpression;
  activeWard: { c: string; t: string } | null;
  petActiveId: string | null;
  petStars: number;
  petVisX: number;
  petVisY: number;
  petMoving?: boolean;
  petFacing?: -1 | 1;
  daycarePets: { id: string; x: number; y: number }[];
  squadActive: boolean;
  squadRuntime: SquadRuntimeMember[];
  squadData: { id?: string; name: string; cls: string; appearance: CharacterAppearance; equipment: EquipmentMap }[];
  enemies: EnemyEntity[];
  guards: CityGuardEntity[];
  npcs: TownNpcEntity[];
  wildlife?: WildlifeEntity[];
  combatTargetUid: string | null;
  worldObjects: WorldObject[];
  buildings: BuildingDef[];
  groundLoot: {
    uid: string;
    x: number;
    y: number;
    itemId: string;
    qty: number;
    rare: boolean;
    lootTier: GroundLootTier;
    totalValue: number;
    color: string;
  }[];
  lavaHazards: { x: number; y: number; timer: number; kind?: string }[];
  projectiles: { sx: number; sy: number; tx: number; ty: number; progress: number; color: string }[];
  particles: { active: boolean; x: number; y: number; color: string; size: number; life: number; maxLife: number }[];
  hitsplats: { x: number; y: number; dmg: string; color: string; life: number }[];
  xpDrops: { label: string; color: string; life: number }[];
  hoverTile: { x: number; y: number } | null;
  hoverWorldPos?: { x: number; y: number } | null;
  hoverTargetKind?: 'enemy' | 'loot' | 'object' | 'guard' | 'npc' | null;
  weather?: WeatherState;
}

export function getEnemyArmorSkullPosition(enemy: EnemyEntity): { x: number; y: number } {
  const def = MONSTERS_DEF[enemy.typeId];
  const ex = enemy.visX * TILE_SIZE + 18;
  const ey = enemy.visY * TILE_SIZE + 18;
  const topY = ey - (def.isBoss ? 118 : def.isMiniBoss ? 84 : Math.max(28, def.size * 1.9));
  const barWidth = def.isBoss ? 116 : def.isMiniBoss ? 78 : 34;
  return { x: ex - barWidth / 2 - 12, y: topY + 3 };
}

const TERRAIN_RGB: Record<number, [number, number, number]> = {
  0: [0.255, 0.443, 0.196], // Haven grass
  1: [0.502, 0.447, 0.365], // Cobble plaza
  2: [0.133, 0.396, 0.62],  // Water
  3: [0.545, 0.353, 0.169], // Bridge wood
  4: [0.255, 0.259, 0.298], // Sunken ruins
  5: [0.184, 0.165, 0.149], // Stone cliff wall
  6: [0.173, 0.322, 0.196], // Mire marsh
  7: [0.173, 0.133, 0.133], // Volcanic ash
  8: [0.89, 0.34, 0.06],    // Molten lava
  9: [0.30, 0.24, 0.31],    // Crypt bridge
  10: [0.255, 0.443, 0.196],
  11: [0.60, 0.64, 0.68],   // Northern snowfield
  12: [0.415, 0.322, 0.216], // Pasture soil
  13: [0.145, 0.102, 0.24],  // Astral void
  14: [0.455, 0.306, 0.165], // Open-top interior oak floor
  15: [0.333, 0.357, 0.416], // Open-top interior slate floor
  16: [0.220, 0.235, 0.295], // Cutaway interior wall
  17: [0.184, 0.345, 0.165], // Deep woodland forest grass
  19: [0.165, 0.09, 0.27],   // Aether outer: blackened violet
  20: [0.105, 0.05, 0.19],   // Aether mid: deep purple-black
  21: [0.055, 0.02, 0.11],   // Aether deep: near-black void
};

export class WebGLWorldRenderer {
  private canvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private gl: WebGL2RenderingContext;
  readonly isSoftwareGl: boolean;

  private program: WebGLProgram;
  private uCamCenter: WebGLUniformLocation | null;
  private uInvHalfView: WebGLUniformLocation | null;
  private uAtlas: WebGLUniformLocation | null;

  private quadVao: WebGLVertexArrayObject;
  private faceMeshVao: WebGLVertexArrayObject;
  private faceIndexCount: number;
  private instanceBuffer: WebGLBuffer;
  private instanceData = new Float32Array(MAX_INSTANCES * INSTANCE_FLOATS);
  private instanceCount = 0;

  private worldAtlas: MipmapAtlasTexture;
  private creatureAtlas: MipmapAtlasTexture;
  private mobAtlas: MipmapAtlasTexture;
  private charAtlas: MipmapAtlasTexture;
  private npcAtlas: MipmapAtlasTexture;

  private tileUvs: AlignedUVRect[][] = [];
  private blendUvs!: { n: AlignedUVRect; s: AlignedUVRect; w: AlignedUVRect; e: AlignedUVRect };
  private propUvs = new Map<string, AlignedUVRect>();
  private critterUvs = new Map<string, AlignedUVRect>();
  private closedBuildingUvs = new Map<string, AlignedUVRect>();
  private monsterUvs = new Map<string, { frames: AlignedUVRect[]; worldSz: number }>();
  private guardUvs = new Map<string, AlignedUVRect[]>();
  private petUvs = new Map<string, AlignedUVRect[]>();
  private wildlifeUvs = new Map<WildlifeSpecies, AlignedUVRect[]>();
  private npcUvs = new Map<string, AlignedUVRect>();
  private fenceUv!: AlignedUVRect;
  private verticalFenceUv!: AlignedUVRect;
  private solidWhiteUv!: AlignedUVRect;
  private shadowDiscUv!: AlignedUVRect;
  private ringUv!: AlignedUVRect;
  private worldSlotCursor = 0;
  private creatureSlotCursor = 0;
  private mobSlotCursor = 0;
  private npcSlotCursor = 0;

  private charCache = new Map<string, CharAtlasSlot>();
  private lootSpriteCache = new Map<string, { img: HTMLImageElement; ready: boolean }>();
  private nextCharSlot = 0;
  private frameCounter = 0;

  private getLootSprite(itemId: string): HTMLImageElement | null {
    const cached = this.lootSpriteCache.get(itemId);
    if (cached) return cached.ready ? cached.img : null;
    const svg = getItemSvg(itemId, 32);
    if (!svg) return null;
    const img = new Image();
    const entry = { img, ready: false };
    this.lootSpriteCache.set(itemId, entry);
    img.onload = () => {
      entry.ready = true;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    return null;
  }

  constructor(canvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.overlayCanvas = overlayCanvas;
    const oCtx = overlayCanvas.getContext('2d');
    if (!oCtx) throw new Error('2D overlay context unavailable');
    this.overlayCtx = oCtx;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      premultipliedAlpha: false,
    });
    if (!gl) throw new Error('WebGL2 is required for Aetherglen rendering engine');
    this.gl = gl;

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);

    this.program = compileShaderProgram(gl, INSTANCED_VERT_SHADER, INSTANCED_FRAG_SHADER);
    this.uCamCenter = gl.getUniformLocation(this.program, 'uCamCenter');
    this.uInvHalfView = gl.getUniformLocation(this.program, 'uInvHalfView');
    this.uAtlas = gl.getUniformLocation(this.program, 'uAtlas');

    const instBuf = gl.createBuffer();
    if (!instBuf) throw new Error('Failed to create WebGL instance buffer');
    this.instanceBuffer = instBuf;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.instanceData.byteLength, gl.DYNAMIC_DRAW);

    this.quadVao = this.createQuadVao();
    const faceSetup = this.createFaceMeshVao();
    this.faceMeshVao = faceSetup.vao;
    this.faceIndexCount = faceSetup.indexCount;

    // 1) World Terrain & Blends Atlas (1024x1024, 64x64 cells)
    this.worldAtlas = new MipmapAtlasTexture({ width: 1024, height: 1024, cellW: 64, cellH: 64, padPx: 2, pixelArtMag: false });
    this.worldAtlas.initGL(gl, this.isSoftwareGl);

    // 2) Props, Critters & Covered Building Roofs Atlas (2048x1024, 128x128 cells = 128 slots)
    this.creatureAtlas = new MipmapAtlasTexture({ width: 2048, height: 1024, cellW: 128, cellH: 128, padPx: 2, pixelArtMag: true });
    this.creatureAtlas.initGL(gl, this.isSoftwareGl);

    // 3) 4-Frame Animated 2D Spritesheet Atlas for Monsters & Pets (2048x2048, 128x128 cells = 256 frames)
    this.mobAtlas = new MipmapAtlasTexture({ width: 2048, height: 2048, cellW: 128, cellH: 128, padPx: 2, pixelArtMag: true });
    this.mobAtlas.initGL(gl, this.isSoftwareGl);

    // 4) High-Resolution 5x Modular 3-Layer Character Atlas (2048x2048, 256x256 cells = 64 slots)
    this.charAtlas = new MipmapAtlasTexture({ width: 2048, height: 2048, cellW: 256, cellH: 256, padPx: 2, pixelArtMag: false });
    this.charAtlas.initGL(gl, this.isSoftwareGl);

    // 5) Dedicated Town NPC High-Detail Atlas (2048x1024, 256x256 cells = 32 slots)
    this.npcAtlas = new MipmapAtlasTexture({ width: 2048, height: 1024, cellW: 256, cellH: 256, padPx: 2, pixelArtMag: false });
    this.npcAtlas.initGL(gl, this.isSoftwareGl);

    this.bakeWorldAndCreatureAtlases();
  }

  private bindInstanceAttributes(gl: WebGL2RenderingContext) {
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    const stride = INSTANCE_FLOATS * 4;
    for (let loc = 3; loc <= 6; loc++) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, stride, (loc - 3) * 16);
      gl.vertexAttribDivisor(loc, 1);
    }
  }

  private createQuadVao(): WebGLVertexArrayObject {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create quad VAO');
    gl.bindVertexArray(vao);

    const verts = new Float32Array([
      0, 0, 0, 0, 0,
      0, 1, 0, 1, 0,
      1, 0, 1, 0, 0,
      1, 1, 1, 1, 0,
    ]);
    const indices = new Uint16Array([0, 1, 2, 2, 1, 3]);

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);

    const ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    this.bindInstanceAttributes(gl);
    gl.bindVertexArray(null);
    return vao;
  }

  private createFaceMeshVao(): { vao: WebGLVertexArrayObject; indexCount: number } {
    const gl = this.gl;
    const topo = buildCharacterFaceMeshTopology();
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create face mesh VAO');
    gl.bindVertexArray(vao);

    const interleaved = new Float32Array(topo.vertexCount * 5);
    for (let i = 0; i < topo.vertexCount; i++) {
      interleaved[i * 5] = topo.positions[i * 2];
      interleaved[i * 5 + 1] = topo.positions[i * 2 + 1];
      interleaved[i * 5 + 2] = topo.uvs[i * 2];
      interleaved[i * 5 + 3] = topo.uvs[i * 2 + 1];
      interleaved[i * 5 + 4] = topo.pinWeights[i];
    }

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);

    const ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, topo.indices, gl.STATIC_DRAW);

    this.bindInstanceAttributes(gl);
    gl.bindVertexArray(null);
    return { vao, indexCount: topo.indices.length };
  }

  private allocWorldCell(drawFn: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): AlignedUVRect {
    const slot = this.worldSlotCursor++;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    drawFn(g, w, h);
    return this.worldAtlas.drawCell(slot, c, w, h);
  }

  private allocCreatureCell(drawFn: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): AlignedUVRect {
    const slot = this.creatureSlotCursor++;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    drawFn(g, w, h);
    return this.creatureAtlas.drawCell(slot, c, w, h);
  }

  private allocMobCell(drawFn: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): AlignedUVRect {
    const slot = this.mobSlotCursor++;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    drawFn(g, w, h);
    return this.mobAtlas.drawCell(slot, c, w, h);
  }

  private bakeWorldAndCreatureAtlases() {
    this.solidWhiteUv = this.allocWorldCell((g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
    }, 16, 16);

    this.shadowDiscUv = this.allocWorldCell((g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(14, 12, 28, 0.52)');
      grad.addColorStop(0.7, 'rgba(14, 12, 28, 0.28)');
      grad.addColorStop(1, 'rgba(14, 12, 28, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }, 32, 32);

    this.ringUv = this.allocWorldCell((g, w, h) => {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2.6;
      g.beginPath();
      g.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, Math.PI * 2);
      g.stroke();
    }, 48, 24);

    // Feathered directional edge-blend gradients (eliminate harsh square grid lines between biomes)
    const makeEdgeBlend = (x0: number, y0: number, x1: number, y1: number) =>
      this.allocWorldCell((g, w, h) => {
        const grad = g.createLinearGradient(x0 * w, y0 * h, x1 * w, y1 * h);
        grad.addColorStop(0, 'rgba(255,255,255,0.88)');
        grad.addColorStop(0.35, 'rgba(255,255,255,0.38)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      }, TILE_SIZE, TILE_SIZE);

    this.blendUvs = {
      n: makeEdgeBlend(0, 0, 0, 1),
      s: makeEdgeBlend(0, 1, 0, 0),
      w: makeEdgeBlend(0, 0, 1, 0),
      e: makeEdgeBlend(1, 0, 0, 0),
    };

    // Seamless continuous wooden fence prop (drawn over blended grass instead of boxy tile)
    this.fenceUv = this.allocWorldCell((g, w, h) => {
      g.fillStyle = '#784b22'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.2;
      g.fillRect(0, 14, w, 5); g.strokeRect(-1, 14, w + 2, 5);
      g.fillRect(6, 5, 6, h - 8); g.strokeRect(6, 5, 6, h - 8);
      g.fillRect(24, 5, 6, h - 8); g.strokeRect(24, 5, 6, h - 8);
    }, TILE_SIZE, TILE_SIZE);
    this.verticalFenceUv = this.allocWorldCell((g, w, h) => {
      g.fillStyle = '#784b22'; g.strokeStyle = INK_OUTLINE; g.lineWidth = 1.2;
      g.fillRect(14, 0, 5, h); g.strokeRect(14, -1, 5, h + 2);
      g.fillRect(8, 6, 14, 6); g.strokeRect(8, 6, 14, 6);
      g.fillRect(8, 24, 14, 6); g.strokeRect(8, 24, 14, 6);
    }, TILE_SIZE, TILE_SIZE);

    // Seamless ground textures, open-top building interiors, woodland, and plaza paving
    for (let t = 0; t <= T_AETHER_DEEP; t++) {
      this.tileUvs[t] = [];
      for (let v = 0; v < 4; v++) {
        this.tileUvs[t][v] = this.allocWorldCell((g) => {
          switch (t) {
            case 0:
            case 10:
              g.fillStyle = '#417132';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(104, 159, 68, 0.35)';
              g.beginPath(); g.arc(8 + v * 6, 10 + (v % 2) * 9, 5, 0, Math.PI * 2); g.fill();
              g.fillStyle = '#538a40';
              g.fillRect(6 + v * 5, 7 + (v % 2) * 10, 2, 3);
              g.fillRect(22 - v * 3, 24, 2, 3);
              if (v === 2) { g.fillStyle = '#fde047'; g.beginPath(); g.arc(11, 22, 1.8, 0, Math.PI * 2); g.fill(); }
              if (v === 3) { g.fillStyle = '#f9a8d4'; g.beginPath(); g.arc(24, 11, 1.8, 0, Math.PI * 2); g.fill(); }
              break;
            case 1:
              g.fillStyle = '#80725d';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(255,255,255,0.06)';
              g.beginPath(); g.ellipse(10 + v * 5, 11, 5, 3.5, 0.3, 0, Math.PI * 2); g.fill();
              g.fillStyle = 'rgba(42, 34, 26, 0.16)';
              g.beginPath(); g.ellipse(24 - v * 4, 24, 5.5, 4, -0.2, 0, Math.PI * 2); g.fill();
              break;
            case 2:
              g.fillStyle = '#22659e';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(186, 230, 253, 0.22)';
              g.beginPath(); g.ellipse(10 + v * 5, 10 + (v & 1) * 8, 7, 1.8, 0, 0, Math.PI * 2); g.fill();
              g.beginPath(); g.ellipse(20 - v * 3, 25, 8, 1.8, 0, 0, Math.PI * 2); g.fill();
              break;
            case 3:
              g.fillStyle = '#8b5a2b';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = '#9c6836';
              for (let y = 3; y < TILE_SIZE; y += 9) g.fillRect(0, y, TILE_SIZE, 6);
              g.fillStyle = 'rgba(45, 25, 10, 0.35)';
              for (let y = 8; y < TILE_SIZE; y += 9) g.fillRect(0, y, TILE_SIZE, 1.5);
              break;
            case 4:
              g.fillStyle = '#41424c';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(255,255,255,0.05)';
              g.beginPath(); g.arc(10 + v * 4, 14, 5, 0, Math.PI * 2); g.fill();
              if (v === 1) { g.fillStyle = 'rgba(77, 124, 15, 0.45)'; g.beginPath(); g.arc(9, 26, 4.5, 0, Math.PI * 2); g.fill(); }
              break;
            case 5:
              g.fillStyle = '#2e2925';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = '#47403a';
              g.beginPath(); g.roundRect(2, 2, TILE_SIZE - 4, TILE_SIZE - 6, 6); g.fill();
              g.fillStyle = '#5c534c';
              g.beginPath(); g.roundRect(4, 3, TILE_SIZE - 8, 7, 4); g.fill();
              break;
            case 6:
              g.fillStyle = '#2c5231';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(77, 124, 15, 0.32)';
              g.beginPath(); g.arc(12 + v * 3, 21, 5, 0, Math.PI * 2); g.fill();
              g.fillStyle = '#4d7c0f';
              g.fillRect(7 + v * 3, 17, 2, 6); g.fillRect(10 + v * 3, 15, 2, 8);
              break;
            case 7:
              g.fillStyle = '#2c2222';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(90, 62, 58, 0.25)';
              g.beginPath(); g.arc(14 + v * 3, 15, 6, 0, Math.PI * 2); g.fill();
              if (v === 1 || v === 3) {
                g.strokeStyle = 'rgba(234, 88, 12, 0.28)'; g.lineWidth = 1.4;
                g.beginPath(); g.moveTo(6, 9); g.lineTo(16, 15); g.lineTo(25, 25); g.stroke();
              }
              break;
            case 8:
              g.fillStyle = '#dc520c';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(253, 224, 71, 0.45)';
              g.beginPath(); g.ellipse(12 + v * 4, 12 + (v & 1) * 9, 8, 3.5, 0.25, 0, Math.PI * 2); g.fill();
              break;
            case 9:
              g.fillStyle = '#4c3e4f';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = '#604f64';
              for (let y = 3; y < TILE_SIZE; y += 9) g.fillRect(0, y, TILE_SIZE, 6);
              g.fillStyle = '#f59e0b';
              g.fillRect(3, 5, 2, 2); g.fillRect(31, 5, 2, 2);
              break;
            case 11:
              g.fillStyle = '#98a2ad';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(241, 245, 249, 0.28)';
              g.beginPath(); g.ellipse(14 + v * 3, 15, 7, 4, 0.2, 0, Math.PI * 2); g.fill();
              break;
            case 12:
              g.fillStyle = '#695238';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(83, 63, 41, 0.35)';
              g.beginPath(); g.arc(10 + v * 4, 14 + (v & 1) * 8, 4.5, 0, Math.PI * 2); g.fill();
              break;
            case 13:
              g.fillStyle = '#251a3d';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = v % 2 === 0 ? 'rgba(192, 132, 252, 0.42)' : 'rgba(56, 189, 248, 0.38)';
              g.beginPath(); g.arc(8 + v * 5, 10 + v * 3, 1.5, 0, Math.PI * 2); g.fill();
              break;
            case 14:
              // Refined honed oak plank interior floor for open-top town buildings
              g.fillStyle = '#6c4827';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              for (let y = 1; y < TILE_SIZE; y += 10) {
                g.fillStyle = (y / 10) % 2 === 0 ? '#7d5530' : '#734d2a';
                g.fillRect(0, y, TILE_SIZE, 8.5);
                g.fillStyle = 'rgba(255, 224, 178, 0.08)';
                g.fillRect(0, y, TILE_SIZE, 1.4);
                g.fillStyle = 'rgba(30, 16, 6, 0.32)';
                g.fillRect(0, y + 8.5, TILE_SIZE, 1.5);
              }
              g.fillStyle = 'rgba(28, 15, 6, 0.34)';
              g.fillRect((v * 11 + 9) % (TILE_SIZE - 4), (v % 2) * 20, 1.4, 10);
              break;
            case 15:
              // Dressed slate flagstone interior floor with beveled ashlar seams
              g.fillStyle = '#474e5e';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = '#5a6275';
              g.fillRect(2, 2, 18, 18);
              g.fillRect(22, 22, 18, 18);
              g.fillStyle = '#505769';
              g.fillRect(22, 2, 18, 18);
              g.fillRect(2, 22, 18, 18);
              g.fillStyle = 'rgba(255, 255, 255, 0.1)';
              g.fillRect(3, 3, 16, 2);
              g.fillRect(23, 23, 16, 2);
              g.fillStyle = 'rgba(18, 22, 32, 0.28)';
              g.fillRect(2, 19, 18, 1.5);
              g.fillRect(22, 39, 18, 1.5);
              break;
            case 16:
              // Tidy architectural cutaway wall with stone parapet cap & timber cornice trim
              g.fillStyle = '#232836';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = '#4a536b';
              g.fillRect(1, 2, TILE_SIZE - 2, 14);
              g.fillStyle = '#7b87a8';
              g.fillRect(2, 3, TILE_SIZE - 4, 3.5);
              // Subtle ashlar stone joints along parapet top
              g.fillStyle = 'rgba(20, 24, 36, 0.45)';
              g.fillRect(14, 2, 1.5, 14);
              g.fillRect(28, 2, 1.5, 14);
              // Warm timber cornice trim separating wall cap from lower masonry
              g.fillStyle = '#78502b';
              g.fillRect(1, 15, TILE_SIZE - 2, 3);
              g.fillStyle = '#343b4f';
              g.fillRect(1, 18, TILE_SIZE - 2, TILE_SIZE - 19);
              g.fillStyle = 'rgba(15, 18, 28, 0.48)';
              g.fillRect(0, 28, TILE_SIZE, 1.8);
              break;
            case 17:
              // Lush deep woodland floor with dappled fern & clover texture
              g.fillStyle = '#2f582a';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(72, 128, 56, 0.38)';
              g.beginPath(); g.arc(10 + v * 5, 11 + (v % 2) * 10, 6.5, 0, Math.PI * 2); g.fill();
              g.fillStyle = '#3c6e34';
              g.fillRect(8 + v * 4, 8 + (v % 2) * 9, 2, 4);
              g.fillRect(24 - v * 3, 25, 2, 4);
              g.fillStyle = 'rgba(26, 48, 24, 0.26)';
              g.beginPath(); g.arc(27 - v * 4, 15 + (v & 1) * 7, 5, 0, Math.PI * 2); g.fill();
              break;
            case 18:
              g.fillStyle = '#a69a82';
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = '#b7aa91';
              g.fillRect(2, 2, 18, 18);
              g.fillRect(22, 22, 18, 18);
              g.fillStyle = '#afa288';
              g.fillRect(22, 2, 18, 18);
              g.fillRect(2, 22, 18, 18);
              g.fillStyle = 'rgba(244, 232, 204, 0.24)';
              g.fillRect(3, 3, 16, 1.5);
              g.fillRect(23, 23, 16, 1.5);
              g.fillStyle = 'rgba(68, 56, 42, 0.22)';
              g.fillRect(2, 19, 18, 1.5);
              g.fillRect(22, 39, 18, 1.5);
              if (v === 3) {
                g.fillStyle = 'rgba(244, 232, 204, 0.32)';
                g.beginPath(); g.arc(11, 11, 2, 0, Math.PI * 2); g.fill();
              }
              break;
            case 19:
            case 20:
            case 21: {
              // Aether Zone ground: blackened violet earth, darker and redder with depth
              const base = t === 19 ? '#2a1a45' : t === 20 ? '#1d0f33' : '#120820';
              const speck = t === 19 ? 'rgba(167,139,250,0.22)' : t === 20 ? 'rgba(192,132,252,0.2)' : 'rgba(251,113,133,0.18)';
              g.fillStyle = base;
              g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
              g.fillStyle = 'rgba(0,0,0,0.28)';
              g.beginPath(); g.ellipse(10 + v * 6, 12 + (v % 2) * 9, 8, 5, 0.4, 0, Math.PI * 2); g.fill();
              g.fillStyle = speck;
              g.fillRect(6 + v * 5, 8 + (v % 2) * 10, 2, 2);
              g.fillRect(24 - v * 3, 24, 2, 2);
              g.fillRect(14 + v * 2, 29 - v * 4, 1.5, 1.5);
              if (v === 3) { g.fillStyle = speck; g.fillRect(4, 18, 6, 1); g.fillRect(8, 19, 1, 4); }
              break;
            }
          }
        }, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  private getMonsterFramesUV(typeId: string): { frames: AlignedUVRect[]; worldSz: number } | null {
    const hit = this.monsterUvs.get(typeId);
    if (hit) return hit;
    const def = MONSTERS_DEF[typeId];
    if (!def) return null;
    const worldSz = def.isBoss ? 196 : def.isMiniBoss ? 148 : Math.max(66, Math.round(def.size * 4.5));
    const frames: AlignedUVRect[] = ([0, 1, 2, 3] as const).map((f) =>
      this.allocMobCell((g, w, h) => {
        drawMonsterModel(g, def.spriteBaseId ? { ...def, id: def.spriteBaseId } : def, f);
        if (def.spriteBaseId) {
          g.save();
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = 'rgba(126, 34, 206, 0.38)';
          g.fillRect(0, 0, w, h);
          g.restore();
        }
      }, MONSTER_CELL_INNER, MONSTER_CELL_INNER),
    );
    const entry = { frames, worldSz };
    this.monsterUvs.set(typeId, entry);
    return entry;
  }

  private getGuardFramesUV(armorColor: string, plumeColor: string): AlignedUVRect[] {
    const key = `${armorColor}:${plumeColor}`;
    const hit = this.guardUvs.get(key);
    if (hit) return hit;
    const frames: AlignedUVRect[] = ([0, 1, 2, 3] as const).map((f) =>
      this.allocMobCell((g) => drawCityGuardModel(g, armorColor, plumeColor, f), MONSTER_CELL_INNER, MONSTER_CELL_INNER),
    );
    this.guardUvs.set(key, frames);
    return frames;
  }

  private getPetFramesUV(petId: string): AlignedUVRect[] | null {
    const hit = this.petUvs.get(petId);
    if (hit) return hit;
    const def = PETS_DEF[petId];
    if (!def) return null;
    const frames: AlignedUVRect[] = ([0, 1, 2, 3] as const).map((f) =>
      this.allocMobCell((g) => drawPetModel(g, def, f), 84, 84),
    );
    this.petUvs.set(petId, frames);
    return frames;
  }

  private getWildlifeFramesUV(species: WildlifeSpecies): AlignedUVRect[] {
    const hit = this.wildlifeUvs.get(species);
    if (hit) return hit;
    const frames: AlignedUVRect[] = ([0, 1, 2, 3] as const).map((f) =>
      this.allocMobCell((g) => drawWildlifeModel(g, species, f), 72, 72),
    );
    this.wildlifeUvs.set(species, frames);
    return frames;
  }

  private getClosedBuildingUV(b: BuildingDef): AlignedUVRect {
    const key = `closed:${b.roofColor || '#7f1d1d'}:${b.trimColor || '#d6b37c'}`;
    const hit = this.closedBuildingUvs.get(key);
    if (hit) return hit;
    const uv = this.allocCreatureCell((g) => drawClosedBuildingModel(g, b), MODEL_CELL_INNER, MODEL_CELL_INNER);
    this.closedBuildingUvs.set(key, uv);
    return uv;
  }

  private getPropUV(o: WorldObject): AlignedUVRect {
    const key =
      o.type === 'tree'
        ? o.depleted ? 'tree_stump' : 'tree:' + o.color + ':' + o.resId
        : o.type === 'rock'
          ? o.depleted ? 'rock_dep' : 'rock:' + o.color
          : o.type === 'shrine'
            ? 'shrine'
            : o.type === 'waypoint'
              ? 'wp:' + o.wpId
              : o.type === 'campfire'
                ? 'campfire'
                : o.type === 'dummy'
                  ? 'dummy'
                  : o.type === 'landmark'
                    ? 'lm:' + o.resId
                    : 'st:' + (o.station || o.id);

    const hit = this.propUvs.get(key);
    if (hit) return hit;

    const uv = this.allocCreatureCell((g) => drawWorldPropModel(g, o), MODEL_CELL_INNER, MODEL_CELL_INNER);
    this.propUvs.set(key, uv);
    return uv;
  }

  private getCritterUV(color: string): AlignedUVRect {
    const key = color || '#ef4444';
    const hit = this.critterUvs.get(key);
    if (hit) return hit;
    const uv = this.allocCreatureCell((g) => drawCritterModel(g, key), 60, 60);
    this.critterUvs.set(key, uv);
    return uv;
  }

  private getNpcUV(npc: TownNpcEntity): AlignedUVRect {
    const hit = this.npcUvs.get(npc.uid);
    if (hit) return hit;
    const slot = this.npcSlotCursor % 32;
    this.npcSlotCursor++;
    const canvas = renderCompositeCharacterCanvas(npc.appearance, npc.equipment, 'neutral');
    const uv = this.npcAtlas.drawCell(slot, canvas, CHAR_TEX_W, CHAR_TEX_H);
    this.npcUvs.set(npc.uid, uv);
    return uv;
  }

  private getOrBakeCharacterSlot(app: CharacterAppearance, eq: EquipmentMap): CharAtlasSlot {
    const key = JSON.stringify({
      r: app.race,
      b: app.bodyType,
      s: app.skin,
      ear: app.earStyle,
      face: app.faceShape,
      n: app.noseStyle,
      ls: app.lipStyle,
      lc: app.lipColor,
      ec: app.eyeColor,
      hs: app.hairStyle,
      hc: app.hairColor,
      fh: app.facialHair,
      cs: app.chestScale,
      hs2: app.hipScale,
      oc: app.outfitColor,
      os: app.outfitStyle,
      eq,
    });
    const existing = this.charCache.get(key);
    if (existing) {
      existing.lastUsedFrame = this.frameCounter;
      return existing;
    }

    if (this.nextCharSlot + 9 > 64) {
      this.charCache.clear();
      this.nextCharSlot = 0;
    }

    const baseSlot = this.nextCharSlot++;
    const overlaySlot = this.nextCharSlot++;
    const neutralLayers = renderCharacterLayerSet(app, eq, 'neutral');
    const baseUv = this.charAtlas.drawCell(baseSlot, neutralLayers.baseCanvas, CHAR_TEX_W, CHAR_TEX_H);
    const overlayUv = this.charAtlas.drawCell(overlaySlot, neutralLayers.overlayCanvas, CHAR_TEX_W, CHAR_TEX_H);
    const walkBaseUvs = ([0, 1] as const).map((phase) => {
      const walkSlot = this.nextCharSlot++;
      const walkLayers = renderCharacterLayerSet(app, eq, 'neutral', phase);
      return this.charAtlas.drawCell(walkSlot, walkLayers.baseCanvas, CHAR_TEX_W, CHAR_TEX_H);
    }) as [AlignedUVRect, AlignedUVRect];

    const faceUvs = {} as Record<FacialExpression, AlignedUVRect>;
    const expressions: FacialExpression[] = ['neutral', 'blink', 'happy', 'fierce', 'hurt'];
    for (const ex of expressions) {
      const fSlot = this.nextCharSlot++;
      const layers = ex === 'neutral' ? neutralLayers : renderCharacterLayerSet(app, eq, ex);
      faceUvs[ex] = this.charAtlas.drawCell(fSlot, layers.faceCanvas, FACE_TEX_W, FACE_TEX_H);
    }

    const slotData: CharAtlasSlot = {
      baseUv,
      walkBaseUvs,
      faceUvs,
      overlayUv,
      lastUsedFrame: this.frameCounter,
    };
    this.charCache.set(key, slotData);
    return slotData;
  }

  private pushInstance(
    cx: number,
    cy: number,
    w: number,
    h: number,
    uv: AlignedUVRect,
    bobY = 0,
    squashX = 1,
    squashY = 1,
    morphY = 0,
    r = 1,
    g = 1,
    b = 1,
    flash = 0,
  ) {
    if (this.instanceCount >= MAX_INSTANCES) return;
    const o = this.instanceCount * INSTANCE_FLOATS;
    const d = this.instanceData;
    d[o] = cx;
    d[o + 1] = cy;
    d[o + 2] = w;
    d[o + 3] = h;
    d[o + 4] = uv.u0;
    d[o + 5] = uv.v0;
    d[o + 6] = uv.u1;
    d[o + 7] = uv.v1;
    d[o + 8] = bobY;
    d[o + 9] = squashX;
    d[o + 10] = squashY;
    d[o + 11] = morphY;
    d[o + 12] = r;
    d[o + 13] = g;
    d[o + 14] = b;
    d[o + 15] = flash;
    this.instanceCount++;
  }

  private flushBatch(vao: WebGLVertexArrayObject, indexCount: number, atlas: MipmapAtlasTexture) {
    if (this.instanceCount === 0) return;
    const gl = this.gl;
    atlas.bind(0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData.subarray(0, this.instanceCount * INSTANCE_FLOATS));
    gl.bindVertexArray(vao);
    gl.drawElementsInstanced(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0, this.instanceCount);
    this.instanceCount = 0;
  }

  private hexToRgbNorm(hex: string): [number, number, number] {
    let c = (hex || '#ffffff').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    const n = parseInt(c, 16);
    if (Number.isNaN(n)) return [1, 1, 1];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  resize(cssWidth: number, cssHeight: number) {
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.floor(cssWidth * dpr));
    const ph = Math.max(1, Math.floor(cssHeight * dpr));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    if (this.overlayCanvas.width !== pw || this.overlayCanvas.height !== ph) {
      this.overlayCanvas.width = pw;
      this.overlayCanvas.height = ph;
    }
    this.gl.viewport(0, 0, pw, ph);
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(frame: RenderFrameInput) {
    this.frameCounter++;
    const gl = this.gl;
    const { viewW, viewH, zoom, camX, camY, shakeX, shakeY, nowSec } = frame;

    gl.clearColor(0.05, 0.07, 0.05, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.uniform2f(this.uCamCenter, camX + shakeX, camY + shakeY);
    gl.uniform2f(this.uInvHalfView, (2.0 * zoom) / Math.max(1, viewW), (2.0 * zoom) / Math.max(1, viewH));
    gl.uniform1i(this.uAtlas, 0);

    const halfW = viewW / (2 * zoom);
    const halfH = viewH / (2 * zoom);
    const viewLeft = camX + shakeX - halfW;
    const viewTop = camY + shakeY - halfH;
    const minTx = Math.max(0, Math.floor(viewLeft / TILE_SIZE) - 1);
    const maxTx = Math.min(MAP_W - 1, Math.ceil((viewLeft + halfW * 2) / TILE_SIZE) + 1);
    const minTy = Math.max(0, Math.floor(viewTop / TILE_SIZE) - 1);
    const maxTy = Math.min(MAP_H - 1, Math.ceil((viewTop + halfH * 2) / TILE_SIZE) + 1);
    const waterFlip = Math.floor(nowSec * 2) & 1;

    // === PASS 1: Seamless Blended Terrain, Hazards, Ground Rings, Loot, Particles ===
    this.instanceCount = 0;
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const t = getTile(tx, ty);
        const variant =
          t === 2 || t === 8
            ? ((tx * 7 + ty * 13) & 2) + (waterFlip ? 1 : 0)
            : (tx * 7 + ty * 13) & 3;
        const cx = tx * TILE_SIZE + TILE_SIZE / 2;
        const cy = ty * TILE_SIZE + TILE_SIZE / 2;
        this.pushInstance(cx, cy, TILE_SIZE, TILE_SIZE, this.tileUvs[t][variant]);

        // Soft feathered edge blending where neighboring biomes meet (keep building interiors 14..16 sharp)
        const normT = t === 10 ? 0 : t;
        const isInterior = (v: number) => v >= 14 && v <= 16;
        if (!isInterior(normT)) {
          const blendNeighbor = (nx: number, ny: number, edgeUv: AlignedUVRect) => {
            const ntRaw = getTile(nx, ny);
            const nt = ntRaw === 10 ? 0 : ntRaw;
            if (nt === normT || isInterior(nt)) return;
            if (nt === 2 || nt === 8 || nt === 5) return;
            if (normT === 2) {
              this.pushInstance(cx, cy, TILE_SIZE, TILE_SIZE, edgeUv, 0, 1, 1, 0, 0.72, 0.64, 0.45);
            } else if (normT === 8) {
              this.pushInstance(cx, cy, TILE_SIZE, TILE_SIZE, edgeUv, 0, 1, 1, 0, 0.96, 0.42, 0.08);
            } else if (nt < normT || nt === 0) {
              const rgb = TERRAIN_RGB[nt];
              if (rgb) {
                this.pushInstance(cx, cy, TILE_SIZE, TILE_SIZE, edgeUv, 0, 1, 1, 0, rgb[0], rgb[1], rgb[2]);
              }
            }
          };
          blendNeighbor(tx, ty - 1, this.blendUvs.n);
          blendNeighbor(tx, ty + 1, this.blendUvs.s);
          blendNeighbor(tx - 1, ty, this.blendUvs.w);
          blendNeighbor(tx + 1, ty, this.blendUvs.e);
        }

        if (t === 10) {
          const horizontal = getTile(tx - 1, ty) === 10 || getTile(tx + 1, ty) === 10;
          this.pushInstance(cx, cy, TILE_SIZE, TILE_SIZE, horizontal ? this.fenceUv : this.verticalFenceUv);
        }
      }
    }

    if (minTx <= 15 && maxTx >= 7 && minTy <= 12 && maxTy >= 7) {
      const rx = 11 * TILE_SIZE;
      const ry = 9.5 * TILE_SIZE;
      this.pushInstance(rx, ry, TILE_SIZE * 8, TILE_SIZE * 4.5, this.solidWhiteUv, 0, 1, 1, 0, 0.72, 0.52, 0.20);
      this.pushInstance(rx, ry, TILE_SIZE * 7.7, TILE_SIZE * 4.2, this.solidWhiteUv, 0, 1, 1, 0, 0.36, 0.09, 0.14);
      this.pushInstance(rx, ry, TILE_SIZE * 7.2, TILE_SIZE * 3.7, this.solidWhiteUv, 0, 1, 1, 0, 0.55, 0.18, 0.20);
      this.pushInstance(rx, ry, TILE_SIZE * 1.4, TILE_SIZE * 1.4, this.solidWhiteUv, 0, 1, 1, 0, 0.85, 0.67, 0.30);
      this.pushInstance(rx, ry, TILE_SIZE * 0.8, TILE_SIZE * 0.8, this.solidWhiteUv, 0, 1, 1, 0, 0.45, 0.12, 0.17);
    }

    // Lava/Void Hazards
    for (const h of frame.lavaHazards) {
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 12);
      const isVoid = h.kind === 'void';
      this.pushInstance(
        h.x * TILE_SIZE + TILE_SIZE / 2,
        h.y * TILE_SIZE + TILE_SIZE / 2,
        TILE_SIZE * 3,
        TILE_SIZE * 3,
        this.solidWhiteUv,
        0, 1, 1, 0,
        isVoid ? 0.65 : 0.98,
        isVoid ? 0.33 : 0.45,
        isVoid ? 0.96 : 0.08 + pulse * 0.15,
        0,
      );
    }

    // World Fishing Spots, Loot, Hover Ring & Shadows
    for (const o of frame.worldObjects) {
      if (o.x < minTx - 2 || o.x > maxTx + 2 || o.y < minTy - 2 || o.y > maxTy + 2) continue;
      const cx = o.x * TILE_SIZE + TILE_SIZE / 2;
      const cy = o.y * TILE_SIZE + TILE_SIZE / 2;
      if (o.type === 'fish') {
        if (o.depleted) {
          // Quiet muted still-water patch when shoal is depleted (detailed empty-spot sprite drawn in overlay pass)
          this.pushInstance(cx, cy, 22, 12, this.shadowDiscUv, 0, 1, 1, 0, 0.14, 0.23, 0.33);
        } else {
          const bob = Math.sin(nowSec * 4 + o.x) * 2.5;
          const [r, g, b] = this.hexToRgbNorm(o.color);
          this.pushInstance(cx, cy, 24 + bob, 14 + bob * 0.5, this.ringUv, 0, 1, 1, 0, 0.72, 0.9, 0.99);
          this.pushInstance(cx + bob, cy, 10, 10, this.shadowDiscUv, 0, 1, 1, 0, r, g, b);
        }
      }
    }

    // Open-top building doorway welcome mats (oriented to N/S vs E/W doorway opening)
    for (const b of frame.buildings) {
      if (b.kind !== 'open' || b.doorX === undefined || b.doorY === undefined) continue;
      if (b.doorX < minTx - 2 || b.doorX > maxTx + 2 || b.doorY < minTy - 2 || b.doorY > maxTy + 2) continue;
      const isVertDoor = b.doorX === b.x || b.doorX === b.x + b.w - 1;
      const rw = isVertDoor ? TILE_SIZE * 0.64 : TILE_SIZE * 0.94;
      const rh = isVertDoor ? TILE_SIZE * 0.94 : TILE_SIZE * 0.64;
      const dx = (b.doorX + 0.5) * TILE_SIZE;
      const dy = (b.doorY + 0.5) * TILE_SIZE;
      this.pushInstance(dx, dy, rw + 4, rh + 4, this.solidWhiteUv, 0, 1, 1, 0, 0.24, 0.16, 0.10);
      this.pushInstance(dx, dy, rw, rh, this.solidWhiteUv, 0, 1, 1, 0, 0.72, 0.55, 0.22);
      this.pushInstance(dx, dy, rw - 5, rh - 5, this.solidWhiteUv, 0, 1, 1, 0, 0.48, 0.17, 0.16);
    }

    // Soft Ground Cursor Ring (replaces rigid square tile grid box)
    if (frame.hoverWorldPos && !frame.hoverTargetKind) {
      this.pushInstance(frame.hoverWorldPos.x, frame.hoverWorldPos.y, 26, 12, this.ringUv, 0, 1, 1, 0, 0.98, 0.85, 0.25);
    }

    // Ground Loot subtle contact shadow discs in WebGL pass (actual item sprites & rare/valuable beams render crisply in overlay pass)
    for (const glt of frame.groundLoot) {
      if (glt.x < minTx - 2 || glt.x > maxTx + 2 || glt.y < minTy - 2 || glt.y > maxTy + 2) continue;
      const gx = glt.x * TILE_SIZE + 18;
      const gy = glt.y * TILE_SIZE + 22;
      this.pushInstance(gx, gy, glt.lootTier === 'normal' ? 20 : 26, glt.lootTier === 'normal' ? 9 : 12, this.shadowDiscUv);
    }

    // Combat Target & Boss Sanctuary Rings under Enemies
    for (const e of frame.enemies) {
      const def = MONSTERS_DEF[e.typeId];
      const pad = def?.isBoss ? 6 : def?.isMiniBoss ? 5 : 3;
      if (!e.alive || e.x < minTx - pad || e.x > maxTx + pad || e.y < minTy - pad || e.y > maxTy + pad) continue;
      const ex = e.visX * TILE_SIZE + 18;
      const ey = e.visY * TILE_SIZE + 18;
      if (frame.combatTargetUid === e.uid) {
        const ringW = def.isBoss ? 132 : def.isMiniBoss ? 96 : (def.size + 10) * 2;
        const ringH = def.isBoss ? 52 : def.isMiniBoss ? 36 : 14;
        this.pushInstance(ex, ey + 16, ringW, ringH, this.ringUv, 0, 1, 1, 0, 0.94, 0.27, 0.27);
      }
      if (def.isBoss || def.isMiniBoss) {
        const pulse = 1 + Math.sin(nowSec * 3.2) * 0.05;
        const sc = e.bossStyle === 'melee' ? [0.96, 0.28, 0.28] : e.bossStyle === 'ranged' ? [0.16, 0.82, 0.42] : [0.28, 0.76, 0.98];
        const bRingW = (def.isBoss ? 156 : 112) * pulse;
        const bRingH = (def.isBoss ? 62 : 42) * pulse;
        this.pushInstance(ex, ey + 18, bRingW, bRingH, this.ringUv, 0, 1, 1, 0, sc[0], sc[1], sc[2]);
        this.pushInstance(ex, ey + 18, bRingW * 0.72, bRingH * 0.72, this.shadowDiscUv);
      }
    }

    // City & Outpost Area Guard Sentinel Rings
    for (const gd of frame.guards) {
      if (gd.x < minTx - 3 || gd.x > maxTx + 3 || gd.y < minTy - 3 || gd.y > maxTy + 3) continue;
      const gx = gd.visX * TILE_SIZE + 18;
      const gy = gd.visY * TILE_SIZE + 18;
      const [r, g, b] = this.hexToRgbNorm(gd.plumeColor);
      this.pushInstance(gx, gy + 15, 34, 12, this.ringUv, 0, 1, 1, 0, r, g, b);
    }

    // Active Pet Star Ring
    if (frame.petActiveId) {
      const px = frame.petVisX * TILE_SIZE + 18;
      const py = frame.petVisY * TILE_SIZE + 18;
      if (frame.petStars >= 2) {
        const [r, g, b] = frame.petStars >= 4 ? [0.98, 0.8, 0.08] : [0.75, 0.52, 0.99];
        this.pushInstance(px, py + 9, 26, 9, this.ringUv, 0, 1, 1, 0, r, g, b);
      }
    }

    // Character Ground Shadows, Squad Role Rings & Ward Rings
    const charRenderList: {
      cx: number;
      cy: number;
      bob: number;
      squashX: number;
      squashY: number;
      slot: CharAtlasSlot;
      walkFrame: 0 | 1 | null;
      expr: FacialExpression;
      blinkAmt: number;
      morphY: number;
      tint: [number, number, number];
    }[] = [];

    // Town NPCs ground shadows (warm gold interaction ring only on interactive NPCs)
    for (const npc of frame.npcs) {
      if (npc.x < minTx - 3 || npc.x > maxTx + 3 || npc.y < minTy - 3 || npc.y > maxTy + 3) continue;
      const nx = npc.visX * TILE_SIZE + 18;
      const ny = npc.visY * TILE_SIZE + 18;
      if (npc.interactive) {
        this.pushInstance(nx, ny + 14, 27, 10, this.ringUv, 0, 1, 1, 0, 0.96, 0.82, 0.36);
      }
      this.pushInstance(nx, ny + 15, 24, 9, this.shadowDiscUv);
    }

    // Ambient Wilderness Wildlife soft ground shadows
    if (frame.wildlife) {
      for (const wl of frame.wildlife) {
        if (wl.x < minTx - 3 || wl.x > maxTx + 3 || wl.y < minTy - 3 || wl.y > maxTy + 3) continue;
        const wx = wl.x * TILE_SIZE + 18;
        const wy = wl.y * TILE_SIZE + 18;
        const isDeer = wl.species === 'deer' || wl.species === 'stag' || wl.species === 'snow_deer';
        const isButterfly = wl.species.startsWith('butterfly_');
        const sw = isDeer ? 28 : isButterfly ? 11 : 15;
        const sh = isDeer ? 9 : isButterfly ? 4 : 6;
        this.pushInstance(wx, wy + 13, sw, sh, this.shadowDiscUv);
      }
    }

    if (frame.squadActive) {
      frame.squadRuntime.forEach((sq, idx) => {
        const uData = frame.squadData.find((u) => u.id === sq.uid) || frame.squadData[idx] || sq;
        const sx = sq.visX * TILE_SIZE + 18;
        const sy = sq.visY * TILE_SIZE + 18;
        const downed = sq.hp <= 0;
        const sqMoving = !downed && Math.hypot(sq.x - sq.visX, sq.y - sq.visY) > 0.06;
        const sqAtk = (sq.atkAnim || 0) > 0;
        const walkFrame = sqMoving && !sqAtk ? (Math.floor(nowSec * 3.2 + idx * 0.5) % 2 as 0 | 1) : null;
        // Grounded movement: zero floating up & down when idle; crisp light footstep bounce only when walking
        const bob = downed ? 4 : sqAtk ? -1.4 : sqMoving ? -Math.abs(Math.sin(nowSec * 10.0 + idx * 1.4)) * 1.5 : 0;
        const breatheY = downed ? 0.92 : sqAtk ? 0.94 : 1.0 + Math.sin(nowSec * 2.5 + idx * 1.3) * 0.011;
        const [rc, gc, bc] = this.hexToRgbNorm(SQUAD_CLASSES[sq.cls]?.color || '#facc15');
        this.pushInstance(sx, sy + 14, 28, 10, this.ringUv, 0, 1, 1, 0, rc, gc, bc);
        this.pushInstance(sx, sy + 15, 25, 9, this.shadowDiscUv);
        const blinkCycle = (nowSec + idx * 1.1) % 3.8;
        const expr: FacialExpression = downed ? 'hurt' : sqAtk ? 'fierce' : blinkCycle > 3.66 ? 'blink' : 'neutral';
        charRenderList.push({
          cx: sx,
          cy: sy,
          bob,
          squashX: sqAtk ? 1.07 : 1.0,
          squashY: breatheY,
          slot: this.getOrBakeCharacterSlot(createDefaultAppearance(uData.appearance), uData.equipment),
          walkFrame,
          expr,
          blinkAmt: expr === 'blink' ? 0.82 : 1.0,
          morphY: 0,
          tint: downed ? [0.55, 0.55, 0.65] : [1, 1, 1],
        });
      });
    }

    const plx = frame.playerVisX * TILE_SIZE + 18;
    const ply = frame.playerVisY * TILE_SIZE + 18;
    if (frame.activeWard) {
      const [r, g, b] = this.hexToRgbNorm(frame.activeWard.c);
      this.pushInstance(plx, ply + 14, 34, 13, this.ringUv, 0, 1, 1, 0, r, g, b);
    }
    this.pushInstance(plx, ply + 15, 27, 10, this.shadowDiscUv);
    const pBlinkCycle = nowSec % 3.8;
    const pExpr: FacialExpression =
      frame.playerExpression !== 'neutral'
        ? frame.playerExpression
        : pBlinkCycle > 3.66
          ? 'blink'
          : 'neutral';
    const pAtk = (frame.playerAtkAnim || 0) > 0;
    // Firmly grounded feet when standing idle (zero vertical floating); crisp light step only while walking
    const pBob = pAtk ? -1.4 : frame.playerMoving ? -Math.abs(Math.sin(nowSec * 10.5)) * 1.6 : 0;
    const pBreatheY = pAtk ? 0.93 : 1.0 + Math.sin(nowSec * 2.4) * 0.011;
    charRenderList.push({
      cx: plx,
      cy: ply,
      bob: pBob,
      squashX: pAtk ? 1.08 : 1.0,
      squashY: pBreatheY,
      slot: this.getOrBakeCharacterSlot(frame.playerAppearance, frame.playerEquipment),
      walkFrame: frame.playerMoving && !pAtk ? (Math.floor(nowSec * 3.2) % 2 as 0 | 1) : null,
      expr: pExpr,
      blinkAmt: pExpr === 'blink' ? 0.82 : 1.0,
      morphY: 0,
      tint: [1, 1, 1],
    });

    // Projectiles & Particles
    for (const pr of frame.projectiles) {
      const x = pr.sx + (pr.tx - pr.sx) * Math.min(1, pr.progress);
      const y = pr.sy + (pr.ty - pr.sy) * Math.min(1, pr.progress);
      const [r, g, b] = this.hexToRgbNorm(pr.color);
      this.pushInstance(x, y, 10, 10, this.shadowDiscUv, 0, 1, 1, 0, r, g, b);
    }
    for (const pt of frame.particles) {
      if (!pt.active) continue;
      const [r, g, b] = this.hexToRgbNorm(pt.color);
      this.pushInstance(pt.x, pt.y, pt.size, pt.size, this.solidWhiteUv, 0, 1, 1, 0, r, g, b);
    }

    this.flushBatch(this.quadVao, 6, this.worldAtlas);

    // === PASS 1B: Crisp 2D Props, Stations, Critters & Covered Non-Enterable Building Roofs ===
    for (const o of frame.worldObjects) {
      const bottomMargin = o.type === 'tree' && !o.depleted ? 4 : 2;
      if (o.x < minTx - 2 || o.x > maxTx + 2 || o.y < minTy - 2 || o.y > maxTy + bottomMargin) continue;
      if (o.type === 'fish') continue;
      const cx = o.x * TILE_SIZE + TILE_SIZE / 2;
      const cy = o.y * TILE_SIZE + TILE_SIZE / 2;
      if (o.type === 'trap') {
        if (!o.depleted) {
          const hop = Math.abs(Math.sin(nowSec * 5 + o.x)) * 4.5;
          this.pushInstance(cx, cy - 2, 34, 34, this.getCritterUV(o.color), -hop);
        }
        continue;
      }
      if (o.type === 'waypoint') {
        const floatY = Math.sin(nowSec * 2.1 + o.x * 0.4) * 2.4;
        this.pushInstance(cx, cy - 18, 92, 92, this.getPropUV(o), floatY);
        continue;
      }
      if (o.type === 'landmark') {
        const big = o.resId === 'tombstone' ? 64 : 150;
        this.pushInstance(cx, cy - (o.resId === 'tombstone' ? 10 : 36), big, big, this.getPropUV(o));
        continue;
      }
      if (o.type === 'tree' && !o.depleted) {
        const treeWidth = 58;
        const rootOffset = 34 * treeWidth / MODEL_CELL_INNER;
        this.pushInstance(cx, cy - 6 - rootOffset, treeWidth, treeWidth * 2, this.getPropUV(o));
        continue;
      }
      const propSz =
        o.type === 'station'
          ? o.station === 'exchange' ? 78 : 66
          : o.type === 'shrine'
            ? 68
            : o.type === 'dummy'
              ? 64
              : o.type === 'campfire'
                ? 56
                : 58;
      this.pushInstance(cx, cy - (o.type === 'station' && o.station === 'exchange' ? 10 : 6), propSz, propSz, this.getPropUV(o));
    }

    for (const b of frame.buildings) {
      if (b.kind !== 'closed') continue;
      if (b.x + b.w < minTx - 1 || b.x > maxTx + 1 || b.y + b.h < minTy - 1 || b.y > maxTy + 1) continue;
      const cx = (b.x + b.w / 2) * TILE_SIZE;
      const cy = (b.y + b.h / 2) * TILE_SIZE - 4;
      this.pushInstance(cx, cy, b.w * TILE_SIZE + 8, b.h * TILE_SIZE + 12, this.getClosedBuildingUV(b));
    }
    this.flushBatch(this.quadVao, 6, this.creatureAtlas);

    // === PASS 1C: 4-Frame Animated 2D Monster & Pet Spritesheets ===
    for (const dp of frame.daycarePets) {
      const pFrames = this.getPetFramesUV(dp.id);
      if (pFrames) {
        const isFlier = dp.id === 'scarlet_swift' || dp.id === 'mini_sovereign';
        const fIdx = (Math.floor(nowSec * (isFlier ? 8.5 : 5.2) + dp.x * 0.7) % 4) as 0 | 1 | 2 | 3;
        const bob = isFlier
          ? -4 + Math.sin(nowSec * 4.5 + dp.x) * 3.0
          : -Math.abs(Math.sin(nowSec * 6.5 + dp.x)) * 1.8;
        this.pushInstance(dp.x * TILE_SIZE + 18, dp.y * TILE_SIZE + 10, 58, 58, pFrames[fIdx], bob);
      }
    }

    for (const e of frame.enemies) {
      const mInfo = this.getMonsterFramesUV(e.typeId);
      const def = MONSTERS_DEF[e.typeId];
      if (!mInfo || !def) continue;
      const yAnchorOffset = def.isBoss ? -34 : def.isMiniBoss ? -20 : 0;
      if (!e.alive) {
        if (e.koTimer > 0) {
          const pct = e.koTimer / 0.35;
          const sz = mInfo.worldSz * (0.55 + pct * 0.45);
          this.pushInstance(e.visX * TILE_SIZE + 18, e.visY * TILE_SIZE + 14 + yAnchorOffset - (1 - pct) * 8, sz, sz, mInfo.frames[0], 0, 1, 1, 0, 1, 1, 1, 0.92);
        }
        continue;
      }
      const pad = def.isBoss ? 6 : def.isMiniBoss ? 5 : 3;
      if (e.x < minTx - pad || e.x > maxTx + pad || e.y < minTy - pad || e.y > maxTy + pad) continue;
      const ex = e.visX * TILE_SIZE + 18;
      const ey = e.visY * TILE_SIZE + 12 + yAnchorOffset;
      const isMoving = Math.hypot(e.x - e.visX, e.y - e.visY) > 0.05;
      const isAtk = (e.atkAnim || 0) > 0;
      const fIdx = selectSpriteAnimFrame(isMoving, e.atkAnim || 0, nowSec, e.animSeed ?? e.homeX * 0.23);
      const bob = isAtk ? -2.2 : isMoving ? -Math.abs(Math.sin(nowSec * 9.0 + (e.animSeed || 0))) * 1.6 : 0;
      const flashAmt = e.hitFlash > 0 ? Math.min(1, e.hitFlash * 8) : 0;
      this.pushInstance(ex, ey, mInfo.worldSz, mInfo.worldSz, mInfo.frames[fIdx], bob, isAtk ? 1.07 : 1, isAtk ? 0.94 : 1, 0, 1, 1, 1, flashAmt);
    }

    // City & Outpost Area Guards (4-frame animated armored Halberdiers — firmly grounded when standing post)
    for (const gd of frame.guards) {
      if (gd.x < minTx - 3 || gd.x > maxTx + 3 || gd.y < minTy - 3 || gd.y > maxTy + 3) continue;
      const gFrames = this.getGuardFramesUV(gd.armorColor, gd.plumeColor);
      const gx = gd.visX * TILE_SIZE + 18;
      const gy = gd.visY * TILE_SIZE + 11;
      const isMoving = Math.hypot(gd.x - gd.visX, gd.y - gd.visY) > 0.05;
      const isAtk = gd.atkAnim > 0;
      const fIdx = selectSpriteAnimFrame(isMoving, gd.atkAnim, nowSec, gd.animSeed);
      const bob = isAtk ? -1.6 : isMoving ? -Math.abs(Math.sin(nowSec * 9.5 + gd.animSeed)) * 1.4 : 0;
      this.pushInstance(gx, gy, 68, 68, gFrames[fIdx], bob, isAtk ? 1.06 : 1, isAtk ? 0.94 : 1, 0, 1, 1, 1, 0);
    }

    if (frame.petActiveId) {
      const pFrames = this.getPetFramesUV(frame.petActiveId);
      if (pFrames) {
        const px = frame.petVisX * TILE_SIZE + 18;
        const py = frame.petVisY * TILE_SIZE + 10;
        const isFlier = frame.petActiveId === 'scarlet_swift' || frame.petActiveId === 'mini_sovereign';
        const fIdx = isFlier
          ? (Math.floor(nowSec * (frame.petMoving ? 10.5 : 7.0)) % 4) as 0 | 1 | 2 | 3
          : frame.petMoving
            ? (Math.floor(nowSec * 8.5) % 4) as 0 | 1 | 2 | 3
            : (Math.sin(nowSec * 2.4) > 0.45 ? 1 : 0) as 0 | 1;
        const rawUv = pFrames[fIdx];
        const uv: AlignedUVRect =
          frame.petFacing === -1 ? { u0: rawUv.u1, v0: rawUv.v0, u1: rawUv.u0, v1: rawUv.v1 } : rawUv;
        const petBob = isFlier
          ? -5 + Math.sin(nowSec * 4.8) * 3.2
          : frame.petMoving
            ? -Math.abs(Math.sin(nowSec * 10)) * 2.0
            : 0;
        this.pushInstance(px, py, 58, 58, uv, petBob);
      }
    }

    // Non-hostile Ambient Wilderness Wildlife (4-frame 2D animated sprites)
    if (frame.wildlife) {
      for (const wl of frame.wildlife) {
        if (wl.x < minTx - 3 || wl.x > maxTx + 3 || wl.y < minTy - 3 || wl.y > maxTy + 3) continue;
        const wFrames = this.getWildlifeFramesUV(wl.species);
        const isDeer = wl.species === 'deer' || wl.species === 'stag' || wl.species === 'snow_deer';
        const isButterfly = wl.species.startsWith('butterfly_');
        const isBird = wl.species.startsWith('songbird_');

        let fIdx: 0 | 1 | 2 | 3 = 0;
        if (isButterfly) {
          fIdx = (Math.floor(nowSec * 11 + wl.animSeed * 4) % 4) as 0 | 1 | 2 | 3;
        } else if (isBird) {
          if (wl.state === 'flutter' || wl.state === 'flee') {
            fIdx = ((Math.floor(nowSec * 12 + wl.animSeed * 3) % 3) + 1) as 1 | 2 | 3;
          } else if (wl.state === 'move') {
            fIdx = (Math.floor(nowSec * 6 + wl.animSeed) % 2) as 0 | 1;
          } else {
            fIdx = Math.sin(nowSec * 1.7 + wl.animSeed) > 0.65 ? 1 : 0;
          }
        } else if (wl.species === 'rabbit') {
          if (wl.state === 'move' || wl.state === 'flee') {
            fIdx = (Math.floor(nowSec * (wl.state === 'flee' ? 11 : 7) + wl.animSeed) % 4) as 0 | 1 | 2 | 3;
          } else {
            fIdx = Math.sin(nowSec * 1.4 + wl.animSeed) > 0.4 ? 1 : 0;
          }
        } else {
          // Deer / Stag / Snow Deer
          if (wl.state === 'move' || wl.state === 'flee') {
            const strideSpeed = wl.state === 'flee' ? 9.5 : 5.5;
            fIdx = (Math.floor(nowSec * strideSpeed + wl.animSeed) % 2 === 0 ? 2 : 3) as 2 | 3;
          } else {
            fIdx = Math.sin(nowSec * 0.9 + wl.animSeed) > 0.25 ? 1 : 0;
          }
        }

        const rawUv = wFrames[fIdx];
        const uv: AlignedUVRect =
          wl.facing < 0 ? { u0: rawUv.u1, v0: rawUv.v0, u1: rawUv.u0, v1: rawUv.v1 } : rawUv;
        const sz = isDeer ? (wl.species === 'stag' ? 54 : 48) : isButterfly ? 28 : isBird ? 32 : 32;
        const wx = wl.x * TILE_SIZE + 18;
        const wy = wl.y * TILE_SIZE + (isDeer ? 8 : 12) - wl.altitude;
        const bob = isButterfly
          ? Math.sin(nowSec * 6.5 + wl.animSeed) * 2.4
          : isBird && (wl.state === 'flutter' || wl.state === 'flee')
            ? Math.sin(nowSec * 12 + wl.animSeed) * 2.2
            : 0;
        this.pushInstance(wx, wy, sz, sz, uv, bob);
      }
    }

    this.flushBatch(this.quadVao, 6, this.mobAtlas);

    // === PASS 1D: High-Detail Town NPCs (Grounded 5x Characters) ===
    for (const npc of frame.npcs) {
      if (npc.x < minTx - 3 || npc.x > maxTx + 3 || npc.y < minTy - 3 || npc.y > maxTy + 3) continue;
      const nx = npc.visX * TILE_SIZE + 18;
      const ny = npc.visY * TILE_SIZE + 18;
      const npcMoving = Math.hypot(npc.x - npc.visX, npc.y - npc.visY) > 0.05;
      const npcStep = npcMoving ? -Math.abs(Math.sin(nowSec * 9.0 + npc.homeX)) * 1.3 : 0;
      const npcBreathe = 1.0 + Math.sin(nowSec * 2.3 + npc.homeX * 0.7) * 0.01;
      const quadCy = ny - 13;
      this.pushInstance(nx, quadCy, CHAR_W, CHAR_H, this.getNpcUV(npc), npcStep, 1, npcBreathe, 0, 1, 1, 1);
    }
    this.flushBatch(this.quadVao, 6, this.npcAtlas);

    // === PASS 2: Character Layer 0 (Body + Head Silhouette Base — Boots Grounded on Shadow) ===
    for (const ch of charRenderList) {
      const quadCy = ch.cy - 13;
      const baseUv = ch.walkFrame === null ? ch.slot.baseUv : ch.slot.walkBaseUvs[ch.walkFrame];
      this.pushInstance(ch.cx, quadCy, CHAR_W, CHAR_H, baseUv, ch.bob, ch.squashX, ch.squashY, 0, ch.tint[0], ch.tint[1], ch.tint[2]);
    }
    this.flushBatch(this.quadVao, 6, this.charAtlas);

    // === PASS 3: Dedicated 5x Facial Topology Mesh (16 verts, 18 tris, pinned perimeter) ===
    for (const ch of charRenderList) {
      const quadCy = ch.cy - 13;
      const faceCx = ch.cx - CHAR_W / 2 + FACE_BOX.x + FACE_BOX.w / 2;
      const faceCy = quadCy - CHAR_H / 2 + FACE_BOX.y + FACE_BOX.h / 2;
      this.pushInstance(
        faceCx,
        faceCy,
        FACE_BOX.w,
        FACE_BOX.h,
        ch.slot.faceUvs[ch.expr],
        ch.bob,
        ch.squashX,
        ch.blinkAmt * ch.squashY,
        ch.morphY,
        ch.tint[0],
        ch.tint[1],
        ch.tint[2],
      );
    }
    this.flushBatch(this.faceMeshVao, this.faceIndexCount, this.charAtlas);

    // === PASS 4: Character Layer 2 (Front Hair / Horns / Hats / Helms Overlay) ===
    for (const ch of charRenderList) {
      const quadCy = ch.cy - 13;
      this.pushInstance(ch.cx, quadCy, CHAR_W, CHAR_H, ch.slot.overlayUv, ch.bob, ch.squashX, ch.squashY, 0, ch.tint[0], ch.tint[1], ch.tint[2]);
    }
    this.flushBatch(this.quadVao, 6, this.charAtlas);

    // === PASS 5: Crisp 2D Vector Text, NPC Speech Bubbles & Living World Atmosphere ===
    this.renderTextOverlay(frame, viewLeft, viewTop, minTx, maxTx, minTy, maxTy);
  }

  private renderTextOverlay(
    frame: RenderFrameInput,
    viewLeft: number,
    viewTop: number,
    minTx: number,
    maxTx: number,
    minTy: number,
    maxTy: number,
  ) {
    const o = this.overlayCtx;
    const { viewW, viewH, zoom } = frame;
    o.clearRect(0, 0, viewW, viewH);

    o.save();
    o.scale(zoom, zoom);
    o.translate(-viewLeft, -viewTop);

    // Architectural signage: open-top banners sit cleanly framed on north wall; closed roofs show tidy outlined names
    if (zoom >= 0.65) {
      for (const b of frame.buildings) {
        if (b.x + b.w < minTx - 2 || b.x > maxTx + 2 || b.y + b.h < minTy - 2 || b.y > maxTy + 2) continue;
        const bx = (b.x + b.w / 2) * TILE_SIZE;
        o.textAlign = 'center';
        if (b.kind === 'open') {
          // Subtle gilded roof-trim accent around open building walls for a crisp, architectural look
          o.strokeStyle = 'rgba(212, 164, 56, 0.28)';
          o.lineWidth = 1.5;
          o.strokeRect(b.x * TILE_SIZE + 2, b.y * TILE_SIZE + 2, b.w * TILE_SIZE - 4, b.h * TILE_SIZE - 4);
          // Warm doorway threshold runner
          if (b.doorX !== undefined && b.doorY !== undefined) {
            const dx = b.doorX * TILE_SIZE;
            const dy = b.doorY * TILE_SIZE;
            o.fillStyle = 'rgba(180, 122, 56, 0.42)';
            o.fillRect(dx - 8, dy + 6, TILE_SIZE + 16, TILE_SIZE - 12);
            o.strokeStyle = 'rgba(250, 204, 21, 0.45)';
            o.lineWidth = 1;
            o.strokeRect(dx - 8, dy + 6, TILE_SIZE + 16, TILE_SIZE - 12);
          }

          const by = (b.y + 0.5) * TILE_SIZE + 2;
          o.font = 'bold 8.5px Trebuchet MS';
          const label = b.name.toUpperCase();
          const tw = Math.max(68, o.measureText(label).width + 14);
          o.fillStyle = 'rgba(18, 22, 38, 0.94)';
          o.fillRect(bx - tw / 2, by - 9, tw, 13);
          o.strokeStyle = '#d4a438';
          o.lineWidth = 1.1;
          o.strokeRect(bx - tw / 2, by - 9, tw, 13);
          o.fillStyle = '#ffe175';
          o.fillText(label, bx, by + 1);
        } else {
          const by = (b.y + b.h) * TILE_SIZE + 8;
          o.font = 'bold 8px Trebuchet MS';
          o.strokeStyle = 'rgba(10, 12, 22, 0.92)';
          o.lineWidth = 2.6;
          o.strokeText(b.name, bx, by);
          o.fillStyle = '#e2e8f0';
          o.fillText(b.name, bx, by);
        }
      }
    }

    // Station & Landmark labels + grand Waypoint crystal arcane aura rings
    const tagMap: Record<string, string> = {
      bank: 'BANK', shop: 'SHOP', daycare: 'PETS', furnace: 'FORGE',
      anvil: 'ANVIL', workbench: 'CRAFT', tanning: 'TAN', cooking: 'COOK',
      customizer: 'STYLE', bounty: 'BOUNTY', gambit_shop: 'GAMBITS', exchange: 'MARKET',
      house: 'HOUSE', wardrobe: 'WARDROBE', house_exit: 'EXIT',
    };
    const nowSecOverlay = frame.nowSec;
    for (const obj of frame.worldObjects) {
      if (obj.x < minTx - 2 || obj.x > maxTx + 2 || obj.y < minTy - 2 || obj.y > maxTy + 2) continue;
      const cx = obj.x * TILE_SIZE + TILE_SIZE / 2;
      const cy = obj.y * TILE_SIZE + TILE_SIZE / 2;
      if (obj.type === 'waypoint') {
        // Ornate pulsing rune ring around grand waypoint obelisk base
        const pulse = 0.5 + 0.5 * Math.sin(nowSecOverlay * 2.4 + obj.x * 0.3);
        o.save();
        o.strokeStyle = obj.color || '#38bdf8';
        o.globalAlpha = 0.32 + pulse * 0.28;
        o.lineWidth = 2;
        o.beginPath();
        o.ellipse(cx, cy + 8, 28 + pulse * 3, 13 + pulse * 1.4, 0, 0, Math.PI * 2);
        o.stroke();
        o.globalAlpha = 0.88;
        o.fillStyle = 'rgba(14, 18, 30, 0.88)';
        o.fillRect(cx - 28, cy + 17, 56, 11);
        o.strokeStyle = '#d4a438';
        o.lineWidth = 0.85;
        o.strokeRect(cx - 28, cy + 17, 56, 11);
        o.fillStyle = '#bae6fd';
        o.font = 'bold 7.5px Trebuchet MS';
        o.textAlign = 'center';
        o.fillText('WAYPOINT', cx, cy + 25);
        o.restore();
      } else if (obj.type === 'station' && obj.station && tagMap[obj.station]) {
        const tag = tagMap[obj.station];
        const wBox = Math.max(40, tag.length * 5.6 + 10);
        o.fillStyle = 'rgba(18, 14, 11, 0.88)';
        o.fillRect(cx - wBox / 2, cy + 16, wBox, 11);
        o.fillStyle = obj.station === 'exchange' ? '#6ee7b7' : '#fde68a';
        o.font = 'bold 8px Trebuchet MS';
        o.textAlign = 'center';
        o.fillText(tag, cx, cy + 24);
      } else if (obj.type === 'dummy') {
        o.fillStyle = 'rgba(18, 14, 11, 0.86)';
        o.fillRect(cx - 26, cy + 16, 52, 11);
        o.fillStyle = '#fca5a5';
        o.font = 'bold 7.5px Trebuchet MS';
        o.textAlign = 'center';
        o.fillText('DUMMY', cx, cy + 24);
      } else if (obj.type === 'campfire') {
        o.fillStyle = 'rgba(18, 14, 11, 0.84)';
        o.fillRect(cx - 24, cy + 16, 48, 11);
        o.fillStyle = '#fdba74';
        o.font = 'bold 7.5px Trebuchet MS';
        o.textAlign = 'center';
        o.fillText('CAMPFIRE', cx, cy + 24);
      } else if (obj.type === 'fish') {
        o.save();
        if (obj.depleted) {
          // Depleted fishing spot sprite: calm muted water, broken ripples, floating lily pad & driftwood, plus respawn countdown
          const sway = Math.sin(nowSecOverlay * 1.1 + obj.x) * 0.9;
          o.fillStyle = 'rgba(15, 29, 46, 0.52)';
          o.beginPath();
          o.ellipse(cx, cy + 1, 13, 7.5, 0, 0, Math.PI * 2);
          o.fill();

          // Quiet broken still-water arc lines
          o.strokeStyle = 'rgba(148, 163, 184, 0.42)';
          o.lineWidth = 1.1;
          o.beginPath();
          o.arc(cx, cy + 1, 11, 0.25, 1.3);
          o.stroke();
          o.beginPath();
          o.arc(cx, cy + 1, 11, 3.4, 4.4);
          o.stroke();

          // Floating muted lily pad (notched disc)
          o.fillStyle = '#3f6212';
          o.strokeStyle = '#1a2e05';
          o.lineWidth = 1;
          o.beginPath();
          o.moveTo(cx - 5 + sway, cy + 2);
          o.arc(cx - 5 + sway, cy + 2, 4.6, 0.45, Math.PI * 2 - 0.15);
          o.closePath();
          o.fill();
          o.stroke();

          // Floating driftwood twig across empty spot
          o.strokeStyle = '#78563a';
          o.lineWidth = 2.2;
          o.lineCap = 'round';
          o.beginPath();
          o.moveTo(cx + 1 - sway * 0.5, cy - 2);
          o.lineTo(cx + 8 - sway * 0.5, cy + 3);
          o.stroke();
          o.strokeStyle = '#a67c52';
          o.lineWidth = 0.9;
          o.beginPath();
          o.moveTo(cx + 2 - sway * 0.5, cy - 2);
          o.lineTo(cx + 7 - sway * 0.5, cy + 2);
          o.stroke();

          if (zoom >= 0.72 && obj.cooldown > 0) {
            const label = `EMPTY ${Math.ceil(obj.cooldown)}s`;
            const wBox = 48;
            o.fillStyle = 'rgba(15, 23, 42, 0.86)';
            o.fillRect(cx - wBox / 2, cy + 11, wBox, 10.5);
            o.strokeStyle = 'rgba(148, 163, 184, 0.55)';
            o.lineWidth = 0.8;
            o.strokeRect(cx - wBox / 2, cy + 11, wBox, 10.5);
            o.fillStyle = '#cbd5e1';
            o.font = 'bold 7px Trebuchet MS';
            o.textAlign = 'center';
            o.fillText(label, cx, cy + 18.8);
          }
        } else {
          // Active fishing shoal: lively concentric water ripples + swimming fish silhouette + foam glints
          const phase = nowSecOverlay * 3.4 + obj.x * 0.7 + obj.y * 0.3;
          const rPulse = (nowSecOverlay * 0.9 + (obj.x % 5) * 0.2) % 1;
          o.strokeStyle = `rgba(224, 242, 254, ${(1 - rPulse) * 0.72})`;
          o.lineWidth = 1.25;
          o.beginPath();
          o.ellipse(cx, cy + 1, 7 + rPulse * 10, 4 + rPulse * 5.5, 0, 0, Math.PI * 2);
          o.stroke();

          const fx = cx + Math.cos(phase) * 4.2;
          const fy = cy + Math.sin(phase * 1.4) * 2.1;
          const dir = Math.sin(phase) >= 0 ? -1 : 1;
          o.save();
          o.translate(fx, fy);
          o.scale(dir, 1);
          o.fillStyle = obj.color || '#38bdf8';
          o.strokeStyle = '#0f172a';
          o.lineWidth = 1;
          // Fish body
          o.beginPath();
          o.ellipse(0, 0, 5.4, 2.7, 0, 0, Math.PI * 2);
          o.fill();
          o.stroke();
          // Forked tail
          o.beginPath();
          o.moveTo(-4.8, 0);
          o.lineTo(-8.2, -2.8);
          o.lineTo(-7.2, 0);
          o.lineTo(-8.2, 2.8);
          o.closePath();
          o.fill();
          o.stroke();
          // Bright eye & dorsal glint
          o.fillStyle = '#ffffff';
          o.beginPath();
          o.arc(2.8, -0.6, 0.9, 0, Math.PI * 2);
          o.fill();
          o.restore();

          // Splash foam droplets
          const spY = Math.abs(Math.sin(phase * 1.7)) * 3.5;
          o.fillStyle = 'rgba(240, 249, 255, 0.85)';
          o.beginPath();
          o.arc(cx - 5, cy - 3 - spY * 0.5, 1.1, 0, Math.PI * 2);
          o.arc(cx + 6, cy - 2 - spY * 0.7, 1.0, 0, Math.PI * 2);
          o.fill();
        }
        o.restore();
      } else if (obj.type === 'trap' && !obj.depleted) {
        // Pulsing lime ring + bobbing cage badge so trapping critters stand out
        const pulse = 0.5 + 0.5 * Math.sin(nowSecOverlay * 2.6 + obj.x * 0.7);
        o.save();
        o.strokeStyle = obj.color || '#84cc16';
        o.globalAlpha = 0.4 + pulse * 0.4;
        o.lineWidth = 1.8;
        o.beginPath();
        o.ellipse(cx, cy + 12, 15 + pulse * 2, 6.5 + pulse, 0, 0, Math.PI * 2);
        o.stroke();
        o.globalAlpha = 1;
        const by = cy - 26 + Math.sin(nowSecOverlay * 2.2 + obj.y) * 1.8;
        o.fillStyle = 'rgba(20, 28, 12, 0.92)';
        o.strokeStyle = '#bef264';
        o.lineWidth = 1.2;
        o.beginPath();
        o.arc(cx, by, 7.5, 0, Math.PI * 2);
        o.fill();
        o.stroke();
        // Cage dome with bars
        o.strokeStyle = '#d9f99d';
        o.lineWidth = 1.2;
        o.beginPath();
        o.moveTo(cx - 4, by + 3.5);
        o.lineTo(cx - 4, by - 0.5);
        o.quadraticCurveTo(cx, by - 6.5, cx + 4, by - 0.5);
        o.lineTo(cx + 4, by + 3.5);
        o.moveTo(cx, by + 3.5);
        o.lineTo(cx, by - 3.6);
        o.moveTo(cx - 5, by + 3.5);
        o.lineTo(cx + 5, by + 3.5);
        o.stroke();
        o.restore();
      }
    }

    // Boss Sanctuary Sacred Arena Rings (signals trash-free boss domain)
    for (const s of BOSS_SANCTUARIES) {
      if (s.x < minTx - 12 || s.x > maxTx + 12 || s.y < minTy - 12 || s.y > maxTy + 12) continue;
      const sx = s.x * TILE_SIZE + 18;
      const sy = s.y * TILE_SIZE + 26;
      const pulse = 0.5 + 0.5 * Math.sin(nowSecOverlay * 2.1);
      o.save();
      o.strokeStyle = s.isMajorBoss ? `rgba(251, 191, 36, ${0.32 + pulse * 0.25})` : `rgba(248, 113, 113, ${0.26 + pulse * 0.22})`;
      o.lineWidth = s.isMajorBoss ? 2.8 : 2.0;
      o.setLineDash([12, 8]);
      o.beginPath();
      o.ellipse(sx, sy, s.isMajorBoss ? 140 : 102, s.isMajorBoss ? 72 : 52, 0, 0, Math.PI * 2);
      o.stroke();
      o.setLineDash([]);
      o.restore();
    }

    // Enemy HP bars & names (grand towering boss nameplates for 3x bosses!)
    for (const e of frame.enemies) {
      const def = MONSTERS_DEF[e.typeId];
      const pad = def?.isBoss ? 6 : def?.isMiniBoss ? 5 : 3;
      if (!e.alive || e.x < minTx - pad || e.x > maxTx + pad || e.y < minTy - pad || e.y > maxTy + pad) continue;
      const ex = e.visX * TILE_SIZE + 18;
      const ey = e.visY * TILE_SIZE + 18;
      const topY = ey - (def.isBoss ? 118 : def.isMiniBoss ? 84 : Math.max(28, def.size * 1.9));
      const bw = def.isBoss ? 116 : def.isMiniBoss ? 78 : 34;
      const bh = def.isBoss ? 10 : def.isMiniBoss ? 8 : 6;
      const pct = Math.max(0, e.hp / e.maxHp);
      o.fillStyle = '#140f1c';
      o.fillRect(ex - bw / 2 - 1.5, topY - 0.5, bw + 3, bh + 1);
      if (def.isBoss || def.isMiniBoss) {
        o.strokeStyle = def.isBoss ? '#facc15' : '#f97316';
        o.lineWidth = 1.4;
        o.strokeRect(ex - bw / 2 - 1.5, topY - 0.5, bw + 3, bh + 1);
      }
      o.fillStyle = def.isBoss ? '#ef4444' : def.isMiniBoss ? '#f97316' : '#22c55e';
      o.fillRect(ex - bw / 2, topY + 1, Math.round(bw * pct), bh - 2);
      const penalty = getArmorTierPenalty(def.level, Math.min(...frame.partyArmorTiers));
      const skullColor = getArmorWarningColor(penalty.tiersBelow);
      if (skullColor) {
        const skull = getEnemyArmorSkullPosition(e);
        o.save();
        o.fillStyle = '#171122';
        o.beginPath();
        o.arc(skull.x, skull.y, 9, 0, Math.PI * 2);
        o.fill();
        o.fillStyle = skullColor;
        o.beginPath();
        o.arc(skull.x, skull.y - 1, 5.5, Math.PI, 0);
        o.lineTo(skull.x + 5.5, skull.y + 2);
        o.lineTo(skull.x + 3, skull.y + 4);
        o.lineTo(skull.x + 3, skull.y + 6);
        o.lineTo(skull.x - 3, skull.y + 6);
        o.lineTo(skull.x - 3, skull.y + 4);
        o.lineTo(skull.x - 5.5, skull.y + 2);
        o.closePath();
        o.fill();
        o.fillStyle = '#171122';
        o.beginPath();
        o.arc(skull.x - 2.2, skull.y, 1.2, 0, Math.PI * 2);
        o.arc(skull.x + 2.2, skull.y, 1.2, 0, Math.PI * 2);
        o.fill();
        o.restore();
      }
      const threat = getMobLevelDiffStyle(def.level, frame.playerCombatLevel, !!def.isBoss);
      const labelText = def.isBoss
        ? `👑 BOSS Lv.${def.level} ${def.name}`
        : def.isMiniBoss
          ? `★ ELITE Lv.${def.level} ${def.name}`
          : `Lv.${def.level} ${def.name}`;
      o.font = def.isBoss ? 'bold 13px Trebuchet MS' : def.isMiniBoss ? 'bold 11px Trebuchet MS' : 'bold 10px Trebuchet MS';
      o.textAlign = 'center';
      o.strokeStyle = 'rgba(10, 8, 18, 0.96)';
      o.lineWidth = def.isBoss ? 4.0 : 3.2;
      o.strokeText(labelText, ex, topY - 5);
      o.fillStyle = def.isBoss ? '#fde047' : threat.color;
      o.fillText(labelText, ex, topY - 5);
    }

    // City & Outpost Area Guard royal crest nameplates & immortal shield bar
    for (const gd of frame.guards) {
      if (gd.x < minTx - 3 || gd.x > maxTx + 3 || gd.y < minTy - 3 || gd.y > maxTy + 3) continue;
      const gx = gd.visX * TILE_SIZE + 18;
      const gy = gd.visY * TILE_SIZE + 18;
      const topY = gy - 34;
      const bw = 36;
      o.fillStyle = '#0f172a';
      o.fillRect(gx - bw / 2 - 1, topY, bw + 2, 5.5);
      o.fillStyle = '#38bdf8';
      o.fillRect(gx - bw / 2, topY + 1, bw, 3.5);
      const label = `🛡 Lv.${gd.level} ${gd.name}`;
      o.font = 'bold 9.5px Trebuchet MS';
      o.textAlign = 'center';
      o.strokeStyle = 'rgba(8, 12, 26, 0.96)';
      o.lineWidth = 3.0;
      o.strokeText(label, gx, topY - 4);
      o.fillStyle = '#bae6fd';
      o.fillText(label, gx, topY - 4);
    }

    // Squadmate nameplates + HP bars
    const sqTextColors: Record<string, string> = {
      vanguard: '#f87171',
      marksman: '#4ade80',
      arcanist: '#60a5fa',
      bulwark: '#cbd5e1',
      cleric: '#fde047',
    };
    if (frame.squadActive) {
      frame.squadRuntime.forEach((sq, idx) => {
        const uData = frame.squadData.find((u) => u.id === sq.uid) || frame.squadData[idx] || sq;
        const sx = sq.visX * TILE_SIZE + 18;
        const sy = sq.visY * TILE_SIZE + 18;
        const downed = sq.hp <= 0;
        const hpPct = Math.max(0, sq.hp / Math.max(1, sq.maxHp));
        o.fillStyle = '#18121e';
        o.fillRect(sx - 14, sy - 40, 28, 4.5);
        o.fillStyle = downed ? '#f59e0b' : '#38bdf8';
        o.fillRect(sx - 13, sy - 39, Math.round(26 * hpPct), 2.5);

        const label = downed ? `${uData.name} (KO)` : uData.name;
        o.font = 'bold 8.5px Trebuchet MS';
        o.textAlign = 'center';
        o.strokeStyle = 'rgba(14, 11, 24, 0.94)';
        o.lineWidth = 2.6;
        o.strokeText(label, sx, sy - 44);
        o.fillStyle = downed ? '#fca5a5' : sqTextColors[sq.cls] || SQUAD_CLASSES[sq.cls]?.color || '#fff';
        o.fillText(label, sx, sy - 44);
      });
    }

    // Detailed Ground Loot Item Sprites + Valuable / Rare Beams & Glow Auras
    const lootNow = frame.nowSec;
    for (const glt of frame.groundLoot) {
      if (glt.x < minTx - 2 || glt.x > maxTx + 2 || glt.y < minTy - 2 || glt.y > maxTy + 2) continue;
      const gx = glt.x * TILE_SIZE + 18;
      const gy = glt.y * TILE_SIZE + 17;
      const isRare = glt.lootTier === 'rare';
      const isValuable = glt.lootTier === 'valuable';
      const phase = (glt.x * 1.7 + glt.y * 2.3) % 6.28;
      const bob = Math.sin(lootNow * (isRare ? 4.4 : 3.2) + phase) * (isRare ? 2.6 : 1.6);

      o.save();
      if (isRare || isValuable) {
        const pulse = 0.78 + Math.sin(lootNow * (isRare ? 5.2 : 3.8) + phase) * 0.22;
        const beamH = isRare ? 76 : 52;
        const beamW = isRare ? 26 : 18;

        // Pulsing radiant ground halo rings
        o.strokeStyle = isRare
          ? `rgba(232, 121, 249, ${0.72 * pulse})`
          : `rgba(251, 191, 36, ${0.68 * pulse})`;
        o.lineWidth = isRare ? 2.2 : 1.8;
        o.beginPath();
        o.ellipse(gx, gy + 6, (isRare ? 16 : 13) + Math.sin(lootNow * 4 + phase) * 2, isRare ? 7.5 : 6, 0, 0, Math.PI * 2);
        o.stroke();

        if (isRare) {
          o.strokeStyle = `rgba(250, 204, 21, ${0.85 * pulse})`;
          o.lineWidth = 1.4;
          o.beginPath();
          o.ellipse(gx, gy + 6, 10.5, 4.8, 0, 0, Math.PI * 2);
          o.stroke();
        }

        // Luminous vertical sky-pillar loot beam
        const beamGrad = o.createLinearGradient(gx, gy + 6, gx, gy - beamH);
        if (isRare) {
          beamGrad.addColorStop(0, `rgba(250, 204, 21, ${0.58 * pulse})`);
          beamGrad.addColorStop(0.35, `rgba(192, 132, 252, ${0.38 * pulse})`);
          beamGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
        } else {
          beamGrad.addColorStop(0, `rgba(251, 191, 36, ${0.5 * pulse})`);
          beamGrad.addColorStop(0.45, `rgba(253, 224, 71, ${0.26 * pulse})`);
          beamGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        }
        o.fillStyle = beamGrad;
        o.beginPath();
        o.moveTo(gx - beamW * 0.5, gy + 5);
        o.lineTo(gx - beamW * 0.24, gy - beamH);
        o.lineTo(gx + beamW * 0.24, gy - beamH);
        o.lineTo(gx + beamW * 0.5, gy + 5);
        o.closePath();
        o.fill();

        // Warm radial aura bloom directly behind the item sprite
        const radBloom = o.createRadialGradient(gx, gy + bob, 2, gx, gy + bob, isRare ? 22 : 17);
        radBloom.addColorStop(0, isRare ? 'rgba(254, 240, 138, 0.72)' : 'rgba(254, 240, 138, 0.54)');
        radBloom.addColorStop(0.55, isRare ? 'rgba(192, 132, 252, 0.36)' : 'rgba(245, 158, 11, 0.25)');
        radBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
        o.fillStyle = radBloom;
        o.beginPath();
        o.arc(gx, gy + bob, isRare ? 22 : 17, 0, Math.PI * 2);
        o.fill();

        // Rising starlight sparkles
        const sparkCount = isRare ? 5 : 3;
        for (let sp = 0; sp < sparkCount; sp++) {
          const t = (lootNow * (isRare ? 0.85 : 0.65) + sp / sparkCount + phase * 0.2) % 1;
          const sx = gx + Math.sin(lootNow * 3 + sp * 2.1 + phase) * (isRare ? 9 : 6.5);
          const sy = gy + 4 - t * (isRare ? 58 : 38);
          const alpha = Math.sin(t * Math.PI) * 0.95;
          o.fillStyle = sp % 2 === 0 ? `rgba(254, 249, 195, ${alpha})` : isRare ? `rgba(232, 121, 249, ${alpha})` : `rgba(251, 191, 36, ${alpha})`;
          o.beginPath();
          o.arc(sx, sy, isRare ? 1.8 : 1.4, 0, Math.PI * 2);
          o.fill();
        }
      }

      // Crisp ground item sprite (from getItemSvg cache, with ornate fallback coin/pouch if still loading first frame)
      const spriteSize = isRare ? 28 : isValuable ? 26 : 23;
      const spriteImg = this.getLootSprite(glt.itemId);
      const drawY = gy - spriteSize * 0.5 + bob;
      if (spriteImg) {
        o.shadowColor = isRare ? 'rgba(232, 121, 249, 0.9)' : isValuable ? 'rgba(250, 204, 21, 0.85)' : 'rgba(8, 10, 18, 0.92)';
        o.shadowBlur = isRare ? 10 : isValuable ? 7 : 4;
        o.shadowOffsetY = 1;
        o.drawImage(spriteImg, gx - spriteSize * 0.5, drawY, spriteSize, spriteSize);
        o.shadowBlur = 0;
        o.shadowOffsetY = 0;
      } else {
        // Brief first-frame ornate medallion fallback while SVG image decodes (<1 frame)
        o.fillStyle = glt.color || '#eab308';
        o.strokeStyle = '#18121e';
        o.lineWidth = 1.6;
        o.beginPath();
        o.arc(gx, gy + bob, 7.5, 0, Math.PI * 2);
        o.fill();
        o.stroke();
      }

      // Stack quantity badge for stacked drops
      if (glt.qty > 1) {
        const qtyTxt = glt.qty >= 1000 ? `${(glt.qty / 1000).toFixed(1)}k` : `x${glt.qty}`;
        o.font = 'bold 8.5px Trebuchet MS';
        o.textAlign = 'right';
        o.strokeStyle = 'rgba(10, 8, 18, 0.96)';
        o.lineWidth = 2.6;
        o.strokeText(qtyTxt, gx + spriteSize * 0.5 + 3, gy + spriteSize * 0.45 + bob);
        o.fillStyle = '#fef08a';
        o.fillText(qtyTxt, gx + spriteSize * 0.5 + 3, gy + spriteSize * 0.45 + bob);
      }

      // Floating nameplate tag on Valuable / Rare ground loot so players spot them instantly
      if (isRare || isValuable) {
        const itemName = ITEMS_DEF[glt.itemId]?.name || glt.itemId;
        const tagText = `${isRare ? '★ ' : '✦ '}${itemName}${glt.qty > 1 ? ` x${glt.qty}` : ''}`;
        o.font = 'bold 8.5px Trebuchet MS';
        o.textAlign = 'center';
        const tw = o.measureText(tagText).width + 10;
        const ty = gy + 15;
        o.fillStyle = isRare ? 'rgba(34, 12, 54, 0.88)' : 'rgba(34, 22, 8, 0.86)';
        o.strokeStyle = isRare ? '#e879f9' : '#facc15';
        o.lineWidth = 1.1;
        o.beginPath();
        o.roundRect(gx - tw / 2, ty - 8, tw, 12.5, 4);
        o.fill();
        o.stroke();
        o.fillStyle = isRare ? '#f5d0fe' : '#fef08a';
        o.fillText(tagText, gx, ty + 1);
      }
      o.restore();
    }

    // Player HP bar & Ward tag
    const plx = frame.playerVisX * TILE_SIZE + 18;
    const ply = frame.playerVisY * TILE_SIZE + 18;
    if (frame.activeWard) {
      o.fillStyle = frame.activeWard.c;
      o.font = 'bold 9px Trebuchet MS';
      o.textAlign = 'center';
      o.fillText(frame.activeWard.t, plx, ply - 46);
    }
    o.fillStyle = '#18121e';
    o.fillRect(plx - 16, ply - 41, 32, 5);
    o.fillStyle = '#22c55e';
    o.fillRect(plx - 15, ply - 40, Math.round(30 * Math.max(0, frame.playerHpPct)), 3);

    if (frame.playerSpeech && zoom >= 0.72) {
      o.font = 'bold 8.5px Trebuchet MS';
      o.textAlign = 'center';
      const txt = frame.playerSpeech;
      const tw = Math.min(220, o.measureText(txt).width + 14);
      const bx = Math.max(viewLeft + 8, Math.min(viewLeft + viewW / zoom - tw - 8, plx - tw / 2));
      const by = ply - 68;
      o.fillStyle = 'rgba(255, 252, 240, 0.96)';
      o.strokeStyle = '#8b6d3b';
      o.lineWidth = 1.15;
      o.beginPath();
      o.roundRect(bx, by, tw, 17, 6);
      o.fill();
      o.stroke();
      const tailX = Math.max(bx + 8, Math.min(bx + tw - 8, plx));
      o.beginPath();
      o.moveTo(tailX - 3.5, by + 17);
      o.lineTo(tailX, by + 21);
      o.lineTo(tailX + 3.5, by + 17);
      o.closePath();
      o.fill();
      o.stroke();
      o.fillStyle = '#1e1628';
      o.fillText(txt, bx + tw / 2, by + 11.5, tw - 12);
    }

    // Town NPCs: Gold nameplates for interactive NPCs; lightweight ambient speech bubbles for background townsfolk
    for (const npc of frame.npcs) {
      if (npc.x < minTx - 3 || npc.x > maxTx + 3 || npc.y < minTy - 3 || npc.y > maxTy + 3) continue;
      const nx = npc.visX * TILE_SIZE + 18;
      const ny = npc.visY * TILE_SIZE + 18;
      const topY = ny - 45;
      o.textAlign = 'center';
      if (npc.interactive) {
        o.font = 'bold 9px Trebuchet MS';
        o.strokeStyle = 'rgba(12, 10, 22, 0.96)';
        o.lineWidth = 2.8;
        o.strokeText(npc.name, nx, topY);
        o.fillStyle = '#fde68a';
        o.fillText(npc.name, nx, topY);
        o.font = 'bold 7.5px Trebuchet MS';
        o.strokeText(npc.role, nx, topY + 9);
        o.fillStyle = '#cbd5e1';
        o.fillText(npc.role, nx, topY + 9);
      }

      if (npc.activeBark && zoom >= (npc.interactive ? 0.72 : 0.82)) {
        o.font = 'bold 8.5px Trebuchet MS';
        const txt = npc.activeBark;
        const tw = Math.min(200, o.measureText(txt).width + 14);
        const rawBx = nx - tw / 2;
        const bx = Math.max(viewLeft + 8, Math.min(viewLeft + viewW / zoom - tw - 8, rawBx));
        const by = npc.interactive ? topY - 26 : topY - 10;
        o.fillStyle = npc.interactive ? 'rgba(255, 252, 240, 0.94)' : 'rgba(241, 245, 252, 0.86)';
        o.strokeStyle = npc.interactive ? '#8b6d3b' : '#64748b';
        o.lineWidth = 1.15;
        o.beginPath();
        o.roundRect(bx, by, tw, 17, 6);
        o.fill();
        o.stroke();
        // Speech tail clamped cleanly to the bubble span
        const tailX = Math.max(bx + 8, Math.min(bx + tw - 8, nx));
        o.beginPath();
        o.moveTo(tailX - 3.5, by + 17);
        o.lineTo(tailX, by + 21);
        o.lineTo(tailX + 3.5, by + 17);
        o.closePath();
        o.fill();
        o.stroke();
        o.fillStyle = '#1e1628';
        o.fillText(txt, bx + tw / 2, by + 11.5);
      }
    }

    // World-anchored forge/hearth/campfire smoke & sparks
    const nowSec = frame.nowSec;

    // 1. Rising warm chimney/forge smoke wisps & glow sparks above active furnace/cooking stations
    for (const obj of frame.worldObjects) {
      if (obj.x < minTx - 2 || obj.x > maxTx + 2 || obj.y < minTy - 2 || obj.y > maxTy + 2) continue;
      if (obj.station === 'furnace' || obj.station === 'cooking' || obj.type === 'campfire') {
        const sx = obj.x * TILE_SIZE + TILE_SIZE / 2;
        const sy = obj.y * TILE_SIZE + 4;
        for (let w = 0; w < 3; w++) {
          const p = (nowSec * 0.45 + w * 0.33 + obj.x * 0.13) % 1;
          const wx = sx + Math.sin(nowSec * 2 + w * 2.1) * (4 + p * 8);
          const wy = sy - p * 34;
          o.fillStyle = `rgba(215, 222, 236, ${(1 - p) * 0.24})`;
          o.beginPath();
          o.arc(wx, wy, 3.2 + p * 5.2, 0, Math.PI * 2);
          o.fill();
        }
        // Subtle warm hearth spark anchored in world coordinates
        const sp = (nowSec * 1.1 + obj.y * 0.3) % 1;
        o.fillStyle = `rgba(251, 146, 60, ${(1 - sp) * 0.75})`;
        o.beginPath();
        o.arc(sx + Math.cos(nowSec * 5 + obj.x) * 5, sy - sp * 22, 1.5, 0, Math.PI * 2);
        o.fill();
      }
    }

    // Single Unified Overhead Circular Radial Fill Timer during active skilling
    if (frame.skillingRadial) {
      const sr = frame.skillingRadial;
      const rx = frame.playerVisX * TILE_SIZE + 18;
      const ry = frame.playerVisY * TILE_SIZE - (frame.activeWard ? 56 : 46);
      const rad = 14;
      const pct = Math.max(0, Math.min(1, sr.progress));

      o.save();
      // Subtle dark medallion backdrop
      o.fillStyle = 'rgba(13, 17, 28, 0.9)';
      o.beginPath();
      o.arc(rx, ry, rad + 2.5, 0, Math.PI * 2);
      o.fill();

      // Track ring
      o.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      o.lineWidth = 3.2;
      o.beginPath();
      o.arc(rx, ry, rad - 1, 0, Math.PI * 2);
      o.stroke();

      // Active radial progress arc
      o.strokeStyle = sr.color || '#facc15';
      o.lineWidth = 3.4;
      o.lineCap = 'round';
      o.beginPath();
      o.arc(rx, ry, rad - 1, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      o.stroke();

      // Crisp seconds remaining inside radial ring
      o.fillStyle = '#fef9c3';
      o.font = 'bold 8.5px Trebuchet MS';
      o.textAlign = 'center';
      o.fillText(`${Math.max(0.1, sr.secondsLeft).toFixed(1)}s`, rx, ry + 3);

      // Compact action caption (including remaining count) above the radial ring
      if (sr.label) {
        const caption = sr.sub ? `${sr.label} · ${sr.sub}` : sr.label;
        o.font = 'bold 8.5px Trebuchet MS';
        const tw = Math.max(54, o.measureText(caption).width + 12);
        o.fillStyle = 'rgba(13, 17, 28, 0.86)';
        o.beginPath();
        o.roundRect(rx - tw / 2, ry - rad - 16, tw, 13, 4);
        o.fill();
        o.strokeStyle = 'rgba(250, 204, 21, 0.35)';
        o.lineWidth = 0.9;
        o.stroke();
        o.fillStyle = '#fde68a';
        o.fillText(caption, rx, ry - rad - 6.5);
      }
      o.restore();
    }

    // Hitsplats
    for (const hs of frame.hitsplats) {
      o.fillStyle = hs.color;
      o.beginPath(); o.arc(hs.x, hs.y, 10, 0, Math.PI * 2); o.fill();
      o.strokeStyle = '#18121e'; o.lineWidth = 1.4; o.stroke();
      o.fillStyle = '#fff'; o.font = 'bold 11px Trebuchet MS'; o.textAlign = 'center';
      o.fillText(hs.dmg, hs.x, hs.y + 4);
    }

    o.restore();

    // === DYNAMIC WEATHER ATMOSPHERE & PRECIPITATION (SCREEN SPACE) ===
    if (frame.weather) {
      const w = frame.weather;
      const curDef = WEATHER_DEFS[w.current] || WEATHER_DEFS.sunny;
      const prevDef = WEATHER_DEFS[w.previous] || curDef;
      const tr = Math.max(0, Math.min(1, w.transition));
      const str = Math.max(0.25, Math.min(1, w.intensity));

      // Blended atmospheric sky wash
      const washR = Math.round(prevDef.skyWash[0] + (curDef.skyWash[0] - prevDef.skyWash[0]) * tr);
      const washG = Math.round(prevDef.skyWash[1] + (curDef.skyWash[1] - prevDef.skyWash[1]) * tr);
      const washB = Math.round(prevDef.skyWash[2] + (curDef.skyWash[2] - prevDef.skyWash[2]) * tr);
      const washA = (prevDef.skyWash[3] + (curDef.skyWash[3] - prevDef.skyWash[3]) * tr) * str;

      o.save();
      if (washA > 0.004) {
        o.fillStyle = `rgba(${washR}, ${washG}, ${washB}, ${washA.toFixed(3)})`;
        o.fillRect(0, 0, viewW, viewH);
      }

      const tSec = frame.nowSec;
      const activeAlpha = Math.max(0.15, tr) * str;

      if (curDef.precipKind === 'sunbeams') {
        // Warm diagonal sunlit rays & drifting golden motes
        o.save();
        o.globalCompositeOperation = 'screen';
        for (let b = 0; b < 4; b++) {
          const xStart = viewW * (0.08 + b * 0.24) + Math.sin(tSec * 0.35 + b) * 32;
          const beamW = 90 + (b % 2) * 45;
          const grad = o.createLinearGradient(xStart, 0, xStart + 180, viewH * 0.78);
          grad.addColorStop(0, `rgba(255, 238, 165, ${(0.11 * activeAlpha).toFixed(3)})`);
          grad.addColorStop(0.65, `rgba(255, 224, 130, ${(0.045 * activeAlpha).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(255, 224, 130, 0)');
          o.fillStyle = grad;
          o.beginPath();
          o.moveTo(xStart, 0);
          o.lineTo(xStart + beamW, 0);
          o.lineTo(xStart + beamW + 220, viewH * 0.85);
          o.lineTo(xStart + 160, viewH * 0.85);
          o.closePath();
          o.fill();
        }
        o.restore();
      } else if (curDef.precipKind === 'rain' || curDef.precipKind === 'storm') {
        const isStorm = curDef.precipKind === 'storm';
        const dropCount = Math.round(curDef.density * activeAlpha);
        const speedY = isStorm ? 690 : 520;
        const slantX = w.windX * 0.055;
        const streakLen = isStorm ? 22 : 16;

        o.lineCap = 'round';
        for (let i = 0; i < dropCount; i++) {
          const h1 = (i * 197.31) % 1;
          const h2 = (i * 353.17) % 1;
          const layer = i % 3 === 0 ? 1.25 : 0.82;
          const px = ((h1 * (viewW + 220) + tSec * w.windX * layer) % (viewW + 220) + (viewW + 220)) % (viewW + 220) - 110;
          const py = ((h2 * (viewH + 120) + tSec * speedY * layer) % (viewH + 120)) - 60;
          o.strokeStyle =
            i % 3 === 0
              ? `rgba(196, 226, 255, ${(0.56 * activeAlpha).toFixed(3)})`
              : `rgba(147, 197, 253, ${(0.34 * activeAlpha).toFixed(3)})`;
          o.lineWidth = i % 3 === 0 ? 1.45 : 1.0;
          o.beginPath();
          o.moveTo(px, py);
          o.lineTo(px + slantX * layer, py + streakLen * layer);
          o.stroke();
        }

        // Animated ground rain splash ripples
        const splashCount = isStorm ? 26 : 16;
        o.lineWidth = 1.0;
        for (let s = 0; s < splashCount; s++) {
          const cycle = (tSec * 2.1 + s * 0.37) % 1;
          const cell = Math.floor(tSec * 2.1 + s * 0.37);
          const sx = (((s * 173 + cell * 97) * 53.7) % viewW + viewW) % viewW;
          const sy = (((s * 241 + cell * 61) * 41.3) % viewH + viewH) % viewH;
          const rad = 2.0 + cycle * 6.5;
          o.strokeStyle = `rgba(191, 219, 254, ${((1 - cycle) * 0.42 * activeAlpha).toFixed(3)})`;
          o.beginPath();
          o.ellipse(sx, sy, rad, rad * 0.45, 0, 0, Math.PI * 2);
          o.stroke();
        }

        // Dramatic soft storm lightning flash
        if (w.lightningFlash > 0.02) {
          o.fillStyle = `rgba(224, 242, 254, ${(w.lightningFlash * 0.38).toFixed(3)})`;
          o.fillRect(0, 0, viewW, viewH);
        }
      } else if (curDef.precipKind === 'snow') {
        const flakeCount = Math.round(curDef.density * activeAlpha);
        for (let i = 0; i < flakeCount; i++) {
          const h1 = (i * 157.19) % 1;
          const h2 = (i * 283.47) % 1;
          const depth = i % 3 === 0 ? 1.35 : i % 3 === 1 ? 0.95 : 0.65;
          const sway = Math.sin(tSec * (1.2 + (i % 5) * 0.25) + i) * 26 * depth;
          const px = ((h1 * (viewW + 160) + tSec * w.windX * depth + sway) % (viewW + 160) + (viewW + 160)) % (viewW + 160) - 80;
          const py = ((h2 * (viewH + 80) + tSec * (54 * depth)) % (viewH + 80)) - 40;
          const r = (1.6 + (i % 3) * 1.1) * (depth * 0.85);
          o.fillStyle = `rgba(240, 249, 255, ${((0.46 + depth * 0.34) * activeAlpha).toFixed(3)})`;
          o.beginPath();
          o.arc(px, py, r, 0, Math.PI * 2);
          o.fill();
        }
      } else if (curDef.precipKind === 'mist') {
        // Drifting layered translucent mist banks
        for (let m = 0; m < 6; m++) {
          const span = viewW + 460;
          const mx = ((m * 290 + tSec * (18 + m * 5)) % span) - 230;
          const my = (m + 0.5) * (viewH / 6) + Math.sin(tSec * 0.4 + m * 1.3) * 24;
          const rx = 210 + (m % 3) * 65;
          const ry = 54 + (m % 2) * 22;
          const mg = o.createRadialGradient(mx, my, 12, mx, my, rx);
          mg.addColorStop(0, `rgba(226, 240, 248, ${(0.16 * activeAlpha).toFixed(3)})`);
          mg.addColorStop(0.55, `rgba(203, 224, 238, ${(0.08 * activeAlpha).toFixed(3)})`);
          mg.addColorStop(1, 'rgba(203, 224, 238, 0)');
          o.fillStyle = mg;
          o.beginPath();
          o.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
          o.fill();
        }
      } else if (w.current === 'overcast') {
        // Subtle drifting cloud shadows
        for (let c = 0; c < 3; c++) {
          const span = viewW + 520;
          const cxCloud = ((c * 380 - tSec * (14 + c * 4)) % span + span) % span - 260;
          const cyCloud = viewH * (0.2 + c * 0.3);
          const cg = o.createRadialGradient(cxCloud, cyCloud, 20, cxCloud, cyCloud, 240);
          cg.addColorStop(0, `rgba(18, 28, 48, ${(0.14 * activeAlpha).toFixed(3)})`);
          cg.addColorStop(1, 'rgba(18, 28, 48, 0)');
          o.fillStyle = cg;
          o.beginPath();
          o.ellipse(cxCloud, cyCloud, 240, 110, 0, 0, Math.PI * 2);
          o.fill();
        }
      }
      o.restore();
    }

    // Floating XP Drops (screen space top-right)
    if (frame.xpDrops.length > 0) {
      o.save();
      o.font = 'bold 11px Trebuchet MS';
      o.textAlign = 'right';
      for (let i = 0; i < frame.xpDrops.length; i++) {
        const xd = frame.xpDrops[i];
        const alpha = Math.min(1, xd.life * 2);
        const yy = 58 + (frame.xpDrops.length - 1 - i) * 18 - (1.45 - xd.life) * 12;
        o.globalAlpha = alpha;
        o.fillStyle = 'rgba(18, 14, 11, 0.85)';
        o.fillRect(viewW - 134, yy - 12, 122, 15);
        o.fillStyle = xd.color;
        o.fillText(xd.label + ' XP', viewW - 16, yy - 1);
      }
      o.restore();
    }
  }

  dispose() {
    this.worldAtlas.dispose();
    this.creatureAtlas.dispose();
    this.mobAtlas.dispose();
    this.charAtlas.dispose();
    this.npcAtlas.dispose();
    this.gl.deleteBuffer(this.instanceBuffer);
    this.gl.deleteVertexArray(this.quadVao);
    this.gl.deleteVertexArray(this.faceMeshVao);
    this.gl.deleteProgram(this.program);
  }
}
