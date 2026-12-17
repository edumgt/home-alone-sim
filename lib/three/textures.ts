import * as THREE from 'three';

export function createFloorTexture(
  theme: 'linoleum' | 'oak' | 'herringbone' | 'marble',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (theme === 'linoleum') {
    ctx.fillStyle = '#c5bfb0';
    ctx.fillRect(0, 0, size, size);
    const tile = 128;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        ctx.fillStyle =
          ((x + y) / tile) % 2 === 0 ? '#cbc5b6' : '#beb7a6';
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    ctx.strokeStyle = 'rgba(70,65,55,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  } else if (theme === 'oak') {
    ctx.fillStyle = '#c99e70';
    ctx.fillRect(0, 0, size, size);
    const plankH = 64;
    const tones = ['#c99e70', '#be9163', '#d0a77a', '#b88959'];
    for (let row = 0; row < size / plankH; row++) {
      const y = row * plankH;
      const offset = (row % 2) * 128;
      for (let col = -1; col < 3; col++) {
        const x = col * 256 + offset;
        ctx.fillStyle = tones[(row * 3 + col + 4) % tones.length];
        ctx.fillRect(x + 1, y + 1, 254, plankH - 2);
        // Wood grain lines
        ctx.strokeStyle = 'rgba(90, 55, 25, 0.12)';
        ctx.lineWidth = 1.5;
        for (let g = 10; g < plankH; g += 13) {
          ctx.beginPath();
          ctx.moveTo(x + 6, y + g);
          ctx.bezierCurveTo(
            x + 80,
            y + g + 3,
            x + 160,
            y + g - 3,
            x + 248,
            y + g,
          );
          ctx.stroke();
        }
      }
    }
  } else if (theme === 'herringbone') {
    ctx.fillStyle = '#b48a60';
    ctx.fillRect(0, 0, size, size);
    const step = 64;
    const tones = ['#ba9066', '#ab7f55', '#c59c72', '#a3774c'];
    for (let y = -size; y < size * 2; y += step) {
      for (let x = -size; x < size * 2; x += step) {
        const idx = Math.abs(Math.floor(x / step) + Math.floor(y / step));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(idx % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillStyle = tones[idx % tones.length];
        ctx.fillRect(-step * 0.48, -step * 0.22, step * 0.96, step * 0.44);
        ctx.strokeStyle = 'rgba(60,40,20,0.18)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-step * 0.48, -step * 0.22, step * 0.96, step * 0.44);
        ctx.restore();
      }
    }
  } else {
    // marble
    ctx.fillStyle = '#ece9e2';
    ctx.fillRect(0, 0, size, size);
    const tile = 256;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        ctx.fillStyle =
          ((x + y) / tile) % 2 === 0 ? '#f0ede6' : '#e4e0d8';
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        // Subtle marble veins
        ctx.strokeStyle = 'rgba(130, 125, 118, 0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 20, y + 30);
        ctx.bezierCurveTo(
          x + 90,
          y + 110,
          x + 150,
          y + 80,
          x + 230,
          y + 210,
        );
        ctx.stroke();
        ctx.strokeStyle = 'rgba(195, 165, 110, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 190, y + 20);
        ctx.bezierCurveTo(
          x + 140,
          y + 130,
          x + 80,
          y + 150,
          x + 30,
          y + 230,
        );
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRugTexture(
  baseColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven weave
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < size; y += 6) {
    ctx.fillRect(0, y, size, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let x = 0; x < size; x += 6) {
    ctx.fillRect(x, 0, 2, size);
  }

  // Border frame
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(10, 12, 16, 0.52)');
  grad.addColorStop(0.6, 'rgba(10, 12, 16, 0.18)');
  grad.addColorStop(1, 'rgba(10, 12, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface TvScreenController {
  texture: THREE.CanvasTexture;
  draw: (timeSec: number, isOn: boolean, isGlitch: boolean, tier: number) => void;
}

export function createTvScreenController(
  maxAnisotropy: number,
): TvScreenController {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let lastDrawBucket = -1;

  const draw = (
    timeSec: number,
    isOn: boolean,
    isGlitch: boolean,
    tier: number,
  ) => {
    const bucket = Math.floor(timeSec * 10);
    if (bucket === lastDrawBucket) return;
    lastDrawBucket = bucket;

    if (!isOn && !isGlitch) {
      ctx.fillStyle = '#0d1016';
      ctx.fillRect(0, 0, 256, 144);
      const grad = ctx.createLinearGradient(0, 0, 256, 144);
      grad.addColorStop(0, 'rgba(255,255,255,0.08)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.01)');
      grad.addColorStop(1, 'rgba(255,255,255,0.04)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 144);
      texture.needsUpdate = true;
      return;
    }

    if (isGlitch) {
      ctx.fillStyle = '#181a20';
      ctx.fillRect(0, 0, 256, 144);
      for (let i = 0; i < 42; i++) {
        const y = ((i * 19 + bucket * 23) % 144);
        const w = 40 + ((i * 37) % 180);
        const x = ((i * 53 + bucket * 17) % 220);
        ctx.fillStyle =
          i % 3 === 0 ? '#e2e8f0' : i % 3 === 1 ? '#38bdf8' : '#f43f5e';
        ctx.fillRect(x, y, w, 4);
      }
      ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.fillRect(58, 56, 140, 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('신호 불량!', 128, 78);
      texture.needsUpdate = true;
      return;
    }

    // Animated cozy show / sports / cinema based on tier
    const hueShift = (timeSec * 28 + tier * 55) % 360;
    const sky = ctx.createLinearGradient(0, 0, 0, 144);
    sky.addColorStop(0, `hsl(${hueShift}, 68%, 48%)`);
    sky.addColorStop(1, `hsl(${(hueShift + 45) % 360}, 60%, 24%)`);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 144);

    // Horizon hills & moving sun/circle
    const sunX = 128 + Math.cos(timeSec * 1.1) * 65;
    const sunY = 58 + Math.sin(timeSec * 1.6) * 18;
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, 144);
    ctx.lineTo(0, 102);
    ctx.quadraticCurveTo(64, 78, 128, 105);
    ctx.quadraticCurveTo(192, 130, 256, 94);
    ctx.lineTo(256, 144);
    ctx.closePath();
    ctx.fill();

    // Channel badge
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(10, 10, 62, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`CH ${tier}K`, 17, 24);

    texture.needsUpdate = true;
  };

  draw(0, false, false, 1);
  return { texture, draw };
}
