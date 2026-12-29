import * as THREE from 'three';

function finishTex(
  canvas: HTMLCanvasElement,
  isColor = true,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

/**
 * Subtle organic skin roughness/micro-grain texture so skin catches soft light
 * naturally instead of appearing flat plastic.
 */
export function createSkinRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a8a8a8';
  ctx.fillRect(0, 0, size, size);

  // Subtle deterministic pore/tone variation
  for (let i = 0; i < 2400; i++) {
    const x = (i * 97 + (i % 13) * 19) % size;
    const y = (i * 53 + Math.floor(i / 7) * 29) % size;
    const v = 148 + (i % 38);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  return finishTex(canvas, false, 2, 2);
}

/**
 * Detailed natural human iris texture (dark limbal ring, radial iris fibers,
 * crisp pupil, warm subtle cornea sheen).
 */
export function createEyeIrisTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Sclera white base with very soft edge shading
  const scleraGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 64);
  scleraGrad.addColorStop(0, '#fcfbfa');
  scleraGrad.addColorStop(0.76, '#f2efec');
  scleraGrad.addColorStop(1, '#d8ccc6');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  // Natural dark brown iris filling more of the almond aperture (calm human gaze)
  const irisR = 41;
  const irisGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, irisR);
  irisGrad.addColorStop(0, '#140f0c');
  irisGrad.addColorStop(0.42, '#3b281c');
  irisGrad.addColorStop(0.8, '#543927');
  irisGrad.addColorStop(0.92, '#221712');
  irisGrad.addColorStop(1, '#120d0b');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle radial iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(138, 96, 62, 0.28)' : 'rgba(20, 14, 10, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp pupil
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fill();

  // Natural dual catchlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.ellipse(cx + 11, cy - 11, 5.8, 4.6, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(cx - 9, cy + 10, 2.6, 0, Math.PI * 2);
  ctx.fill();

  return finishTex(canvas, true);
}

/**
 * Directional silky hair strand bump/albedo modulation map so hair reads with
 * natural depth and specular ribbon highlights.
 */
export function createHairStrandTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 2) {
    const wave = Math.sin(x * 0.23) * 14 + Math.cos(x * 0.61) * 10;
    const tone = Math.max(150, Math.min(252, Math.round(212 + wave)));
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
    ctx.fillRect(x, 0, 2, h);
  }

  // Soft horizontal sheen band
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(0,0,0,0.16)');
  sheen.addColorStop(0.32, 'rgba(255,255,255,0.2)');
  sheen.addColorStop(0.55, 'rgba(0,0,0,0.06)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  return finishTex(canvas, false, 2, 1);
}

/**
 * Fine woven knit cotton / athletic fabric bump texture so clothes show realistic
 * textile micro-structure under soft lighting.
 */
export function createFabricWeaveTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e0e0e0';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = alt ? '#f2f2f2' : '#c8c8c8';
      ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = alt ? '#d2d2d2' : '#ededed';
      ctx.fillRect(x + 2, y + 2, 2, 2);
    }
  }

  return finishTex(canvas, false, 4, 4);
}
