import * as THREE from 'three';
import { getTierSpec } from '../game/catalog';
import { FurnitureCategory } from '../game/types';

export interface BuiltFurnitureModel {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  tvScreenMesh?: THREE.Mesh;
  lampBulbMat?: THREE.MeshStandardMaterial;
  lampGlowDisc?: THREE.Mesh;
}

function makeMat(
  color: string | number,
  roughness: number,
  metalness = 0.05,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function addShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function buildChair(tier: number, primary: string, accent: string): THREE.Group {
  const g = new THREE.Group();
  const mainMat = makeMat(primary, tier >= 4 ? 0.35 : 0.78, tier === 1 ? 0.05 : 0.08);
  const frameMat = makeMat(
    accent,
    tier >= 3 ? 0.22 : 0.48,
    tier >= 3 ? 0.85 : 0.12,
  );

  // 4 legs
  const legGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.42, 10);
  const legOffsets = [
    [-0.2, 0.21, -0.18],
    [0.2, 0.21, -0.18],
    [-0.2, 0.21, 0.18],
    [0.2, 0.21, 0.18],
  ];
  for (const [lx, ly, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(lx, ly, lz);
    g.add(leg);
  }

  // Seat cushion
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, tier >= 3 ? 0.12 : 0.07, 0.46),
    mainMat,
  );
  seat.position.set(0, 0.43, 0);
  g.add(seat);

  // Backrest
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, tier >= 3 ? 0.46 : 0.36, 0.08),
    mainMat,
  );
  back.position.set(0, tier >= 3 ? 0.68 : 0.62, -0.2);
  back.rotation.x = -0.1;
  g.add(back);

  if (tier >= 2) {
    // Cushion pad on seat
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.05, 0.38),
      makeMat(tier === 2 ? '#f3efe6' : accent, 0.88, 0.02),
    );
    pad.position.set(0, 0.49, 0.01);
    g.add(pad);
  }

  if (tier >= 3) {
    // Armrests
    const armGeo = new THREE.BoxGeometry(0.08, 0.18, 0.42);
    const leftArm = new THREE.Mesh(armGeo, mainMat);
    leftArm.position.set(-0.24, 0.54, -0.01);
    g.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, mainMat);
    rightArm.position.set(0.24, 0.54, -0.01);
    g.add(rightArm);
  }

  if (tier === 4) {
    // Headrest pillow + reclined footrest bar
    const headrest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.34, 12),
      makeMat('#d4af37', 0.3, 0.75),
    );
    headrest.rotation.z = Math.PI / 2;
    headrest.position.set(0, 0.92, -0.22);
    g.add(headrest);

    const footRest = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.06, 0.18),
      mainMat,
    );
    footRest.position.set(0, 0.24, 0.29);
    footRest.rotation.x = 0.45;
    g.add(footRest);
  }

  return g;
}

function buildSofa(tier: number, primary: string, accent: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeMat(
    primary,
    tier === 4 ? 0.38 : 0.86,
    tier === 4 ? 0.08 : 0.02,
  );
  const trimMat = makeMat(
    accent,
    tier >= 3 ? 0.25 : 0.5,
    tier === 4 ? 0.88 : 0.15,
  );

  // Base platform
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.18, 0.78),
    tier === 1 ? bodyMat : trimMat,
  );
  base.position.set(0, tier === 1 ? 0.14 : 0.18, 0);
  g.add(base);

  if (tier >= 2) {
    const legGeo = new THREE.CylinderGeometry(0.032, 0.022, 0.12, 10);
    for (const lx of [-0.74, 0.74]) {
      for (const lz of [-0.31, 0.31]) {
        const leg = new THREE.Mesh(legGeo, trimMat);
        leg.position.set(lx, 0.06, lz);
        g.add(leg);
      }
    }
  }

  // Twin seat cushions
  const cushionCount = tier >= 3 ? 3 : 2;
  const cw = 1.44 / cushionCount - 0.02;
  for (let i = 0; i < cushionCount; i++) {
    const cx = -0.72 + (i + 0.5) * (1.44 / cushionCount);
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(cw, 0.16, 0.66),
      bodyMat,
    );
    cushion.position.set(cx, 0.34, 0.04);
    g.add(cushion);
  }

  // Backrest
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, tier >= 3 ? 0.46 : 0.38, 0.18),
    bodyMat,
  );
  back.position.set(0, 0.52, -0.3);
  g.add(back);

  // Armrests
  const armGeo = new THREE.BoxGeometry(0.16, tier >= 3 ? 0.34 : 0.26, 0.78);
  const leftArm = new THREE.Mesh(armGeo, bodyMat);
  leftArm.position.set(-0.77, 0.4, 0);
  g.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, bodyMat);
  rightArm.position.set(0.77, 0.4, 0);
  g.add(rightArm);

  // Decorative throw pillows
  const pillowMat = makeMat(
    tier === 1 ? '#e2e8f0' : tier === 2 ? '#e9c46a' : tier === 3 ? '#f4ede2' : '#d4af37',
    0.82,
    tier === 4 ? 0.35 : 0.02,
  );
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.1), pillowMat);
  p1.position.set(-0.52, 0.5, -0.13);
  p1.rotation.set(-0.22, 0.25, 0.12);
  g.add(p1);

  if (tier >= 2) {
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.1), pillowMat);
    p2.position.set(0.52, 0.5, -0.13);
    p2.rotation.set(-0.22, -0.25, -0.12);
    g.add(p2);
  }

  return g;
}

function buildTv(
  tier: number,
  primary: string,
  accent: string,
  tvScreenTex?: THREE.CanvasTexture,
): { group: THREE.Group; screenMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const standMat = makeMat(accent, tier >= 3 ? 0.28 : 0.55, tier >= 3 ? 0.65 : 0.1);
  const bezelMat = makeMat(primary, 0.25, 0.45);
  const screenMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tvScreenTex || null,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: tvScreenTex || null,
    emissiveIntensity: 0.72,
    roughness: 0.14,
    metalness: 0.1,
  });

  // Media console / cabinet
  const cabinetW = tier === 1 ? 0.95 : tier === 2 ? 1.35 : 1.68;
  const cabinetH = tier === 1 ? 0.44 : 0.42;
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(cabinetW, cabinetH, 0.46),
    standMat,
  );
  cabinet.position.set(0, cabinetH / 2 + 0.08, 0);
  g.add(cabinet);

  // Cabinet legs
  const legGeo = new THREE.CylinderGeometry(0.025, 0.02, 0.08, 8);
  for (const lx of [-cabinetW * 0.42, cabinetW * 0.42]) {
    for (const lz of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(legGeo, bezelMat);
      leg.position.set(lx, 0.04, lz);
      g.add(leg);
    }
  }

  // Cabinet drawer seams
  const drawer = new THREE.Mesh(
    new THREE.BoxGeometry(cabinetW * 0.86, cabinetH * 0.55, 0.02),
    makeMat(tier >= 3 ? '#1e293b' : '#b8946e', 0.45, 0.2),
  );
  drawer.position.set(0, cabinetH / 2 + 0.08, 0.235);
  g.add(drawer);

  let screenMesh: THREE.Mesh;
  if (tier === 1) {
    // Classic chunky CRT TV + rabbit-ear antennas
    const crtBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.54, 0.42),
      bezelMat,
    );
    crtBody.position.set(0, cabinetH + 0.35, -0.02);
    g.add(crtBody);

    screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.4), screenMat);
    screenMesh.position.set(0, cabinetH + 0.36, 0.195);
    g.add(screenMesh);

    const antGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.32, 6);
    const antL = new THREE.Mesh(antGeo, makeMat('#cbd5e1', 0.2, 0.9));
    antL.position.set(-0.1, cabinetH + 0.74, -0.04);
    antL.rotation.z = 0.45;
    g.add(antL);
    const antR = new THREE.Mesh(antGeo, makeMat('#cbd5e1', 0.2, 0.9));
    antR.position.set(0.1, cabinetH + 0.74, -0.04);
    antR.rotation.z = -0.45;
    g.add(antR);
  } else {
    // Flat panel LED / QLED / OLED
    const w = tier === 2 ? 1.02 : tier === 3 ? 1.38 : 1.62;
    const h = tier === 2 ? 0.6 : tier === 3 ? 0.78 : 0.9;
    const neck = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.18, 0.08),
      makeMat('#64748b', 0.22, 0.85),
    );
    neck.position.set(0, cabinetH + 0.14, -0.06);
    g.add(neck);

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.05),
      bezelMat,
    );
    panel.position.set(0, cabinetH + 0.2 + h / 2, -0.04);
    g.add(panel);

    screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.06, h - 0.06),
      screenMat,
    );
    screenMesh.position.set(0, cabinetH + 0.2 + h / 2, -0.012);
    g.add(screenMesh);

    if (tier >= 3) {
      // Soundbar + twin speakers on Tier 4
      const soundbar = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.72, 0.08, 0.1),
        makeMat('#0f172a', 0.35, 0.6),
      );
      soundbar.position.set(0, cabinetH + 0.12, 0.13);
      g.add(soundbar);
    }
    if (tier === 4) {
      const spkGeo = new THREE.BoxGeometry(0.14, 0.45, 0.16);
      const spkMat = makeMat('#1f242d', 0.3, 0.7);
      const spkL = new THREE.Mesh(spkGeo, spkMat);
      spkL.position.set(-0.88, 0.32, 0.02);
      g.add(spkL);
      const spkR = new THREE.Mesh(spkGeo, spkMat);
      spkR.position.set(0.88, 0.32, 0.02);
      g.add(spkR);
    }
  }

  return { group: g, screenMesh };
}

function buildTable(tier: number, primary: string, accent: string): THREE.Group {
  const g = new THREE.Group();
  const topMat = makeMat(
    primary,
    tier === 3 ? 0.08 : tier === 4 ? 0.18 : 0.48,
    tier === 3 ? 0.15 : 0.05,
    tier === 3 ? { transparent: true, opacity: 0.72 } : {},
  );
  const legMat = makeMat(
    accent,
    tier >= 3 ? 0.22 : 0.45,
    tier >= 3 ? 0.85 : 0.12,
  );

  const h = tier === 1 ? 0.34 : 0.44;
  const top =
    tier >= 2 && tier !== 3
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.055, 24), topMat)
      : new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.055, 0.64), topMat);
  top.position.set(0, h, 0);
  g.add(top);

  const legGeo = new THREE.CylinderGeometry(0.025, 0.02, h - 0.02, 10);
  for (const [lx, lz] of [
    [-0.25, -0.22],
    [0.25, -0.22],
    [-0.25, 0.22],
    [0.25, 0.22],
  ]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, (h - 0.02) / 2, lz);
    g.add(leg);
  }

  // Cute tabletop mug / book accent
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.04, 0.09, 12),
    makeMat('#e76f51', 0.35, 0.05),
  );
  mug.position.set(0.12, h + 0.07, 0.06);
  g.add(mug);

  if (tier >= 2) {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.035, 0.16),
      makeMat('#2a9d8f', 0.72, 0.04),
    );
    book.position.set(-0.11, h + 0.045, -0.04);
    book.rotation.y = 0.24;
    g.add(book);
  }

  return g;
}

function buildLamp(
  tier: number,
  primary: string,
  accent: string,
): {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  glowDisc: THREE.Mesh;
} {
  const g = new THREE.Group();
  const baseMat = makeMat(accent, tier >= 3 ? 0.2 : 0.45, tier >= 3 ? 0.85 : 0.2);
  const shadeMat = makeMat(primary, 0.78, 0.04, {
    emissive: new THREE.Color('#ffcf75'),
    emissiveIntensity: 0.35,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff6d6',
    emissive: new THREE.Color('#ffd478'),
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Floor base disc
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.05, 18),
    baseMat,
  );
  base.position.set(0, 0.025, 0);
  g.add(base);

  if (tier === 1) {
    // Small side stool + desk lamp
    const stool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.45, 14),
      makeMat('#8b6b4d', 0.65, 0.05),
    );
    stool.position.set(0, 0.225, 0);
    g.add(stool);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.36, 10),
      baseMat,
    );
    pole.position.set(0, 0.63, 0);
    g.add(pole);

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.22, 16, 1, true),
      shadeMat,
    );
    shade.position.set(0, 0.84, 0);
    g.add(shade);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), bulbMat);
    bulb.position.set(0, 0.78, 0);
    g.add(bulb);
  } else if (tier === 2) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.032, 1.35, 12),
      baseMat,
    );
    pole.position.set(0, 0.7, 0);
    g.add(pole);

    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.26, 0.3, 18),
      shadeMat,
    );
    shade.position.set(0, 1.42, 0);
    g.add(shade);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), bulbMat);
    bulb.position.set(0, 1.34, 0);
    g.add(bulb);
  } else {
    // Tier 3 & 4 arched / crystal floor lamp
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.05, -0.1),
      new THREE.Vector3(0, 1.1, -0.12),
      new THREE.Vector3(0, 1.65, 0.05),
      new THREE.Vector3(0, 1.52, 0.24),
    ]);
    const arch = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 20, 0.022, 8, false),
      baseMat,
    );
    g.add(arch);

    const dome = new THREE.Mesh(
      tier === 4
        ? new THREE.OctahedronGeometry(0.2, 1)
        : new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      shadeMat,
    );
    dome.position.set(0, 1.46, 0.24);
    g.add(dome);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), bulbMat);
    bulb.position.set(0, 1.38, 0.24);
    g.add(bulb);
  }

  // Warm floor light pool disc
  const glowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 20),
    new THREE.MeshBasicMaterial({
      color: '#ffd98e',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.018;
  g.add(glowDisc);

  return { group: g, bulbMat, glowDisc };
}

function buildPlant(tier: number, primary: string, accent: string): THREE.Group {
  const g = new THREE.Group();
  const potMat = makeMat(
    accent,
    tier >= 3 ? 0.24 : 0.72,
    tier === 4 ? 0.8 : 0.05,
  );
  const soilMat = makeMat('#3b2c20', 0.95, 0.0);
  const leafMat = makeMat(primary, 0.58, 0.03);

  const potH = tier === 1 ? 0.24 : tier === 2 ? 0.32 : 0.4;
  const potR = tier === 1 ? 0.16 : 0.22;

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(potR, potR * 0.76, potH, 16),
    potMat,
  );
  pot.position.set(0, potH / 2, 0);
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(potR * 0.92, potR * 0.92, 0.03, 14),
    soilMat,
  );
  soil.position.set(0, potH - 0.01, 0);
  g.add(soil);

  if (tier === 1) {
    // Cute cactus
    const mainC = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 0.26, 6, 12),
      leafMat,
    );
    mainC.position.set(0, potH + 0.16, 0);
    g.add(mainC);
    const armC = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.045, 0.12, 6, 10),
      leafMat,
    );
    armC.position.set(0.09, potH + 0.18, 0);
    armC.rotation.z = -0.6;
    g.add(armC);
  } else {
    // Stem + layered botanical fronds
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.035, 0.45 + tier * 0.15, 8),
      makeMat('#5c4732', 0.85, 0.02),
    );
    stem.position.set(0, potH + 0.22 + tier * 0.06, 0);
    g.add(stem);

    const leafCount = 4 + tier * 2;
    for (let i = 0; i < leafCount; i++) {
      const ang = (i / leafCount) * Math.PI * 2;
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        leafMat,
      );
      leaf.scale.set(1.1, 0.22, 1.8);
      const rad = 0.16 + (i % 2) * 0.09;
      leaf.position.set(
        Math.cos(ang) * rad,
        potH + 0.36 + (i % 3) * 0.14 + tier * 0.06,
        Math.sin(ang) * rad,
      );
      leaf.rotation.y = -ang + Math.PI / 2;
      leaf.rotation.x = 0.32;
      g.add(leaf);
    }
  }

  return g;
}

export function buildFurnitureModel(
  id: string,
  category: FurnitureCategory,
  tier: number,
  tvScreenTex?: THREE.CanvasTexture,
): BuiltFurnitureModel {
  const spec = getTierSpec(category, tier);
  let group: THREE.Group;
  let tvScreenMesh: THREE.Mesh | undefined;
  let lampBulbMat: THREE.MeshStandardMaterial | undefined;
  let lampGlowDisc: THREE.Mesh | undefined;

  switch (category) {
    case 'chair':
      group = buildChair(tier, spec.primaryColor, spec.accentColor);
      break;
    case 'sofa':
      group = buildSofa(tier, spec.primaryColor, spec.accentColor);
      break;
    case 'tv': {
      const res = buildTv(tier, spec.primaryColor, spec.accentColor, tvScreenTex);
      group = res.group;
      tvScreenMesh = res.screenMesh;
      break;
    }
    case 'table':
      group = buildTable(tier, spec.primaryColor, spec.accentColor);
      break;
    case 'lamp': {
      const res = buildLamp(tier, spec.primaryColor, spec.accentColor);
      group = res.group;
      lampBulbMat = res.bulbMat;
      lampGlowDisc = res.glowDisc;
      break;
    }
    case 'plant':
      group = buildPlant(tier, spec.primaryColor, spec.accentColor);
      break;
  }

  addShadows(group);
  group.userData.furnitureId = id;

  // Hit proxy for fast & accurate raycasting
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(spec.sizeW * 0.92, 1.1, spec.sizeD * 0.92),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 0.55, 0);
  hitProxy.userData.furnitureId = id;
  hitProxy.userData.kind = 'furniture';
  group.add(hitProxy);

  return { group, hitProxy, tvScreenMesh, lampBulbMat, lampGlowDisc };
}
