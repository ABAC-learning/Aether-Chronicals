// Optimized WebGL2 GLSL ES 3.00 Instanced Sprite & Facial-Mesh Shaders
// - Branchless vertex animation using pin weights (0 = perimeter locked, 1 = interior facial morph)
// - Compact 4x vec4 per-instance attributes (no 4x4 matrix multiply per vertex)
// - Exact half-texel-aligned UV interpolation + mipmapped sampler

export const INSTANCED_VERT_SHADER = `#version 300 es
precision highp float;

// Per-vertex mesh attributes (shared quad or 3x3 subdivided facial mesh)
layout(location = 0) in vec2 aPos;         // [0..1] normalized mesh space
layout(location = 1) in vec2 aUv;          // [0..1] normalized local UV
layout(location = 2) in float aPinWeight;  // 0.0 = pinned perimeter (no clip), 1.0 = animated interior

// Per-instance attributes (divisor = 1)
layout(location = 3) in vec4 aInstRect;    // xy = world center (px), zw = world size (px)
layout(location = 4) in vec4 aInstUv;      // xy = u0, v0; zw = u1, v1 (half-texel aligned)
layout(location = 5) in vec4 aInstAnim;    // x = bob/blink, y = squashX, z = squashY, w = morphY
layout(location = 6) in vec4 aInstTint;    // rgb = color tint multiplier, a = white hit-flash [0..1]

uniform vec2 uCamCenter;   // Camera world center (px)
uniform vec2 uInvHalfView; // 2.0 * zoom / viewportSize (precomputed on CPU)

out vec2 vUv;
out vec4 vTint;

void main() {
  // Apply branchless facial/body squash-and-stretch modulated by perimeter pinWeight
  vec2 centered = aPos - vec2(0.5);
  float w = aPinWeight;

  // Interior facial vertices deform smoothly (blink / talk / fierce squint)
  // while perimeter vertices remain pinned (w = 0) to prevent clipping against head/hair
  vec2 scaleMod = mix(vec2(1.0), aInstAnim.yz, w);
  centered *= scaleMod;
  centered.y += aInstAnim.w * w;

  vec2 worldPx = aInstRect.xy + centered * aInstRect.zw + vec2(0.0, aInstAnim.x);
  vec2 clipPos = (worldPx - uCamCenter) * uInvHalfView;
  // Flip Y because 2D world coordinates increase downward while WebGL clip Y increases upward
  gl_Position = vec4(clipPos.x, -clipPos.y, 0.0, 1.0);

  vUv = mix(aInstUv.xy, aInstUv.zw, aUv);
  vTint = aInstTint;
}
`;

export const INSTANCED_FRAG_SHADER = `#version 300 es
precision mediump float;

uniform sampler2D uAtlas;

in vec2 vUv;
in vec4 vTint;

out vec4 outColor;

void main() {
  vec4 tex = texture(uAtlas, vUv);
  if (tex.a < 0.02) discard;

  vec3 tinted = tex.rgb * vTint.rgb;
  // Branchless hit-flash mix (vTint.a = 0 normal, 1 solid white hit flash)
  vec3 finalRgb = mix(tinted, vec3(1.0), vTint.a);
  outColor = vec4(finalRgb, tex.a);
}
`;

export function compileShaderProgram(
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string,
): WebGLProgram {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) throw new Error('Failed to create WebGL shader');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'Unknown shader compile error';
      gl.deleteShader(sh);
      throw new Error(log);
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Failed to create WebGL program');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'Unknown program link error';
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  return prog;
}
