import * as THREE from 'three';
import type { ReagentSpec } from '../chemistry/data';

function fitCanvasFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight: string,
  family: string,
): number {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

export function createBottleLabelTexture(reagent: ReagentSpec, maxAniso: number): THREE.CanvasTexture {
  const w = 768;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Crisp soft-white lab paper (avoids ACES highlight blowout while staying bright)
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, w, h);

  // Crisp outer laboratory border frame
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Tall vivid color accent header band
  ctx.fillStyle = reagent.labelAccent;
  ctx.fillRect(8, 8, w - 16, 60);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(reagent.roleLabel.toUpperCase(), 28, 39, w - 200);

  ctx.textAlign = 'right';
  ctx.font = '800 25px "IBM Plex Mono", monospace';
  ctx.fillText(reagent.molarMass, w - 28, 39);

  // Primary: HUGE bold black Vietnamese reagent name
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';
  const nameSize = fitCanvasFont(
    ctx,
    reagent.shortName,
    w - 60,
    84,
    50,
    '800',
    '"Plus Jakarta Sans", system-ui, sans-serif',
  );
  ctx.font = `800 ${nameSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(reagent.shortName, w / 2, 152);

  // Secondary: Thick high-contrast chemical formula with subtle stroke for crispness
  const formulaSize = fitCanvasFont(
    ctx,
    reagent.formula,
    w - 56,
    62,
    36,
    '700',
    '"IBM Plex Mono", monospace',
  );
  ctx.font = `700 ${formulaSize}px "IBM Plex Mono", monospace`;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#020617';
  ctx.strokeText(reagent.formula, w / 2, 242);
  ctx.fillStyle = '#020617';
  ctx.fillText(reagent.formula, w / 2, 242);

  // Divider + clean hazard footer
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(36, 304, w - 72, 4);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(reagent.hazardText, w / 2, 342);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createBottleNameTagTexture(reagent: ReagentSpec, maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Sleek dark high-contrast rounded floor plaque
  const r = 16;
  const pad = 4;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(w - pad - r, pad);
  ctx.quadraticCurveTo(w - pad, pad, w - pad, pad + r);
  ctx.lineTo(w - pad, h - pad - r);
  ctx.quadraticCurveTo(w - pad, h - pad, w - pad - r, h - pad);
  ctx.lineTo(pad + r, h - pad);
  ctx.quadraticCurveTo(pad, h - pad, pad, h - pad - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();

  ctx.fillStyle = 'rgba(7, 12, 22, 0.94)';
  ctx.fill();
  ctx.strokeStyle = reagent.labelAccent;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Left color swatch bar
  ctx.save();
  ctx.clip();
  ctx.fillStyle = reagent.labelAccent;
  ctx.fillRect(pad, pad, 18, h - pad * 2);
  ctx.restore();

  // Bold white Vietnamese reagent name
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  const nameSize = fitCanvasFont(
    ctx,
    reagent.shortName,
    w - 56,
    46,
    30,
    '800',
    '"Plus Jakarta Sans", system-ui, sans-serif',
  );
  ctx.font = `800 ${nameSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(reagent.shortName, w / 2 + 8, 42);

  // Crisp formula subtitle
  ctx.fillStyle = '#bae6fd';
  const formulaSize = fitCanvasFont(
    ctx,
    reagent.formula,
    w - 56,
    28,
    20,
    '700',
    '"IBM Plex Mono", monospace',
  );
  ctx.font = `700 ${formulaSize}px "IBM Plex Mono", monospace`;
  ctx.fillText(reagent.formula, w / 2 + 8, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createSteamPuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
  grad.addColorStop(0, 'rgba(241, 245, 249, 0.55)');
  grad.addColorStop(0.4, 'rgba(226, 232, 240, 0.25)');
  grad.addColorStop(0.75, 'rgba(203, 213, 225, 0.06)');
  grad.addColorStop(1, 'rgba(203, 213, 225, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFlaskScaleTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Draw crisp white graduation ticks on the front side
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.lineWidth = 3;
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const marks = [20, 40, 60, 80, 100, 120];
  const baseY = h - 38;
  const topY = 58;

  // Vertical backbone line
  ctx.beginPath();
  ctx.moveTo(212, baseY + 8);
  ctx.lineTo(212, topY);
  ctx.stroke();

  for (const ml of marks) {
    const t = ml / 120;
    const y = baseY - t * (baseY - topY);
    ctx.beginPath();
    ctx.moveTo(212, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    ctx.fillText(`${ml}`, 266, y);
  }

  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('120 mL', 220, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 16, 0.65)');
  grad.addColorStop(0.55, 'rgba(2, 6, 16, 0.28)');
  grad.addColorStop(1, 'rgba(2, 6, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createSlateSurfaceTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const btx = cBump.getContext('2d')!;

  // Cool dark lab quartz/slate surface
  ctx.fillStyle = '#151f2d';
  ctx.fillRect(0, 0, size, size);

  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random subtle stone speckles
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 2.1;
    const v = 20 + Math.floor(rand() * 22);
    ctx.fillStyle = `rgba(${v}, ${v + 9}, ${v + 21}, 0.30)`;
    ctx.fillRect(x, y, r, r);

    const bv = 112 + Math.floor(rand() * 34);
    btx.fillStyle = `rgba(${bv},${bv},${bv},0.28)`;
    btx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = Math.min(8, maxAniso);

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = Math.min(8, maxAniso);

  return { map, bumpMap };
}

export function createHotplateDisplay(): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  update: (tempC: number, heating: boolean) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let lastKey = '';
  const update = (tempC: number, heating: boolean) => {
    const rounded = Math.round(tempC);
    const key = `${rounded}-${heating ? 1 : 0}`;
    if (key === lastKey) return;
    lastKey = key;

    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#090f1a';
    ctx.fillRect(0, 0, 256, 96);

    ctx.strokeStyle = heating ? '#f59e0b' : '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 88);

    ctx.fillStyle = heating ? '#fbbf24' : '#7dd3fc';
    ctx.font = '600 44px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${rounded}°C`, 128, 44);

    ctx.fillStyle = heating ? '#f59e0b' : '#94a3b8';
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(heating ? 'ĐANG ĐUN NÓNG' : 'CHỜ ĐUN', 128, 76);

    texture.needsUpdate = true;
  };

  update(25, false);
  return { canvas, texture, update };
}

export function createArReticleTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.arc(c, c, 170, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Four precision corner ticks
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 195, c + Math.sin(a) * 195);
    ctx.lineTo(c + Math.cos(a) * 230, c + Math.sin(a) * 230);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
