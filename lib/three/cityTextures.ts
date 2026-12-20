import * as THREE from 'three';

function finishTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#313742';
  ctx.fillRect(0, 0, size, size);

  // Subtle deterministic asphalt aggregate speckle
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % size;
    const y = (i * 139 + Math.floor(i / 4) * 17) % size;
    const v = 38 + (i % 34);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Faint wear tracks
  ctx.fillStyle = 'rgba(15, 19, 26, 0.14)';
  ctx.fillRect(0, 56, size, 28);
  ctx.fillRect(0, 172, size, 28);

  return finishTexture(canvas, maxAnisotropy, true);
}

export function createSidewalkTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b9bcc2';
  ctx.fillRect(0, 0, size, size);

  const cell = 64;
  const tones = ['#c5c7cc', '#b8bbc1', '#c0c3c8', '#b2b6bc'];
  for (let row = 0; row < 4; row++) {
    const offset = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const x = col * cell + offset;
      const y = row * cell;
      ctx.fillStyle = tones[(row * 3 + col + 4) % tones.length];
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
    }
  }

  ctx.strokeStyle = 'rgba(65, 72, 84, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += cell) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  return finishTexture(canvas, maxAnisotropy, true);
}

export interface SignTextureOptions {
  title: string;
  subtitle?: string;
  badge?: string;
  bgColor: string;
  fgColor: string;
  accentColor: string;
  width?: number;
  height?: number;
}

export function createSignTexture(
  opts: SignTextureOptions,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = opts.width ?? 512;
  const h = opts.height ?? 144;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = opts.bgColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle top accent band
  ctx.fillStyle = opts.accentColor;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 8, w, 8);

  // Frame border
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 16, w - 12, h - 28);

  let textCenterX = w / 2;
  let hasBadge = false;
  if (opts.badge) {
    hasBadge = true;
    const r = Math.min(32, h * 0.26);
    const bx = 26 + r;
    const by = h / 2 + 2;
    ctx.fillStyle = opts.accentColor;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(r * 1.1)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.badge, bx, by + 1);
    const rightOfBadge = bx + r + 14;
    textCenterX = (rightOfBadge + (w - 16)) / 2;
  }

  ctx.fillStyle = opts.fgColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (opts.subtitle) {
    ctx.font = `bold ${Math.round(h * (hasBadge ? 0.31 : 0.36))}px sans-serif`;
    ctx.fillText(opts.title, textCenterX, h * 0.42);
    ctx.fillStyle = opts.accentColor === opts.bgColor ? opts.fgColor : '#e2e8f0';
    ctx.font = `600 ${Math.round(h * (hasBadge ? 0.145 : 0.17))}px sans-serif`;
    ctx.fillText(opts.subtitle, textCenterX, h * 0.74);
  } else {
    ctx.font = `bold ${Math.round(h * 0.42)}px sans-serif`;
    ctx.fillText(opts.title, textCenterX, h * 0.52);
  }

  return finishTexture(canvas, maxAnisotropy, false);
}

export function createBuildingFacadeTexture(
  wallHex: string,
  litHex: string,
  cols: number,
  rows: number,
  seedOffset: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal concrete band rhythm
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.1)';
    ctx.fillRect(0, r * cellH, w, 4);

    for (let c = 0; c < cols; c++) {
      const hash = (r * 31 + c * 17 + seedOffset * 13) % 11;
      const isLit = hash < 4;
      const isWarm = hash === 1 || hash === 2;
      const px = c * cellW + cellW * 0.18;
      const py = r * cellH + cellH * 0.22;
      const pw = cellW * 0.64;
      const ph = cellH * 0.54;

      // Window recess
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);

      if (isLit) {
        ctx.fillStyle = isWarm ? litHex : '#dbeafe';
      } else {
        ctx.fillStyle = '#334155';
      }
      ctx.fillRect(px, py, pw, ph);

      // Subtle window mullion bar
      ctx.fillStyle = 'rgba(20, 26, 36, 0.35)';
      ctx.fillRect(px + pw / 2 - 1, py, 2, ph);
    }
  }

  return finishTexture(canvas, maxAnisotropy, false);
}

export function createSubwayCarTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Brushed stainless steel body
  ctx.fillStyle = '#d7dde5';
  ctx.fillRect(0, 0, w, h);

  // Lower dark skirt shadow
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, h - 18, w, 18);

  // Iconic Seoul Line 2 emerald green stripes
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, h - 38, w, 18);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 14, w, 7);

  // Illuminated passenger windows & doors
  const doorPositions = [88, 256, 424];
  for (const dx of doorPositions) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(dx - 26, 30, 52, h - 48);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(dx - 20, 38, 17, 34);
    ctx.fillRect(dx + 3, 38, 17, 34);
    ctx.fillStyle = '#475569';
    ctx.fillRect(dx - 1, 30, 2, h - 48);
  }

  const winRanges: Array<[number, number]> = [
    [16, 46],
    [126, 94],
    [294, 94],
    [462, 34],
  ];
  for (const [wx, ww] of winRanges) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx - 2, 34, ww + 4, 38);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(wx, 36, ww, 34);
  }

  return finishTexture(canvas, maxAnisotropy, false);
}

export function createStorefrontTexture(
  accentColor: string,
  shelfColors: string[],
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm brightly lit interior background
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, w, h);

  // Interior shelves with colorful goods
  for (let row = 0; row < 3; row++) {
    const y = 30 + row * 28;
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(10, y + 18, w - 20, 6);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = shelfColors[(i + row) % shelfColors.length];
      ctx.fillRect(14 + i * 19, y + 4, 14, 14);
    }
  }

  // Mullions & window frame
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = '#334155';
  ctx.fillRect(w / 3, 0, 5, h);
  ctx.fillRect((w * 2) / 3, 0, 5, h);

  // Bottom kick plate
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, h - 14, w, 14);

  return finishTexture(canvas, maxAnisotropy, false);
}
