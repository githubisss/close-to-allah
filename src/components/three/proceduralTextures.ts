import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodAlbedo: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  skyDay: THREE.CanvasTexture;
  skyNight: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  waterfallMap: THREE.CanvasTexture;
  sunGlow: THREE.CanvasTexture;
  petalMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createWoodPlankTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  // Rich warm cedar base
  ctx.fillStyle = '#c87735';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);

  const planks = 6;
  const plankH = size / planks;

  for (let p = 0; p < planks; p += 1) {
    const y = p * plankH;
    const toneShift = ((p * 37) % 24) - 12;
    const r = Math.min(255, Math.max(0, 212 + toneShift));
    const g = Math.min(255, Math.max(0, 128 + Math.round(toneShift * 0.7)));
    const b = Math.min(255, Math.max(0, 56 + Math.round(toneShift * 0.45)));

    const grad = ctx.createLinearGradient(0, y, 0, y + plankH);
    grad.addColorStop(0, `rgb(${r + 10}, ${g + 10}, ${b + 6})`);
    grad.addColorStop(0.5, `rgb(${r}, ${g}, ${b})`);
    grad.addColorStop(1, `rgb(${r - 18}, ${g - 16}, ${b - 12})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, plankH - 4);

    // Organic horizontal wood grain streaks
    for (let i = 0; i < 42; i += 1) {
      const gy = y + 4 + ((i * 19 + p * 11) % (plankH - 12));
      const alpha = 0.06 + ((i * 7) % 10) * 0.012;
      ctx.strokeStyle = i % 3 === 0 ? `rgba(255, 214, 155, ${alpha})` : `rgba(88, 40, 12, ${alpha})`;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      for (let x = 0; x <= size; x += 64) {
        ctx.lineTo(x, gy + Math.sin(x * 0.02 + p * 1.4 + i) * 2.2);
      }
      ctx.stroke();

      rctx.strokeStyle = i % 2 === 0 ? 'rgba(155,155,155,0.4)' : 'rgba(225,225,225,0.3)';
      rctx.lineWidth = 1.5;
      rctx.beginPath();
      rctx.moveTo(0, gy);
      rctx.lineTo(size, gy);
      rctx.stroke();
    }

    // Plank dark seam
    ctx.fillStyle = '#4e2711';
    ctx.fillRect(0, y + plankH - 4, size, 4);
    rctx.fillStyle = '#f0f0f0';
    rctx.fillRect(0, y + plankH - 4, size, 4);

    // Subtle nail dots near left & right plank edges
    const nails = [26, 46, size - 46, size - 26];
    nails.forEach((nx) => {
      ctx.fillStyle = '#5c3419';
      ctx.beginPath();
      ctx.arc(nx, y + plankH * 0.35, 3.2, 0, Math.PI * 2);
      ctx.arc(nx, y + plankH * 0.65, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,220,165,0.35)';
      ctx.beginPath();
      ctx.arc(nx - 0.8, y + plankH * 0.35 - 0.8, 1.3, 0, Math.PI * 2);
      ctx.arc(nx - 0.8, y + plankH * 0.65 - 0.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = maxAnisotropy;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;

  const roughness = new THREE.CanvasTexture(rc);
  roughness.anisotropy = maxAnisotropy;
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;

  return { albedo, roughness };
}

function createSkyTexture(isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isNight) {
    grad.addColorStop(0.0, '#101a2e');
    grad.addColorStop(0.32, '#1f2b48');
    grad.addColorStop(0.54, '#363b5e');
    grad.addColorStop(0.68, '#584e6f');
    grad.addColorStop(0.84, '#244658');
    grad.addColorStop(1.0, '#14333d');
  } else {
    // Dreamy pastel sunset lavender -> rose pink -> golden peach glow
    grad.addColorStop(0.0, '#9c6c9e');
    grad.addColorStop(0.28, '#cc89b0');
    grad.addColorStop(0.46, '#e6a6ba');
    grad.addColorStop(0.6, '#f6cfb8');
    grad.addColorStop(0.7, '#ffebd0');
    grad.addColorStop(0.82, '#c8dce0');
    grad.addColorStop(1.0, '#62b2c0');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft wispy clouds
  for (let i = 0; i < 24; i += 1) {
    const cx = (i * 97) % 512;
    const cy = 90 + ((i * 53) % 190);
    const rx = 55 + ((i * 29) % 70);
    const ry = 14 + ((i * 11) % 22);
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    if (isNight) {
      cg.addColorStop(0, 'rgba(190, 210, 240, 0.12)');
      cg.addColorStop(1, 'rgba(190, 210, 240, 0)');
    } else {
      cg.addColorStop(0, 'rgba(255, 242, 232, 0.34)');
      cg.addColorStop(0.5, 'rgba(247, 198, 215, 0.16)');
      cg.addColorStop(1, 'rgba(247, 198, 215, 0)');
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle stars at night
  if (isNight) {
    for (let i = 0; i < 110; i += 1) {
      const sx = (i * 73 + 19) % 512;
      const sy = (i * 41 + 7) % 220;
      const sr = 0.7 + ((i * 13) % 10) * 0.12;
      ctx.fillStyle = `rgba(255, 248, 224, ${0.35 + ((i * 17) % 60) / 100})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#38b5c9';
  ctx.fillRect(0, 0, size, size);

  // Shimmering turquoise wave caustics
  for (let i = 0; i < 120; i += 1) {
    const x = (i * 89) % size;
    const y = (i * 61) % size;
    const w = 44 + ((i * 19) % 70);
    const h = 10 + ((i * 11) % 18);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(170, 244, 250, 0.25)' : 'rgba(26, 134, 158, 0.26)';
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // White sunlit crest flecks
  for (let i = 0; i < 45; i += 1) {
    const x = (i * 127 + 23) % size;
    const y = (i * 79 + 41) % size;
    ctx.fillStyle = 'rgba(255, 250, 244, 0.28)';
    ctx.fillRect(x, y, 22 + (i % 24), 2.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 18);
  return tex;
}

function createWaterfallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(120, 224, 238, 0.65)');
  grad.addColorStop(0.5, 'rgba(220, 249, 255, 0.92)');
  grad.addColorStop(1, 'rgba(120, 224, 238, 0.65)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 48; i += 1) {
    const x = (i * 23) % 256;
    const y = (i * 59) % 512;
    const h = 45 + ((i * 31) % 110);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.55)' : 'rgba(95, 200, 220, 0.32)';
    ctx.fillRect(x, y, 4 + (i % 5), h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createSunGlowTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;

  // Soft radiating sun rays
  ctx.save();
  ctx.translate(half, half);
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.rotate(angle);
    const rg = ctx.createLinearGradient(0, 0, half, 0);
    rg.addColorStop(0, 'rgba(255, 245, 210, 0.24)');
    rg.addColorStop(0.6, 'rgba(255, 212, 178, 0.08)');
    rg.addColorStop(1, 'rgba(255, 200, 175, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(half, -22);
    ctx.lineTo(half, 22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Warm radial sun core halo
  const core = ctx.createRadialGradient(half, half, 12, half, half, half);
  core.addColorStop(0.0, 'rgba(255, 255, 245, 1)');
  core.addColorStop(0.18, 'rgba(255, 246, 208, 0.92)');
  core.addColorStop(0.42, 'rgba(255, 212, 184, 0.42)');
  core.addColorStop(0.75, 'rgba(244, 176, 194, 0.14)');
  core.addColorStop(1.0, 'rgba(244, 176, 194, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPetalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
  g.addColorStop(0, 'rgba(255, 225, 234, 1)');
  g.addColorStop(0.65, 'rgba(244, 152, 184, 0.92)');
  g.addColorStop(1, 'rgba(244, 152, 184, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(32, 32, 22, 13, 0.35, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const wood = createWoodPlankTextures(maxAnisotropy);
  const skyDay = createSkyTexture(false);
  const skyNight = createSkyTexture(true);
  const waterMap = createWaterTexture(maxAnisotropy);
  const waterfallMap = createWaterfallTexture();
  const sunGlow = createSunGlowTexture();
  const petalMap = createPetalTexture();

  return {
    woodAlbedo: wood.albedo,
    woodRoughness: wood.roughness,
    skyDay,
    skyNight,
    waterMap,
    waterfallMap,
    sunGlow,
    petalMap,
    dispose: () => {
      wood.albedo.dispose();
      wood.roughness.dispose();
      skyDay.dispose();
      skyNight.dispose();
      waterMap.dispose();
      waterfallMap.dispose();
      sunGlow.dispose();
      petalMap.dispose();
    },
  };
}
