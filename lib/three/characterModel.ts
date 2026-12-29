import * as THREE from 'three';
import { DEFAULT_CHARACTER_PROFILE } from '../game/catalog';
import { CharacterProfile, HairStyle, WorkoutKind } from '../game/types';
import {
  createEyeIrisTexture,
  createFabricWeaveTexture,
  createHairStrandTexture,
  createSkinRoughnessTexture,
} from './characterTextures';

export type CharacterPoseKind =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'watch_tv'
  | 'fix'
  | 'repair'
  | WorkoutKind;

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  hips: THREE.Group;
  torsoPivot: THREE.Group;
  head: THREE.Group;
  ponytailPivot: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftDumbbell: THREE.Group;
  rightDumbbell: THREE.Group;
  shadowDisc: THREE.Mesh;
  applyAppearance: (profile: CharacterProfile) => void;
  setPose: (
    pose: CharacterPoseKind,
    elapsedSec: number,
    walkPhase: number,
    dt: number,
    sitOffsetY?: number,
  ) => void;
  dispose: () => void;
}

/**
 * Helper to create a smooth anatomical LatheGeometry from [radius, y] pairs.
 * Optionally scales X and Z independently for oval cross-sections.
 */
function makeLatheSegment(
  profile: Array<[number, number]>,
  segments = 18,
  scaleX = 1,
  scaleZ = 1,
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Realistic knurled steel hex dumbbell for home training curls.
 */
function buildDumbbell(accentMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.25,
    metalness: 0.9,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: '#181c24',
    roughness: 0.58,
    metalness: 0.35,
  });

  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.26, 12),
    metalMat,
  );
  bar.rotation.z = Math.PI / 2;
  g.add(bar);

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.11, 12),
    accentMat,
  );
  grip.rotation.z = Math.PI / 2;
  g.add(grip);

  for (const dir of [-1, 1]) {
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.046, 6),
      plateMat,
    );
    plate.rotation.z = Math.PI / 2;
    plate.position.x = dir * 0.1;
    plate.castShadow = true;
    g.add(plate);

    const innerPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.022, 6),
      plateMat,
    );
    innerPlate.rotation.z = Math.PI / 2;
    innerPlate.position.x = dir * 0.068;
    g.add(innerPlate);

    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.006, 6, 6),
      accentMat,
    );
    trim.rotation.y = Math.PI / 2;
    trim.position.x = dir * 0.123;
    g.add(trim);
  }

  return g;
}

/**
 * Contoured modern running sneaker sitting flush at y = -0.09 inside ankle pivot
 * (so standing ankle y = 0.09 puts outsole bottom exactly at world y = 0.00).
 */
function buildSneaker(
  upperMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  soleMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();

  // Rubber tread outsole (bottom = -0.09)
  const tread = new THREE.Mesh(
    new THREE.BoxGeometry(0.098, 0.018, 0.235),
    darkMat,
  );
  tread.position.set(0, -0.081, 0.048);
  tread.castShadow = true;
  tread.receiveShadow = true;
  g.add(tread);

  // Sculpted ergonomic foam midsole (slightly thicker heel)
  const midsole = new THREE.Mesh(
    new THREE.BoxGeometry(0.102, 0.032, 0.228),
    soleMat,
  );
  midsole.position.set(0, -0.058, 0.046);
  midsole.castShadow = true;
  g.add(midsole);

  const heelLift = new THREE.Mesh(
    new THREE.CylinderGeometry(0.051, 0.054, 0.04, 14),
    soleMat,
  );
  heelLift.scale.set(0.95, 1, 1.15);
  heelLift.position.set(0, -0.054, -0.025);
  g.add(heelLift);

  // Rounded front toe bumper
  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 14, 10),
    soleMat,
  );
  toeCap.scale.set(0.98, 0.44, 1.08);
  toeCap.position.set(0, -0.05, 0.142);
  g.add(toeCap);

  // Contoured knit upper vamp
  const upper = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.045, 0.115, 6, 14),
    upperMat,
  );
  upper.rotation.x = Math.PI / 2 - 0.12;
  upper.scale.set(1.02, 1.0, 0.78);
  upper.position.set(0, -0.028, 0.048);
  upper.castShadow = true;
  g.add(upper);

  // Padded ankle collar + tongue
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.048, 0.048, 14),
    upperMat,
  );
  collar.scale.set(0.98, 1, 1.12);
  collar.position.set(0, -0.008, -0.01);
  g.add(collar);

  const tongue = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.052, 0.022),
    upperMat,
  );
  tongue.position.set(0, 0.008, 0.04);
  tongue.rotation.x = -0.35;
  g.add(tongue);

  // Laces (3 neat cross bars)
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.008, 0.01),
      soleMat,
    );
    lace.position.set(0, -0.003 - i * 0.008, 0.054 + i * 0.022);
    lace.rotation.x = 0.25;
    g.add(lace);
  }

  // Side dynamic athletic accent stripes
  for (const sx of [-1, 1]) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.02, 0.088),
      accentMat,
    );
    stripe.position.set(sx * 0.048, -0.026, 0.035);
    stripe.rotation.x = 0.18;
    g.add(stripe);
  }

  // Heel counter & pull tab
  const heelTab = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.042, 0.022),
    accentMat,
  );
  heelTab.position.set(0, -0.02, -0.062);
  g.add(heelTab);

  return g;
}

/**
 * Sculpted realistic hand (wrist collar + palm + thumb + 4 curled fingers).
 */
function buildHand(
  side: -1 | 1,
  skinMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; fingersPivot: THREE.Group } {
  const group = new THREE.Group();

  // Wrist bridge
  const wrist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.028, 0.03, 12),
    skinMat,
  );
  wrist.scale.set(1.05, 1, 0.72);
  wrist.position.y = -0.005;
  group.add(wrist);

  // Flattened sculpted palm
  const palm = new THREE.Mesh(
    new THREE.BoxGeometry(0.064, 0.072, 0.026),
    skinMat,
  );
  palm.position.set(0, -0.048, 0);
  palm.castShadow = true;
  group.add(palm);

  const palmPad = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 10, 8),
    skinMat,
  );
  palmPad.scale.set(0.96, 0.85, 0.48);
  palmPad.position.set(side * -0.012, -0.056, 0.008);
  group.add(palmPad);

  // Opposable thumb on medial side
  const thumb = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0095, 0.034, 4, 8),
    skinMat,
  );
  thumb.position.set(-side * 0.035, -0.046, 0.014);
  thumb.rotation.set(0.32, 0, side * 0.55);
  group.add(thumb);

  // Articulated 4-finger cluster so hands grip dumbbells & relax naturally
  const fingersPivot = new THREE.Group();
  fingersPivot.position.set(0, -0.08, 0);
  group.add(fingersPivot);

  const fingerSpecs: Array<[number, number, number]> = [
    [-0.022, 0.046, 0.008],
    [-0.007, 0.054, 0.0085],
    [0.008, 0.05, 0.008],
    [0.022, 0.038, 0.007],
  ];
  for (const [fx, len, rad] of fingerSpecs) {
    const f = new THREE.Mesh(
      new THREE.CapsuleGeometry(rad, len * 0.65, 4, 8),
      skinMat,
    );
    f.position.set(fx * (side === 1 ? -1 : 1), -len * 0.42, 0.004);
    f.rotation.x = 0.12;
    fingersPivot.add(f);
  }

  return { group, fingersPivot };
}

/**
 * Sculpted anatomical ear (helix rim + soft inner lobe).
 */
function buildEar(
  side: -1 | 1,
  skinMat: THREE.MeshStandardMaterial,
  innerSkinMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 12, 10),
    skinMat,
  );
  outer.scale.set(0.45, 1.32, 0.85);
  g.add(outer);

  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 10, 8),
    innerSkinMat,
  );
  inner.scale.set(0.45, 1.05, 0.65);
  inner.position.set(side * 0.004, 0.002, 0.003);
  g.add(inner);

  const lobe = new THREE.Mesh(
    new THREE.SphereGeometry(0.013, 8, 8),
    skinMat,
  );
  lobe.scale.set(0.55, 0.85, 0.72);
  lobe.position.set(side * -0.002, -0.024, 0.002);
  g.add(lobe);

  g.rotation.y = side * -0.25;
  return g;
}

export function createCharacterModel(
  shadowTex: THREE.CanvasTexture,
  initialProfile: CharacterProfile = DEFAULT_CHARACTER_PROFILE,
): CharacterRig {
  const root = new THREE.Group();
  root.name = 'PlayerCharacter';

  // Procedural PBR maps (100% zero external files)
  const skinRoughTex = createSkinRoughnessTexture();
  const irisTex = createEyeIrisTexture();
  const hairStrandTex = createHairStrandTexture();
  const fabricTex = createFabricWeaveTexture();

  // Soft radial contact shadow flush on floor (y = 0.015)
  const shadowGeo = new THREE.CircleGeometry(0.42, 28);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.016;
  root.add(shadowDisc);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Realistic PBR Materials (calibrated sheen to avoid chalky highlight washout)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: initialProfile.skinTone,
    roughness: 0.68,
    roughnessMap: skinRoughTex,
    metalness: 0.0,
    sheen: 0.08,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color('#e8a393'),
  });
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: initialProfile.skinTone,
    roughness: 0.78,
    metalness: 0.0,
  });
  const nostrilMat = new THREE.MeshStandardMaterial({
    color: '#6b4438',
    roughness: 0.9,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: initialProfile.hairColor,
    roughness: 0.68,
    bumpMap: hairStrandTex,
    bumpScale: 0.008,
    metalness: 0.04,
    sheen: 0.16,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color('#9ca3af'),
  });
  const topMat = new THREE.MeshPhysicalMaterial({
    color: initialProfile.topColor,
    roughness: 0.86,
    bumpMap: fabricTex,
    bumpScale: 0.005,
    metalness: 0.01,
    sheen: 0.14,
    sheenRoughness: 0.9,
  });
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: initialProfile.topColor,
    roughness: 0.86,
    bumpMap: fabricTex,
    bumpScale: 0.005,
    metalness: 0.01,
    sheen: 0.12,
    sheenRoughness: 0.9,
  });
  const bottomMat = new THREE.MeshPhysicalMaterial({
    color: initialProfile.bottomColor,
    roughness: 0.88,
    bumpMap: fabricTex,
    bumpScale: 0.005,
    metalness: 0.01,
    sheen: 0.1,
    sheenRoughness: 0.92,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: initialProfile.accentColor,
    roughness: 0.42,
    metalness: 0.14,
  });
  const shoeUpperMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.56,
    bumpMap: fabricTex,
    bumpScale: 0.003,
    metalness: 0.04,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.48,
    metalness: 0.04,
  });
  const darkSoleMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.82,
    metalness: 0.08,
  });
  const eyeIrisMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: irisTex,
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: '#171514',
    roughness: 0.72,
    metalness: 0.05,
  });
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: '#b67b72',
    roughness: 0.62,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.7,
  });
  const lipLineMat = new THREE.MeshStandardMaterial({
    color: '#8a524c',
    roughness: 0.75,
    metalness: 0.0,
  });
  const blushMat = new THREE.MeshBasicMaterial({
    color: '#d98882',
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: initialProfile.hairColor,
    roughness: 0.75,
  });
  const metalTrimMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.28,
    metalness: 0.85,
  });

  // =========================================================================
  // 1. HIPS / PELVIS (standing y = 0.90 -> sneaker outsoles sit flush at y = 0.00)
  // =========================================================================
  const hips = new THREE.Group();
  hips.position.set(0, 0.9, 0);
  bodyGroup.add(hips);

  const pelvisGeo = makeLatheSegment(
    [
      [0.095, -0.09],
      [0.145, -0.045],
      [0.158, 0.01],
      [0.144, 0.065],
      [0.128, 0.095],
    ],
    20,
    1.08,
    0.78,
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, bottomMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  hips.add(pelvisMesh);

  // Subtle glute contour at back (-Z) for realistic side/back profile
  for (const side of [-1, 1]) {
    const glute = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 12, 10),
      bottomMat,
    );
    glute.scale.set(0.95, 0.88, 0.72);
    glute.position.set(side * 0.066, -0.02, -0.064);
    hips.add(glute);
  }

  // Tailored athletic waistband + drawstring cords
  const waistband = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.138, 0.042, 22),
    accentMat,
  );
  waistband.scale.set(1.06, 1, 0.76);
  waistband.position.y = 0.072;
  hips.add(waistband);

  for (const sx of [-0.018, 0.018]) {
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.095, 6),
      soleMat,
    );
    cord.position.set(sx, 0.032, 0.112);
    cord.rotation.z = sx * -2.2;
    hips.add(cord);
  }

  // =========================================================================
  // 2. LEGS (articulated hip -> sculpted thigh -> knee -> sculpted calf -> ankle -> sneaker)
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.092, -0.02, 0);
    hips.add(hipPivot);

    // Anatomical quadricep/hamstring thigh (length 0.40, top y=0 -> knee y=-0.40)
    const thighGeo = makeLatheSegment(
      [
        [0.056, -0.4],
        [0.062, -0.32],
        [0.076, -0.22],
        [0.088, -0.11],
        [0.092, -0.02],
        [0.078, 0.04],
      ],
      18,
      0.95,
      1.04,
    );
    const thighMesh = new THREE.Mesh(thighGeo, bottomMat);
    thighMesh.castShadow = true;
    thighMesh.receiveShadow = true;
    hipPivot.add(thighMesh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.4, 0);
    hipPivot.add(kneePivot);

    const kneeMatRef = { isLegExposed: false };
    const kneeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 14, 12),
      bottomMat,
    );
    kneeCap.scale.set(0.95, 0.96, 1.02);
    kneeCap.position.set(0, -0.004, 0.004);
    kneePivot.add(kneeCap);

    // Shorts hem cuff shown for pro_gym
    const shortsHem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.069, 0.028, 16),
      bottomMat,
    );
    shortsHem.position.set(0, 0.145, 0);
    shortsHem.visible = false;
    hipPivot.add(shortsHem);

    // Anatomical sculpted exposed calf (shown ONLY for pro_gym shorts!)
    const calfGeo = makeLatheSegment(
      [
        [0.036, -0.39],
        [0.038, -0.31],
        [0.052, -0.2],
        [0.062, -0.11],
        [0.056, -0.03],
        [0.048, 0.02],
      ],
      16,
      0.93,
      1.05,
    );
    const calfMesh = new THREE.Mesh(calfGeo, skinMat);
    calfMesh.castShadow = true;
    calfMesh.receiveShadow = true;
    kneePivot.add(calfMesh);

    // Full-length slim-fit jogger lower leg matching thigh bottom radius cleanly (zero shin ledge)
    const pantLowerGeo = makeLatheSegment(
      [
        [0.042, -0.34],
        [0.046, -0.24],
        [0.056, -0.11],
        [0.057, -0.02],
        [0.055, 0.025],
      ],
      18,
      0.95,
      1.04,
    );
    const pantLowerMesh = new THREE.Mesh(pantLowerGeo, bottomMat);
    pantLowerMesh.castShadow = true;
    pantLowerMesh.receiveShadow = true;
    kneePivot.add(pantLowerMesh);

    // Tapered jogger ankle rib cuff matching pant tone cleanly
    const pantCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.039, 0.036, 16),
      bottomMat,
    );
    pantCuff.position.y = -0.335;
    kneePivot.add(pantCuff);

    // Exposed crew sock above sneaker
    const sockMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.039, 0.078, 14),
      shoeUpperMat,
    );
    sockMesh.position.y = -0.355;
    kneePivot.add(sockMesh);

    // Articulated ankle pivot (world y = 0.09 standing)
    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.39, 0);
    kneePivot.add(anklePivot);

    const sneaker = buildSneaker(shoeUpperMat, accentMat, soleMat, darkSoleMat);
    anklePivot.add(sneaker);

    return {
      hipPivot,
      kneePivot,
      anklePivot,
      thighMesh,
      calfMesh,
      kneeCap,
      pantLowerMesh,
      pantCuff,
      shortsHem,
      kneeMatRef,
    };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // 3. TORSO (sculpted waist -> ribcage -> chest -> trapezius -> neck)
  // =========================================================================
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.05, 0);
  hips.add(torsoPivot);

  // Continuous smooth athletic torso LatheGeometry (natural ribcage & chest slope, no bolted plate)
  const torsoGeo = makeLatheSegment(
    [
      [0.128, -0.01],
      [0.126, 0.09],
      [0.138, 0.2],
      [0.158, 0.3],
      [0.168, 0.375],
      [0.162, 0.435],
      [0.118, 0.472],
      [0.072, 0.488],
      [0.056, 0.494],
    ],
    26,
    1.1,
    0.76,
  );
  const chestMesh = new THREE.Mesh(torsoGeo, topMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoPivot.add(chestMesh);

  // Tailored shirt hem band
  const shirtHem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.132, 0.026, 22),
    topMat,
  );
  shirtHem.scale.set(1.1, 1, 0.76);
  shirtHem.position.y = 0.008;
  torsoPivot.add(shirtHem);

  // Minimalist athletic chest accent bar across upper chest (clean sportswear look)
  const chestStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.024, 0.024),
    accentMat,
  );
  chestStripe.position.set(0, 0.34, 0.122);
  torsoPivot.add(chestStripe);

  // Cozy hoodie pocket, hood collar & drawstrings (home_casual)
  const hoodiePocket = new THREE.Group();
  const pocketBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.175, 0.088, 0.032),
    topMat,
  );
  pocketBody.position.set(0, 0.135, 0.098);
  hoodiePocket.add(pocketBody);
  const hoodCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.024, 8, 20),
    topMat,
  );
  hoodCollar.rotation.x = Math.PI / 2 - 0.12;
  hoodCollar.position.set(0, 0.464, -0.018);
  hoodiePocket.add(hoodCollar);
  for (const sx of [-0.03, 0.03]) {
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.12, 6),
      soleMat,
    );
    string.position.set(sx, 0.39, 0.124);
    hoodiePocket.add(string);
  }
  torsoPivot.add(hoodiePocket);

  // Subtle tailored crew-neck collar ring matching shirt tone cleanly
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.012, 8, 22),
    topMat,
  );
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 0.478, 0.008);
  torsoPivot.add(collar);

  // Smooth tapered human neck seamlessly meeting upper chest & jaw
  const neckGeo = makeLatheSegment(
    [
      [0.068, 0.455],
      [0.056, 0.495],
      [0.05, 0.545],
      [0.053, 0.595],
    ],
    18,
    0.95,
    1.02,
  );
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.castShadow = true;
  torsoPivot.add(neck);

  // =========================================================================
  // 4. ARMS (sculpted deltoid -> bicep upper arm -> elbow -> tapered forearm -> wrist -> hand)
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.174, 0.412, 0);
    torsoPivot.add(shoulder);

    // Natural blended deltoid cap tucked smoothly into torso shoulder slope
    const deltoid = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 16, 12),
      sleeveMat,
    );
    deltoid.scale.set(0.88, 0.96, 0.92);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    // Sculpted upper sleeve (stops cleanly mid-bicep)
    const upperArmGeo = makeLatheSegment(
      [
        [0.052, -0.14],
        [0.053, -0.09],
        [0.053, -0.03],
        [0.048, 0.01],
      ],
      16,
      0.95,
      1.03,
    );
    const upperArm = new THREE.Mesh(upperArmGeo, sleeveMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Subtle fabric-matched short-sleeve hem cuff
    const sleeveCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.051, 0.02, 16),
      topMat,
    );
    sleeveCuff.scale.set(0.95, 1, 1.03);
    sleeveCuff.position.y = -0.135;
    shoulder.add(sleeveCuff);

    // Smooth continuous bicep/tricep skin below short sleeve
    const lowerBicepSkin = new THREE.Mesh(
      makeLatheSegment(
        [
          [0.038, -0.265],
          [0.043, -0.19],
          [0.046, -0.1],
          [0.045, -0.02],
        ],
        16,
        0.94,
        1.02,
      ),
      skinMat,
    );
    lowerBicepSkin.castShadow = true;
    shoulder.add(lowerBicepSkin);

    // Elbow pivot
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.265, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.039, 10, 8),
      skinMat,
    );
    elbow.add(elbowCap);

    // Anatomical tapered forearm (full upper brachioradialis -> slender wrist)
    const forearmGeo = makeLatheSegment(
      [
        [0.026, -0.24],
        [0.029, -0.18],
        [0.038, -0.1],
        [0.042, -0.03],
        [0.038, 0.01],
      ],
      14,
      0.94,
      1.04,
    );
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Sleek fitness smartwatch on left wrist / subtle sweatband option
    const wristAccessory = new THREE.Group();
    wristAccessory.position.y = -0.21;
    const strap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.018, 14),
      side === -1 ? darkSoleMat : accentMat,
    );
    wristAccessory.add(strap);
    if (side === -1) {
      const watchFace = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.026, 0.012),
        metalTrimMat,
      );
      watchFace.position.set(0, 0, 0.028);
      wristAccessory.add(watchFace);
    }
    elbow.add(wristAccessory);

    // Articulated wrist & detailed palm/thumb/fingers
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.24, 0);
    elbow.add(wrist);

    const handBuilt = buildHand(side, skinMat);
    wrist.add(handBuilt.group);

    // Dumbbell held firmly across palm
    const dumbbell = buildDumbbell(accentMat);
    dumbbell.position.set(0, -0.056, 0.022);
    dumbbell.visible = false;
    wrist.add(dumbbell);

    return {
      shoulder,
      elbow,
      wrist,
      deltoid,
      upperArm,
      sleeveCuff,
      lowerBicepSkin,
      fingersPivot: handBuilt.fingersPivot,
      dumbbell,
    };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================================
  // 5. SCULPTED REALISTIC HUMAN HEAD (jawline, chin, cheekbones, almond eyes,
  //    lids, brows, nose bridge & nostrils, sculpted lips, ears, hair)
  // =========================================================================
  const head = new THREE.Group();
  head.position.set(0, 0.605, 0.008);
  torsoPivot.add(head);

  // Smooth sculpted egg-shaped human cranium tapering gracefully to jaw & chin
  const headGeo = makeLatheSegment(
    [
      [0.014, -0.105], // soft chin base
      [0.05, -0.088], // smooth rounded chin & jawline
      [0.076, -0.05], // lower cheeks / jaw angle
      [0.09, -0.005], // cheekbones
      [0.093, 0.045], // temples / brow
      [0.089, 0.092], // upper forehead
      [0.066, 0.125], // crown curve
      [0.016, 0.136], // top vertex
    ],
    28,
    0.94,
    1.08,
  );
  const cranium = new THREE.Mesh(headGeo, skinMat);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  head.add(cranium);

  // Realistic ears tucked cleanly at sides
  for (const side of [-1, 1] as const) {
    const ear = buildEar(side, skinMat, innerEarMat);
    ear.position.set(side * 0.084, 0.008, -0.008);
    head.add(ear);
  }

  // Sculpted smooth nose (tapered capsule bridge + rounded tip + subtle nostril shadows)
  const noseBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0085, 0.032, 6, 10),
    skinMat,
  );
  noseBridge.scale.set(0.95, 1.0, 1.15);
  noseBridge.position.set(0, -0.002, 0.096);
  noseBridge.rotation.x = -0.24;
  head.add(noseBridge);

  const noseTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.0125, 12, 10),
    skinMat,
  );
  noseTip.scale.set(1.06, 0.78, 1.02);
  noseTip.position.set(0, -0.022, 0.104);
  head.add(noseTip);

  for (const sx of [-1, 1]) {
    const alar = new THREE.Mesh(
      new THREE.SphereGeometry(0.0085, 8, 8),
      skinMat,
    );
    alar.scale.set(1.0, 0.72, 0.85);
    alar.position.set(sx * 0.01, -0.026, 0.098);
    head.add(alar);

    const nostril = new THREE.Mesh(
      new THREE.SphereGeometry(0.0038, 6, 6),
      nostrilMat,
    );
    nostril.scale.set(1.1, 0.55, 0.85);
    nostril.position.set(sx * 0.0068, -0.03, 0.099);
    head.add(nostril);
  }

  // Realistic almond eyes with clear sclera/iris/catchlight & clean upper lash line
  const eyeLeftGroup = new THREE.Group();
  const eyeRightGroup = new THREE.Group();
  eyeLeftGroup.position.set(-0.032, 0.014, 0.09);
  eyeRightGroup.position.set(0.032, 0.014, 0.09);
  eyeLeftGroup.rotation.y = -0.2;
  eyeRightGroup.rotation.y = 0.2;
  head.add(eyeLeftGroup, eyeRightGroup);

  for (const [idx, eg] of [eyeLeftGroup, eyeRightGroup].entries()) {
    const side = idx === 0 ? -1 : 1;

    // Eyeball sphere mapped with radial iris/pupil/catchlight texture
    const eyeSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.0195, 18, 14),
      eyeIrisMat,
    );
    eyeSphere.scale.set(1.14, 0.56, 0.52);
    eyeSphere.rotation.y = -Math.PI / 2;
    eg.add(eyeSphere);

    // Crisp upper curved lash line framing top edge of relaxed almond eye
    const upperLash = new THREE.Mesh(
      new THREE.TorusGeometry(0.0195, 0.0022, 6, 14, Math.PI * 0.86),
      lashMat,
    );
    upperLash.scale.set(1.14, 0.52, 0.68);
    upperLash.position.set(0, 0.001, 0.009);
    upperLash.rotation.z = Math.PI * 0.07;
    eg.add(upperLash);

    // Very subtle outer lash flick
    const browTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, 0.002, 0.002),
      lashMat,
    );
    browTail.position.set(side * 0.019, 0.0035, 0.007);
    browTail.rotation.z = side * 0.22;
    eg.add(browTail);
  }

  // Natural gently arched eyebrows cleanly positioned above eyes
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.0044, 6, 14, Math.PI * 0.56),
      browMat,
    );
    brow.scale.set(0.92, 0.42, 0.85);
    brow.position.set(side * 0.032, 0.031, 0.094);
    brow.rotation.set(0.16, side * -0.2, Math.PI * 0.22 + side * -0.05);
    head.add(brow);
  }

  // Very subtle natural warm cheek undertone
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(
      new THREE.CircleGeometry(0.02, 12),
      blushMat,
    );
    cheek.position.set(side * 0.052, -0.02, 0.076);
    cheek.rotation.y = side * 0.58;
    head.add(cheek);
  }

  // Natural relaxed realistic lips blended subtly into lower face
  const upperLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0042, 0.028, 4, 8),
    lipMat,
  );
  upperLip.rotation.z = Math.PI / 2;
  upperLip.scale.set(0.95, 1.0, 0.52);
  upperLip.position.set(0, -0.049, 0.086);
  head.add(upperLip);

  const lowerLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0052, 0.022, 4, 8),
    lipMat,
  );
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.scale.set(0.96, 1.0, 0.58);
  lowerLip.position.set(0, -0.056, 0.085);
  head.add(lowerLip);

  const mouthLine = new THREE.Mesh(
    new THREE.TorusGeometry(0.025, 0.0012, 6, 12, Math.PI * 0.62),
    lipLineMat,
  );
  mouthLine.scale.set(1.0, 0.18, 0.45);
  mouthLine.rotation.z = Math.PI * 1.19;
  mouthLine.position.set(0, -0.049, 0.088);
  head.add(mouthLine);

  // Athletic headband (toggled by profile.hasHeadband)
  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.094, 0.011, 8, 28),
    accentMat,
  );
  headband.scale.set(0.96, 1.12, 1);
  headband.rotation.x = Math.PI / 2 - 0.16;
  headband.position.set(0, 0.068, 0.003);
  head.add(headband);

  // =========================================================================
  // 6. FOUR REALISTIC LAYERED HAIRSTYLES
  // =========================================================================
  const hairGroups: Record<HairStyle, THREE.Group> = {
    short_layered: new THREE.Group(),
    ponytail: new THREE.Group(),
    bob: new THREE.Group(),
    buzz_part: new THREE.Group(),
  };
  const ponytailPivot = new THREE.Group();

  // Shared hair base cap tilted BACK (negative X rotation lifts front +Z rim above brows while covering back nape!)
  const buildHairBaseCap = (depthAngle = Math.PI * 0.54, rScale = 1.03) => {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.098 * rScale, 26, 20, 0, Math.PI * 2, 0, depthAngle),
      hairMat,
    );
    cap.scale.set(0.97, 1.07, 1.12);
    cap.rotation.x = -0.34;
    cap.position.set(0, 0.04, -0.008);
    cap.castShadow = true;
    return cap;
  };

  // 1) short_layered (natural Korean dandy textured crop — clearly shows brows & eyes)
  {
    const g = hairGroups.short_layered;
    g.add(buildHairBaseCap(Math.PI * 0.54, 1.03));

    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 20, 16),
      hairMat,
    );
    crown.scale.set(0.97, 0.62, 1.1);
    crown.position.set(0, 0.1, -0.002);
    crown.castShadow = true;
    g.add(crown);

    // Tapered soft side-parted bangs sitting naturally on upper forehead ABOVE eyebrows (y ~ 0.072–0.09)
    const bangs: Array<[number, number, number, number, number, number]> = [
      [-0.052, 0.078, 0.082, 0.42, -0.28, 0.3],
      [-0.02, 0.084, 0.092, 0.42, -0.1, 0.14],
      [0.014, 0.085, 0.093, 0.42, 0.08, -0.08],
      [0.046, 0.08, 0.086, 0.42, 0.24, -0.22],
    ];
    for (const [bx, by, bz, rx, ry, rz] of bangs) {
      const lock = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.019, 0.042, 6, 10),
        hairMat,
      );
      lock.scale.set(1.08, 1.0, 0.5);
      lock.position.set(bx, by, bz);
      lock.rotation.set(rx, ry, rz);
      g.add(lock);
    }

    // Tapered sideburns / temple sweeps
    for (const side of [-1, 1]) {
      const temple = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.021, 0.072, 6, 10),
        hairMat,
      );
      temple.scale.set(0.58, 1.0, 1.1);
      temple.position.set(side * 0.084, 0.036, 0.016);
      temple.rotation.set(0.08, side * 0.14, side * 0.04);
      g.add(temple);
    }

    const nape = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 18, 14),
      hairMat,
    );
    nape.scale.set(0.96, 0.92, 0.76);
    nape.position.set(0, 0.008, -0.058);
    g.add(nape);
  }

  // 2) ponytail (sleek pulled-back hair + clean hairline + draped tail, zero horns)
  {
    const g = hairGroups.ponytail;
    g.add(buildHairBaseCap(Math.PI * 0.54, 1.03));

    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.092, 18, 14),
      hairMat,
    );
    crown.scale.set(0.96, 0.58, 1.08);
    crown.position.set(0, 0.102, -0.006);
    g.add(crown);

    // Smooth temple sweeps tucked neatly flat against sides of forehead/head
    for (const side of [-1, 1]) {
      const sweep = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.016, 0.068, 6, 10),
        hairMat,
      );
      sweep.scale.set(0.52, 1, 0.72);
      sweep.position.set(side * 0.078, 0.048, 0.026);
      sweep.rotation.set(0.32, side * 0.18, side * 0.08);
      g.add(sweep);
    }

    ponytailPivot.position.set(0, 0.078, -0.104);
    g.add(ponytailPivot);

    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.009, 8, 18),
      accentMat,
    );
    tie.rotation.x = 0.35;
    ponytailPivot.add(tie);

    const tailUpper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.032, 0.095, 6, 12),
      hairMat,
    );
    tailUpper.scale.set(0.92, 1.0, 0.72);
    tailUpper.position.set(0, -0.05, -0.055);
    tailUpper.rotation.x = 0.68;
    tailUpper.castShadow = true;
    ponytailPivot.add(tailUpper);

    const tailLower = new THREE.Mesh(
      new THREE.ConeGeometry(0.038, 0.21, 12),
      hairMat,
    );
    tailLower.position.set(0, -0.165, -0.09);
    tailLower.rotation.x = Math.PI - 0.14;
    tailLower.castShadow = true;
    ponytailPivot.add(tailLower);
  }

  // 3) bob (natural Korean layered chin-length bob framing face cleanly)
  {
    const g = hairGroups.bob;
    g.add(buildHairBaseCap(Math.PI * 0.54, 1.05));

    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.096, 18, 14),
      hairMat,
    );
    crown.scale.set(0.98, 0.64, 1.1);
    crown.position.set(0, 0.106, -0.002);
    g.add(crown);

    for (const side of [-1, 1]) {
      const curtain = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.034, 0.16, 6, 12),
        hairMat,
      );
      curtain.scale.set(0.68, 1.0, 1.12);
      curtain.position.set(side * 0.09, -0.008, 0.008);
      curtain.rotation.z = side * 0.08;
      curtain.castShadow = true;
      g.add(curtain);

      const frontWisp = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.016, 0.048, 4, 8),
        hairMat,
      );
      frontWisp.scale.set(0.88, 1, 0.45);
      frontWisp.position.set(side * 0.052, 0.076, 0.082);
      frontWisp.rotation.set(0.38, side * 0.2, side * -0.32);
      g.add(frontWisp);
    }

    const backBob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.104, 0.18, 20),
      hairMat,
    );
    backBob.scale.set(0.98, 1, 0.85);
    backBob.position.set(0, -0.018, -0.036);
    backBob.castShadow = true;
    g.add(backBob);
  }

  // 4) buzz_part (clean athletic fade / textured short crop)
  {
    const g = hairGroups.buzz_part;
    g.add(buildHairBaseCap(Math.PI * 0.5, 1.02));

    const crest = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 16, 12),
      hairMat,
    );
    crest.scale.set(0.92, 0.4, 1.24);
    crest.position.set(0.006, 0.122, 0.018);
    crest.rotation.set(-0.22, 0.08, -0.1);
    crest.castShadow = true;
    g.add(crest);
  }

  for (const hg of Object.values(hairGroups)) {
    head.add(hg);
  }

  const applyAppearance = (profile: CharacterProfile) => {
    skinMat.color.set(profile.skinTone);
    innerEarMat.color.set(profile.skinTone).multiplyScalar(0.88);
    hairMat.color.set(profile.hairColor);
    browMat.color.set(profile.hairColor).multiplyScalar(0.85);
    topMat.color.set(profile.topColor);
    bottomMat.color.set(profile.bottomColor);
    accentMat.color.set(profile.accentColor);

    const isGymTank = profile.outfitStyle === 'pro_gym';
    const isCasual = profile.outfitStyle === 'home_casual';

    // Outfit style visual tailoring
    sleeveMat.color.set(isGymTank ? profile.skinTone : profile.topColor);
    sleeveMat.roughness = isGymTank ? 0.62 : 0.82;
    sleeveMat.bumpMap = isGymTank ? skinRoughTex : fabricTex;
    sleeveMat.needsUpdate = true;

    leftArm.sleeveCuff.visible = !isGymTank;
    rightArm.sleeveCuff.visible = !isGymTank;
    leftArm.deltoid.material = isGymTank ? skinMat : sleeveMat;
    rightArm.deltoid.material = isGymTank ? skinMat : sleeveMat;

    // Legs: shorts & exposed calves ONLY for pro_gym, full jogger pants for athletic & home_casual
    leftLeg.calfMesh.visible = isGymTank;
    rightLeg.calfMesh.visible = isGymTank;
    leftLeg.pantLowerMesh.visible = !isGymTank;
    rightLeg.pantLowerMesh.visible = !isGymTank;
    leftLeg.pantCuff.visible = !isGymTank;
    rightLeg.pantCuff.visible = !isGymTank;
    leftLeg.kneeCap.material = isGymTank ? skinMat : bottomMat;
    rightLeg.kneeCap.material = isGymTank ? skinMat : bottomMat;
    leftLeg.shortsHem.visible = isGymTank;
    rightLeg.shortsHem.visible = isGymTank;

    hoodiePocket.visible = isCasual;
    chestStripe.visible = !isCasual;
    headband.visible = profile.hasHeadband;

    // Hair style selection
    (Object.keys(hairGroups) as HairStyle[]).forEach((style) => {
      hairGroups[style].visible = style === profile.hairStyle;
    });

    // Subtle realistic body build proportions
    const wScale =
      profile.bodyBuild === 'slim'
        ? 0.91
        : profile.bodyBuild === 'broad'
          ? 1.12
          : 1.0;
    const depthScale = 0.95 + (wScale - 1) * 0.45;
    chestMesh.scale.set(wScale, 1, depthScale);
    shirtHem.scale.set(1.1 * wScale, 1, 0.76 * depthScale);
    chestStripe.position.z = 0.122 * depthScale;
    pelvisMesh.scale.set(wScale, 1, depthScale);
    waistband.scale.set(1.06 * wScale, 1, 0.76 * depthScale);
    leftArm.shoulder.position.x = -0.174 * wScale;
    rightArm.shoulder.position.x = 0.174 * wScale;
    leftLeg.thighMesh.scale.set(wScale * 0.98, 1, wScale * 0.98);
    rightLeg.thighMesh.scale.set(wScale * 0.98, 1, wScale * 0.98);
  };

  const setPose = (
    pose: CharacterPoseKind,
    elapsedSec: number,
    walkPhase: number,
    dt: number,
    sitOffsetY = 0.42,
  ) => {
    const k = Math.min(1, dt * 11);
    const lerp = THREE.MathUtils.lerp;

    const showDumbbells = pose === 'dumbbell';
    leftArm.dumbbell.visible = showDumbbells;
    rightArm.dumbbell.visible = showDumbbells;

    let hipsY = 0.9;
    let hipsRotX = 0;
    let hipsRotZ = 0;
    let torsoRotX = 0;
    let torsoRotY = 0;
    let headRotX = 0;
    let headRotY = 0;

    let lHipX = 0;
    let rHipX = 0;
    let lHipZ = -0.025;
    let rHipZ = 0.025;
    let lKneeX = 0.03;
    let rKneeX = 0.03;
    let lAnkleX = -0.03;
    let rAnkleX = -0.03;

    let lShX = 0.02;
    let rShX = 0.02;
    let lShZ = -0.12;
    let rShZ = 0.12;
    let lElbX = -0.18;
    let rElbX = -0.18;
    let lWristX = 0;
    let rWristX = 0;
    let fingerCurl = 0.25;

    let showShadow = true;

    // Natural human blinking cadence
    const blinkCycle = elapsedSec % 4.4;
    const eyeScaleY = blinkCycle > 4.26 ? 0.1 : 1.0;
    eyeLeftGroup.scale.y = eyeScaleY;
    eyeRightGroup.scale.y = eyeScaleY;

    if (pose === 'walk') {
      const s = Math.sin(walkPhase);
      const absS = Math.abs(s);
      hipsY = 0.89 + absS * 0.035;
      hipsRotZ = s * 0.04;
      torsoRotX = 0.06;
      torsoRotY = -s * 0.12;

      lHipX = -s * 0.48;
      rHipX = s * 0.48;
      lKneeX = Math.max(0.05, s * 0.65);
      rKneeX = Math.max(0.05, -s * 0.65);
      lAnkleX = -lHipX - lKneeX * 0.45;
      rAnkleX = -rHipX - rKneeX * 0.45;

      lShX = s * 0.42;
      rShX = -s * 0.42;
      lElbX = -0.26 - Math.max(0, -s) * 0.34;
      rElbX = -0.26 - Math.max(0, s) * 0.34;
    } else if (pose === 'sit' || pose === 'watch_tv') {
      hipsY = Math.max(0.38, sitOffsetY + 0.06);
      torsoRotX = -0.06;
      lHipX = -1.46;
      rHipX = -1.46;
      lKneeX = 1.48;
      rKneeX = 1.48;
      lAnkleX = -0.02;
      rAnkleX = -0.02;
      lShX = -0.35;
      rShX = -0.35;
      lElbX = -0.85;
      rElbX = -0.85;
      headRotX = Math.sin(elapsedSec * 1.4) * 0.035;
      headRotY = Math.cos(elapsedSec * 0.9) * 0.04;
      showShadow = false;
    } else if (pose === 'fix' || pose === 'repair') {
      const p = Math.sin(elapsedSec * 15);
      hipsY = 0.82 + Math.abs(p) * 0.02;
      torsoRotX = 0.28;
      headRotX = -0.18;
      lHipX = -0.32;
      rHipX = -0.14;
      lKneeX = 0.46;
      rKneeX = 0.22;
      lAnkleX = -0.14;
      rAnkleX = -0.08;
      lShX = -0.95 + p * 0.3;
      rShX = -1.1 - p * 0.42;
      lElbX = -0.82;
      rElbX = -0.72 + p * 0.28;
      fingerCurl = 1.25;
    } else if (pose === 'squat') {
      // Biomechanically accurate athletic deep squat (flat feet on mat!)
      const depth = (Math.sin(elapsedSec * 3.8 - Math.PI / 2) + 1) * 0.5;
      hipsY = 0.89 - depth * 0.36;
      torsoRotX = depth * 0.46;
      headRotX = -depth * 0.38;
      lHipX = -depth * 1.22;
      rHipX = -depth * 1.22;
      lHipZ = -0.08 - depth * 0.08;
      rHipZ = 0.08 + depth * 0.08;
      lKneeX = depth * 1.78;
      rKneeX = depth * 1.78;
      // Keep sneakers grounded flat on floor
      lAnkleX = -depth * 0.56;
      rAnkleX = -depth * 0.56;
      lShX = -0.22 - depth * 1.18;
      rShX = -0.22 - depth * 1.18;
      lShZ = -0.08;
      rShZ = 0.08;
      lElbX = -0.32 + depth * 0.2;
      rElbX = -0.32 + depth * 0.2;
    } else if (pose === 'pushup') {
      // Crisp straight-body plank facing down with palms flat on top of yoga mat (y ~ 0.04)
      const push = (Math.sin(elapsedSec * 4.4) + 1) * 0.5;
      hipsY = 0.31 + push * 0.13;
      hipsRotX = 1.48;
      torsoRotX = 0.02;
      headRotX = -0.78;
      lHipX = 0.04;
      rHipX = 0.04;
      lKneeX = 0.06;
      rKneeX = 0.06;
      lAnkleX = 0.44;
      rAnkleX = 0.44;
      lShX = -1.46 + (1 - push) * 0.22;
      rShX = -1.46 + (1 - push) * 0.22;
      lShZ = -0.18 - (1 - push) * 0.14;
      rShZ = 0.18 + (1 - push) * 0.14;
      lElbX = -0.1 - (1 - push) * 1.15;
      rElbX = -0.1 - (1 - push) * 1.15;
      lWristX = -1.42;
      rWristX = -1.42;
      fingerCurl = 0.0;
    } else if (pose === 'dumbbell') {
      // Athletic stance + alternating crisp bicep curls gripping hex dumbbells
      const cL = (Math.sin(elapsedSec * 4.8) + 1) * 0.5;
      const cR = (Math.sin(elapsedSec * 4.8 + Math.PI) + 1) * 0.5;
      hipsY = 0.88 + Math.sin(elapsedSec * 4.8) * 0.008;
      lHipX = -0.06;
      rHipX = -0.06;
      lHipZ = -0.06;
      rHipZ = 0.06;
      lKneeX = 0.12;
      rKneeX = 0.12;
      lAnkleX = -0.06;
      rAnkleX = -0.06;
      lShX = -0.1;
      rShX = -0.1;
      lShZ = -0.14;
      rShZ = 0.14;
      lElbX = -0.22 - cL * 1.85;
      rElbX = -0.22 - cR * 1.85;
      torsoRotY = (cR - cL) * 0.06;
      fingerCurl = 1.45;
    } else if (pose === 'jumping_jack') {
      // Energetic cardio jumping jack with natural knee bounce
      const beat = (Math.sin(elapsedSec * 7.8) + 1) * 0.5;
      hipsY = 0.9 + beat * 0.16;
      lHipZ = -0.03 - beat * 0.34;
      rHipZ = 0.03 + beat * 0.34;
      lKneeX = beat * 0.14;
      rKneeX = beat * 0.14;
      lAnkleX = beat * 0.18;
      rAnkleX = beat * 0.18;
      lShZ = -0.12 - beat * 2.52;
      rShZ = 0.12 + beat * 2.52;
      lElbX = -0.16;
      rElbX = -0.16;
    } else {
      // Natural human contrapposto idle breathing
      const sway = Math.sin(elapsedSec * 1.1);
      const breath = Math.sin(elapsedSec * 2.1);
      hipsY = 0.9 + breath * 0.006;
      hipsRotZ = sway * 0.022;
      torsoRotX = breath * 0.018;
      torsoRotY = sway * 0.025;
      headRotX = breath * 0.022;
      headRotY = Math.sin(elapsedSec * 0.65) * 0.06;
      lShZ = -0.12 - breath * 0.01;
      rShZ = 0.12 + breath * 0.01;
      lElbX = -0.16;
      rElbX = -0.16;
    }

    hips.position.y = lerp(hips.position.y, hipsY, k);
    hips.rotation.x = lerp(hips.rotation.x, hipsRotX, k);
    hips.rotation.z = lerp(hips.rotation.z, hipsRotZ, k);
    torsoPivot.rotation.x = lerp(torsoPivot.rotation.x, torsoRotX, k);
    torsoPivot.rotation.y = lerp(torsoPivot.rotation.y, torsoRotY, k);
    head.rotation.x = lerp(head.rotation.x, headRotX, k);
    head.rotation.y = lerp(head.rotation.y, headRotY, k);

    leftLeg.hipPivot.rotation.x = lerp(leftLeg.hipPivot.rotation.x, lHipX, k);
    rightLeg.hipPivot.rotation.x = lerp(rightLeg.hipPivot.rotation.x, rHipX, k);
    leftLeg.hipPivot.rotation.z = lerp(leftLeg.hipPivot.rotation.z, lHipZ, k);
    rightLeg.hipPivot.rotation.z = lerp(rightLeg.hipPivot.rotation.z, rHipZ, k);
    leftLeg.kneePivot.rotation.x = lerp(leftLeg.kneePivot.rotation.x, lKneeX, k);
    rightLeg.kneePivot.rotation.x = lerp(rightLeg.kneePivot.rotation.x, rKneeX, k);
    leftLeg.anklePivot.rotation.x = lerp(leftLeg.anklePivot.rotation.x, lAnkleX, k);
    rightLeg.anklePivot.rotation.x = lerp(rightLeg.anklePivot.rotation.x, rAnkleX, k);

    leftArm.shoulder.rotation.x = lerp(leftArm.shoulder.rotation.x, lShX, k);
    rightArm.shoulder.rotation.x = lerp(rightArm.shoulder.rotation.x, rShX, k);
    leftArm.shoulder.rotation.z = lerp(leftArm.shoulder.rotation.z, lShZ, k);
    rightArm.shoulder.rotation.z = lerp(rightArm.shoulder.rotation.z, rShZ, k);
    leftArm.elbow.rotation.x = lerp(leftArm.elbow.rotation.x, lElbX, k);
    rightArm.elbow.rotation.x = lerp(rightArm.elbow.rotation.x, rElbX, k);
    leftArm.wrist.rotation.x = lerp(leftArm.wrist.rotation.x, lWristX, k);
    rightArm.wrist.rotation.x = lerp(rightArm.wrist.rotation.x, rWristX, k);
    leftArm.fingersPivot.rotation.x = lerp(
      leftArm.fingersPivot.rotation.x,
      fingerCurl,
      k,
    );
    rightArm.fingersPivot.rotation.x = lerp(
      rightArm.fingersPivot.rotation.x,
      fingerCurl,
      k,
    );

    ponytailPivot.rotation.x =
      pose === 'jumping_jack' || pose === 'walk'
        ? Math.sin(elapsedSec * 9) * 0.28
        : Math.sin(elapsedSec * 2.2) * 0.05;

    shadowDisc.visible = showShadow;
  };

  applyAppearance(initialProfile);

  const dispose = () => {
    skinRoughTex.dispose();
    irisTex.dispose();
    hairStrandTex.dispose();
    fabricTex.dispose();
    skinMat.dispose();
    innerEarMat.dispose();
    nostrilMat.dispose();
    hairMat.dispose();
    topMat.dispose();
    sleeveMat.dispose();
    bottomMat.dispose();
    accentMat.dispose();
    shoeUpperMat.dispose();
    soleMat.dispose();
    darkSoleMat.dispose();
    eyeIrisMat.dispose();
    lashMat.dispose();
    lipMat.dispose();
    lipLineMat.dispose();
    blushMat.dispose();
    browMat.dispose();
    metalTrimMat.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
  };

  return {
    root,
    bodyGroup,
    hips,
    torsoPivot,
    head,
    ponytailPivot,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hipPivot,
    leftKnee: leftLeg.kneePivot,
    rightHip: rightLeg.hipPivot,
    rightKnee: rightLeg.kneePivot,
    leftDumbbell: leftArm.dumbbell,
    rightDumbbell: rightArm.dumbbell,
    shadowDisc,
    applyAppearance,
    setPose,
    dispose,
  };
}
