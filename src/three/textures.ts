import * as THREE from 'three';

export interface WoodTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface ChessTexturePack {
  walnut: WoodTextureSet;
  maple: WoodTextureSet;
  frameWalnut: WoodTextureSet;
  oakTable: WoodTextureSet;
  leather: WoodTextureSet;
  ivoryPiece: WoodTextureSet;
  ebonyPiece: WoodTextureSet;
  felt: THREE.CanvasTexture;
  dispose: () => void;
}

// Fast deterministic hash for procedural noise
function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(x * freq, y * freq, seed + i * 19.3);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

interface WoodParams {
  size?: number;
  seed: number;
  baseRGB: [number, number, number];
  darkRGB: [number, number, number];
  highlightRGB: [number, number, number];
  ringFreq: number;
  warpStrength: number;
  poreStrength: number;
  baseRoughness: number; // 0..255
  roughnessVar: number;
  repeatX?: number;
  repeatY?: number;
  plankCount?: number;
}

function buildWoodTextureSet(params: WoodParams): WoodTextureSet {
  const size = params.size ?? 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const cd = cImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  const planks = params.plankCount ?? 0;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    const plankIdx = planks > 0 ? Math.floor(ny * planks) : 0;
    const plankLocal = planks > 0 ? (ny * planks) % 1 : 0.5;
    const isSeam = planks > 0 && (plankLocal < 0.012 || plankLocal > 0.988);
    const plankSeedOffset = plankIdx * 37.3;
    const plankTone = planks > 0 ? (hash2(plankIdx, 3, params.seed) - 0.5) * 14 : 0;

    for (let x = 0; x < size; x++) {
      const nx = x / size;

      const warp = fbm(nx * 2.2, ny * 6.0, params.seed + plankSeedOffset, 4) * params.warpStrength;
      const fineNoise = fbm(nx * 26.0, ny * 5.8, params.seed + 51.7 + plankSeedOffset, 3);
      const streak = fbm(nx * 3.0, ny * 48.0, params.seed + 103.1 + plankSeedOffset, 2);

      const grainCoord = ny * params.ringFreq + warp;
      const ring = 0.5 + 0.5 * Math.sin(grainCoord * Math.PI * 2);
      const ringSharp = Math.pow(ring, 1.65);

      const pore = smoothNoise(nx * 145, ny * 24, params.seed + 211 + plankSeedOffset);
      const poreMask = pore > 0.77 ? (pore - 0.77) * 4.4 * params.poreStrength : 0;

      const t = Math.min(1, Math.max(0, ringSharp * 0.72 + fineNoise * 0.28 + (streak - 0.5) * 0.22));
      const highlightMix = Math.max(0, (t - 0.74) / 0.26);

      const idx = (y * size + x) * 4;
      let r = params.darkRGB[0] + (params.baseRGB[0] - params.darkRGB[0]) * t + plankTone;
      let g = params.darkRGB[1] + (params.baseRGB[1] - params.darkRGB[1]) * t + plankTone * 0.85;
      let b = params.darkRGB[2] + (params.baseRGB[2] - params.darkRGB[2]) * t + plankTone * 0.7;

      r = r + (params.highlightRGB[0] - r) * highlightMix * 0.52 - poreMask * 32;
      g = g + (params.highlightRGB[1] - g) * highlightMix * 0.52 - poreMask * 26;
      b = b + (params.highlightRGB[2] - b) * highlightMix * 0.52 - poreMask * 20;

      if (isSeam) {
        r *= 0.42;
        g *= 0.42;
        b *= 0.42;
      }

      cd[idx] = Math.max(0, Math.min(255, r));
      cd[idx + 1] = Math.max(0, Math.min(255, g));
      cd[idx + 2] = Math.max(0, Math.min(255, b));
      cd[idx + 3] = 255;

      const bumpVal = isSeam
        ? 45
        : Math.max(0, Math.min(255, 138 + (ringSharp - 0.5) * 44 + (streak - 0.5) * 28 - poreMask * 90));
      bd[idx] = bd[idx + 1] = bd[idx + 2] = bumpVal;
      bd[idx + 3] = 255;

      const roughVal = isSeam
        ? 215
        : Math.max(0, Math.min(255, params.baseRoughness + (1 - ringSharp) * params.roughnessVar + poreMask * 48));
      rd[idx] = rd[idx + 1] = rd[idx + 2] = roughVal;
      rd[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const rx = params.repeatX ?? 1;
  const ry = params.repeatY ?? 1;

  const configure = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(colorCanvas, true);
  const bumpMap = configure(bumpCanvas, false);
  const roughnessMap = configure(roughCanvas, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates pebbled saddle-leather texture set for the desk blotter beneath the chess cabinet.
 */
function buildLeatherTextureSet(): WoodTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pebble = fbm(x * 0.24, y * 0.24, 307, 3);
      const micro = smoothNoise(x * 0.72, y * 0.72, 419);
      const v = pebble * 0.65 + micro * 0.35;
      const idx = (y * size + x) * 4;

      cImg.data[idx] = Math.max(0, Math.min(255, 22 + v * 18));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, 17 + v * 14));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, 14 + v * 11));
      cImg.data[idx + 3] = 255;

      const b = Math.max(0, Math.min(255, 100 + v * 110));
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = b;
      bImg.data[idx + 3] = 255;

      const r = Math.max(0, Math.min(255, 165 + (1 - v) * 48));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = r;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const configure = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(colorCanvas, true);
  const bumpMap = configure(bumpCanvas, false);
  const roughnessMap = configure(roughCanvas, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function buildFeltTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const grain = (Math.random() - 0.5) * 16;
    const idx = i * 4;
    // Deep heritage billiard baize green
    img.data[idx] = Math.max(0, Math.min(255, 18 + grain * 0.45));
    img.data[idx + 1] = Math.max(0, Math.min(255, 52 + grain));
    img.data[idx + 2] = Math.max(0, Math.min(255, 36 + grain * 0.7));
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an engraved antique-brass rank/file inlay label.
 */
export function createCoordinateLabelTexture(label: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.font = '600 66px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.fillText(label, size / 2 + 1.5, size / 2 + 2.5);

  const grad = ctx.createLinearGradient(0, 28, 0, size - 28);
  grad.addColorStop(0, '#e3cb96');
  grad.addColorStop(0.5, '#c9a96e');
  grad.addColorStop(1, '#987941');
  ctx.fillStyle = grad;
  ctx.fillText(label, size / 2, size / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createChessTexturePack(): ChessTexturePack {
  // Rich oil-finished American Black Walnut
  const walnut = buildWoodTextureSet({
    size: 512,
    seed: 11,
    darkRGB: [32, 18, 12],
    baseRGB: [68, 40, 24],
    highlightRGB: [110, 68, 40],
    ringFreq: 9.0,
    warpStrength: 1.85,
    poreStrength: 0.78,
    baseRoughness: 72,
    roughnessVar: 40,
  });

  // Warm Figured Curly Maple
  const maple = buildWoodTextureSet({
    size: 512,
    seed: 37,
    darkRGB: [168, 134, 92],
    baseRGB: [216, 188, 146],
    highlightRGB: [238, 217, 182],
    ringFreq: 10.5,
    warpStrength: 1.45,
    poreStrength: 0.24,
    baseRoughness: 64,
    roughnessVar: 32,
  });

  // Deep smoked walnut cabinet frame
  const frameWalnut = buildWoodTextureSet({
    size: 512,
    seed: 73,
    darkRGB: [22, 13, 9],
    baseRGB: [48, 28, 17],
    highlightRGB: [84, 52, 32],
    ringFreq: 8.0,
    warpStrength: 2.2,
    poreStrength: 0.86,
    baseRoughness: 68,
    roughnessVar: 36,
    repeatX: 2,
    repeatY: 1,
  });

  // Smoked European Oak Study Table with subtle plank seams
  const oakTable = buildWoodTextureSet({
    size: 512,
    seed: 223,
    darkRGB: [16, 12, 9],
    baseRGB: [30, 22, 16],
    highlightRGB: [48, 35, 25],
    ringFreq: 6.5,
    warpStrength: 1.6,
    poreStrength: 0.65,
    baseRoughness: 112,
    roughnessVar: 42,
    repeatX: 3,
    repeatY: 3,
    plankCount: 6,
  });

  const leather = buildLeatherTextureSet();

  // Aged French Boxwood / Antique Ivory
  const ivoryPiece = buildWoodTextureSet({
    size: 256,
    seed: 109,
    darkRGB: [208, 190, 158],
    baseRGB: [235, 223, 198],
    highlightRGB: [248, 241, 226],
    ringFreq: 15.0,
    warpStrength: 0.85,
    poreStrength: 0.14,
    baseRoughness: 48,
    roughnessVar: 24,
  });

  // Hand-rubbed Macassar Ebony
  const ebonyPiece = buildWoodTextureSet({
    size: 256,
    seed: 149,
    darkRGB: [15, 11, 9],
    baseRGB: [34, 23, 17],
    highlightRGB: [64, 41, 29],
    ringFreq: 13.5,
    warpStrength: 1.15,
    poreStrength: 0.36,
    baseRoughness: 46,
    roughnessVar: 24,
  });

  const felt = buildFeltTexture();

  return {
    walnut,
    maple,
    frameWalnut,
    oakTable,
    leather,
    ivoryPiece,
    ebonyPiece,
    felt,
    dispose: () => {
      walnut.dispose();
      maple.dispose();
      frameWalnut.dispose();
      oakTable.dispose();
      leather.dispose();
      ivoryPiece.dispose();
      ebonyPiece.dispose();
      felt.dispose();
    },
  };
}
