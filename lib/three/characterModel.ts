import * as THREE from 'three';
import { DEFAULT_CHARACTER_PROFILE } from '../game/catalog';
import { CharacterProfile, HairStyle, WorkoutKind } from '../game/types';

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

function buildDumbbell(accentMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.3,
    metalness: 0.85,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.55,
    metalness: 0.45,
  });

  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.24, 10),
    metalMat,
  );
  bar.rotation.z = Math.PI / 2;
  g.add(bar);

  for (const dir of [-1, 1]) {
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.042, 6),
      plateMat,
    );
    plate.rotation.z = Math.PI / 2;
    plate.position.x = dir * 0.095;
    plate.castShadow = true;
    g.add(plate);

    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.008, 6, 6),
      accentMat,
    );
    trim.rotation.y = Math.PI / 2;
    trim.position.x = dir * 0.116;
    g.add(trim);
  }

  return g;
}

function buildSneaker(
  upperMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  soleMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();

  const sole = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.036, 0.215),
    soleMat,
  );
  sole.position.set(0, -0.022, 0.035);
  sole.castShadow = true;
  g.add(sole);

  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(0.105, 0.052, 0.18),
    upperMat,
  );
  upper.position.set(0, 0.018, 0.02);
  upper.castShadow = true;
  g.add(upper);

  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.053, 12, 8),
    soleMat,
  );
  toeCap.scale.set(0.98, 0.56, 0.9);
  toeCap.position.set(0, 0.008, 0.102);
  g.add(toeCap);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.112, 0.016, 0.09),
    accentMat,
  );
  stripe.position.set(0, 0.018, 0.022);
  g.add(stripe);

  const heelTab = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.048, 0.028),
    accentMat,
  );
  heelTab.position.set(0, 0.034, -0.068);
  g.add(heelTab);

  return g;
}

export function createCharacterModel(
  shadowTex: THREE.CanvasTexture,
  initialProfile: CharacterProfile = DEFAULT_CHARACTER_PROFILE,
): CharacterRig {
  const root = new THREE.Group();
  root.name = 'PlayerCharacter';

  // Soft radial contact shadow flush on floor (y = 0.015)
  const shadowGeo = new THREE.CircleGeometry(0.42, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.016;
  root.add(shadowDisc);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Materials (mutated dynamically in applyAppearance without rebuilding meshes)
  const skinMat = new THREE.MeshStandardMaterial({
    color: initialProfile.skinTone,
    roughness: 0.68,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: initialProfile.hairColor,
    roughness: 0.72,
    metalness: 0.06,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: initialProfile.topColor,
    roughness: 0.76,
    metalness: 0.04,
  });
  const bottomMat = new THREE.MeshStandardMaterial({
    color: initialProfile.bottomColor,
    roughness: 0.82,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: initialProfile.accentColor,
    roughness: 0.42,
    metalness: 0.14,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: initialProfile.topColor,
    roughness: 0.76,
    metalness: 0.04,
  });
  const shoeUpperMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.46,
    metalness: 0.06,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.65,
    metalness: 0.04,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.18,
    metalness: 0.0,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#171717',
    roughness: 0.15,
    metalness: 0.08,
  });
  const blushMat = new THREE.MeshStandardMaterial({
    color: '#f4a29e',
    roughness: 0.85,
    transparent: true,
    opacity: 0.48,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: '#9f4e4b',
    roughness: 0.6,
  });

  // Hips / pelvis root (standing y = 0.72 -> sneaker soles sit flush at y = 0.00)
  const hips = new THREE.Group();
  hips.position.set(0, 0.72, 0);
  bodyGroup.add(hips);

  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.145, 0.14, 16),
    bottomMat,
  );
  pelvisMesh.scale.set(1.06, 1, 0.82);
  pelvisMesh.position.y = 0.0;
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  hips.add(pelvisMesh);

  const waistband = new THREE.Mesh(
    new THREE.TorusGeometry(0.156, 0.018, 8, 22),
    accentMat,
  );
  waistband.scale.set(1.04, 0.82, 1);
  waistband.rotation.x = Math.PI / 2;
  waistband.position.y = 0.068;
  hips.add(waistband);

  // Legs (articulated hip -> thigh -> knee -> calf -> sneaker)
  const buildLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.095, -0.04, 0);
    hips.add(hipPivot);

    const thighMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, 0.19, 6, 12),
      bottomMat,
    );
    thighMesh.position.y = -0.15;
    thighMesh.castShadow = true;
    hipPivot.add(thighMesh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.3, 0);
    hipPivot.add(kneePivot);

    const kneeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 10, 10),
      bottomMat,
    );
    kneePivot.add(kneeCap);

    const calfMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.054, 0.19, 6, 12),
      skinMat,
    );
    calfMesh.position.y = -0.15;
    calfMesh.castShadow = true;
    kneePivot.add(calfMesh);

    const sockMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.046, 0.08, 12),
      shoeUpperMat,
    );
    sockMesh.position.y = -0.27;
    kneePivot.add(sockMesh);

    const sneaker = buildSneaker(shoeUpperMat, accentMat, soleMat);
    sneaker.position.set(0, -0.34, 0);
    kneePivot.add(sneaker);

    return { hipPivot, kneePivot, thighMesh, calfMesh };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);

  // Torso pivot above waist
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.05, 0);
  hips.add(torsoPivot);

  const chestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.145, 0.41, 18),
    topMat,
  );
  chestMesh.scale.set(1.06, 1, 0.78);
  chestMesh.position.y = 0.21;
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoPivot.add(chestMesh);

  // Chest athletic band wrapping seamlessly around torso contour
  const chestStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.177, 0.17, 0.046, 20),
    accentMat,
  );
  chestStripe.scale.set(1.075, 1, 0.795);
  chestStripe.position.set(0, 0.285, 0);
  torsoPivot.add(chestStripe);

  // Hoodie front pocket (shown for home_casual outfit)
  const hoodiePocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.1, 0.05),
    topMat,
  );
  hoodiePocket.position.set(0, 0.12, 0.125);
  torsoPivot.add(hoodiePocket);

  // Collar ring
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.022, 8, 18),
    shoeUpperMat,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.42, 0);
  torsoPivot.add(collar);

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.064, 0.13, 12),
    skinMat,
  );
  neck.position.set(0, 0.46, 0);
  neck.castShadow = true;
  torsoPivot.add(neck);

  // Arms (articulated shoulder -> upper arm -> elbow -> forearm -> wrist band -> hand -> dumbbell)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.225, 0.37, 0);
    torsoPivot.add(shoulder);

    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 12, 10),
      topMat,
    );
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.05, 0.14, 6, 10),
      sleeveMat,
    );
    upperArm.position.y = -0.11;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.22, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 10, 8),
      skinMat,
    );
    elbow.add(elbowCap);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.13, 6, 10),
      skinMat,
    );
    forearm.position.y = -0.1;
    forearm.castShadow = true;
    elbow.add(forearm);

    const wristBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.036, 12),
      accentMat,
    );
    wristBand.position.y = -0.185;
    elbow.add(wristBand);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 10, 10),
      skinMat,
    );
    hand.scale.set(0.9, 1.05, 0.9);
    hand.position.y = -0.225;
    hand.castShadow = true;
    elbow.add(hand);

    const dumbbell = buildDumbbell(accentMat);
    dumbbell.position.set(0, -0.225, 0.03);
    dumbbell.visible = false;
    elbow.add(dumbbell);

    return { shoulder, elbow, upperArm, dumbbell };
  };

  const leftArmBuilt = buildArm(-1);
  const rightArmBuilt = buildArm(1);

  // Head group (expressive sculpted face + ears + 4 selectable hairstyles + athletic headband)
  const head = new THREE.Group();
  head.position.set(0, 0.615, 0);
  torsoPivot.add(head);

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 22, 18),
    skinMat,
  );
  cranium.scale.set(0.98, 1.05, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 10, 8),
      skinMat,
    );
    ear.scale.set(0.55, 1.05, 0.8);
    ear.position.set(side * 0.16, -0.01, -0.01);
    head.add(ear);
  }

  // Subtle nose
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 8, 8),
    skinMat,
  );
  nose.scale.set(0.85, 0.8, 1.25);
  nose.position.set(0, -0.018, 0.155);
  head.add(nose);

  // Expressive eyes (white sclera + dark iris + bright highlight dot)
  const eyeLeftGroup = new THREE.Group();
  const eyeRightGroup = new THREE.Group();
  eyeLeftGroup.position.set(-0.058, 0.012, 0.144);
  eyeRightGroup.position.set(0.058, 0.012, 0.144);
  head.add(eyeLeftGroup, eyeRightGroup);

  for (const eg of [eyeLeftGroup, eyeRightGroup]) {
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 10),
      eyeWhiteMat,
    );
    sclera.scale.set(1.0, 1.08, 0.45);
    eg.add(sclera);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 10, 10),
      pupilMat,
    );
    pupil.scale.set(1, 1.05, 0.5);
    pupil.position.set(0, -0.002, 0.012);
    eg.add(pupil);

    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.006, 6, 6),
      eyeWhiteMat,
    );
    glint.position.set(0.006, 0.007, 0.019);
    eg.add(glint);
  }

  // Eyebrows
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.011, 0.012),
      hairMat,
    );
    brow.position.set(side * 0.058, 0.054, 0.148);
    brow.rotation.z = side * -0.1;
    head.add(brow);
  }

  // Soft blush cheeks
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(
      new THREE.CircleGeometry(0.026, 12),
      blushMat,
    );
    cheek.position.set(side * 0.095, -0.028, 0.132);
    cheek.rotation.y = side * 0.52;
    head.add(cheek);
  }

  // Friendly smile arc
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.006, 6, 14, Math.PI),
    mouthMat,
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.055, 0.145);
  head.add(smile);

  // Athletic headband (toggled by profile.hasHeadband)
  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.164, 0.018, 8, 28),
    accentMat,
  );
  headband.rotation.x = Math.PI / 2 - 0.12;
  headband.position.set(0, 0.078, 0.005);
  head.add(headband);

  // Hair styles (4 distinct composite silhouettes)
  const hairGroups: Record<HairStyle, THREE.Group> = {
    short_layered: new THREE.Group(),
    ponytail: new THREE.Group(),
    bob: new THREE.Group(),
    buzz_part: new THREE.Group(),
  };
  const ponytailPivot = new THREE.Group();

  // 1) short_layered
  {
    const g = hairGroups.short_layered;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.176, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.57),
      hairMat,
    );
    cap.rotation.x = -0.18;
    cap.position.y = 0.02;
    cap.castShadow = true;
    g.add(cap);

    // Smooth curved fringe hugging the forehead cleanly
    const fringeBand = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.172,
        24,
        14,
        -Math.PI * 0.44,
        Math.PI * 0.88,
        Math.PI * 0.22,
        Math.PI * 0.22,
      ),
      hairMat,
    );
    fringeBand.rotation.y = Math.PI / 2;
    fringeBand.rotation.x = 0.05;
    fringeBand.position.set(0, 0.015, 0.008);
    g.add(fringeBand);

    // Rounded temple locks hugging the sides smoothly
    for (const side of [-1, 1]) {
      const temple = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 14, 12),
        hairMat,
      );
      temple.scale.set(0.55, 1.35, 1.05);
      temple.position.set(side * 0.148, 0.032, 0.052);
      temple.rotation.set(0.08, side * 0.22, side * 0.08);
      g.add(temple);
    }

    const back = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 16, 12),
      hairMat,
    );
    back.scale.set(1.06, 0.85, 0.72);
    back.position.set(0, -0.01, -0.085);
    g.add(back);
  }

  // 2) ponytail
  {
    const g = hairGroups.ponytail;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    cap.rotation.x = -0.18;
    cap.position.y = 0.016;
    cap.castShadow = true;
    g.add(cap);

    for (const side of [-1, 1]) {
      const sweep = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.03, 0.085, 6, 8),
        hairMat,
      );
      sweep.position.set(side * 0.095, 0.06, 0.105);
      sweep.rotation.set(0.35, 0, side * -0.45);
      g.add(sweep);
    }

    ponytailPivot.position.set(0, 0.09, -0.16);
    g.add(ponytailPivot);

    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.044, 0.014, 8, 16),
      accentMat,
    );
    tie.rotation.x = 0.4;
    ponytailPivot.add(tie);

    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.068, 0.24, 12),
      hairMat,
    );
    tail.position.set(0, -0.09, -0.08);
    tail.rotation.x = 2.65;
    tail.castShadow = true;
    ponytailPivot.add(tail);
  }

  // 3) bob
  {
    const g = hairGroups.bob;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.182, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    cap.position.y = 0.015;
    cap.castShadow = true;
    g.add(cap);

    for (const side of [-1, 1]) {
      const curtain = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.055, 0.16, 6, 10),
        hairMat,
      );
      curtain.position.set(side * 0.135, -0.055, 0.015);
      curtain.rotation.z = side * 0.14;
      curtain.castShadow = true;
      g.add(curtain);
    }
    const backBob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.175, 0.19, 16),
      hairMat,
    );
    backBob.position.set(0, -0.06, -0.055);
    backBob.scale.set(1.04, 1, 0.8);
    g.add(backBob);
  }

  // 4) buzz_part
  {
    const g = hairGroups.buzz_part;
    const fadeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.172, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      hairMat,
    );
    fadeCap.position.y = 0.025;
    fadeCap.rotation.x = -0.14;
    g.add(fadeCap);

    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.065, 0.19),
      hairMat,
    );
    crest.position.set(0.015, 0.155, 0.035);
    crest.rotation.set(-0.2, 0.08, -0.08);
    crest.castShadow = true;
    g.add(crest);
  }

  for (const hg of Object.values(hairGroups)) {
    head.add(hg);
  }

  const applyAppearance = (profile: CharacterProfile) => {
    skinMat.color.set(profile.skinTone);
    hairMat.color.set(profile.hairColor);
    topMat.color.set(profile.topColor);
    bottomMat.color.set(profile.bottomColor);
    accentMat.color.set(profile.accentColor);

    // Outfit style tweaks
    const isGymTank = profile.outfitStyle === 'pro_gym';
    const isCasual = profile.outfitStyle === 'home_casual';
    sleeveMat.color.set(isGymTank ? profile.skinTone : profile.topColor);
    hoodiePocket.visible = isCasual;
    chestStripe.visible = !isCasual;
    headband.visible = profile.hasHeadband;

    // Hair style visibility
    (Object.keys(hairGroups) as HairStyle[]).forEach((style) => {
      hairGroups[style].visible = style === profile.hairStyle;
    });

    // Build proportions
    const wScale =
      profile.bodyBuild === 'slim'
        ? 0.9
        : profile.bodyBuild === 'broad'
          ? 1.14
          : 1.0;
    chestMesh.scale.set(1.06 * wScale, 1, 0.78 * (0.94 + (wScale - 1) * 0.45));
    chestStripe.scale.set(
      1.075 * wScale,
      1,
      0.795 * (0.94 + (wScale - 1) * 0.45),
    );
    leftArmBuilt.shoulder.position.x = -0.218 * wScale;
    rightArmBuilt.shoulder.position.x = 0.218 * wScale;
    leftLegBuilt.thighMesh.scale.set(wScale * 0.98, 1, wScale * 0.98);
    rightLegBuilt.thighMesh.scale.set(wScale * 0.98, 1, wScale * 0.98);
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
    leftArmBuilt.dumbbell.visible = showDumbbells;
    rightArmBuilt.dumbbell.visible = showDumbbells;

    let hipsY = 0.72;
    let hipsRotX = 0;
    let torsoRotX = 0;
    let torsoRotY = 0;
    let headRotX = 0;

    let lHipX = 0;
    let rHipX = 0;
    let lHipZ = 0;
    let rHipZ = 0;
    let lKneeX = 0;
    let rKneeX = 0;

    let lShX = 0;
    let rShX = 0;
    let lShZ = -0.08;
    let rShZ = 0.08;
    let lElbX = -0.18;
    let rElbX = -0.18;

    let showShadow = true;

    // Gentle blinking cadence
    const blinkCycle = elapsedSec % 4.2;
    const eyeScaleY = blinkCycle > 4.06 ? 0.12 : 1.08;
    eyeLeftGroup.scale.y = eyeScaleY;
    eyeRightGroup.scale.y = eyeScaleY;

    if (pose === 'walk') {
      const s = Math.sin(walkPhase);
      const absS = Math.abs(s);
      hipsY = 0.71 + absS * 0.04;
      torsoRotX = 0.08;
      torsoRotY = -s * 0.1;

      lHipX = -s * 0.58;
      rHipX = s * 0.58;
      lKneeX = Math.max(0, s * 0.72);
      rKneeX = Math.max(0, -s * 0.72);

      lShX = s * 0.5;
      rShX = -s * 0.5;
      lElbX = -0.32 - Math.max(0, -s) * 0.3;
      rElbX = -0.32 - Math.max(0, s) * 0.3;
    } else if (pose === 'sit' || pose === 'watch_tv') {
      hipsY = Math.max(0.28, sitOffsetY + 0.03);
      torsoRotX = -0.08;
      lHipX = -1.42;
      rHipX = -1.42;
      lKneeX = 1.45;
      rKneeX = 1.45;
      lShX = -0.42;
      rShX = -0.42;
      lElbX = -0.82;
      rElbX = -0.82;
      headRotX = Math.sin(elapsedSec * 1.4) * 0.04;
      showShadow = false;
    } else if (pose === 'fix' || pose === 'repair') {
      const p = Math.sin(elapsedSec * 16);
      hipsY = 0.67 + Math.abs(p) * 0.025;
      torsoRotX = 0.24;
      lHipX = -0.25;
      rHipX = -0.1;
      lKneeX = 0.35;
      rKneeX = 0.15;
      lShX = -0.95 + p * 0.38;
      rShX = -1.1 - p * 0.48;
      lElbX = -0.85;
      rElbX = -0.75 + p * 0.28;
    } else if (pose === 'squat') {
      // Smooth rhythmic deep squat
      const depth = (Math.sin(elapsedSec * 4.2 - Math.PI / 2) + 1) * 0.5;
      hipsY = 0.71 - depth * 0.24;
      torsoRotX = depth * 0.44;
      headRotX = -depth * 0.32;
      lHipX = -depth * 1.05;
      rHipX = -depth * 1.05;
      lHipZ = -depth * 0.12;
      rHipZ = depth * 0.12;
      lKneeX = depth * 1.62;
      rKneeX = depth * 1.62;
      lShX = -0.25 - depth * 1.15;
      rShX = -0.25 - depth * 1.15;
      lElbX = -0.35 + depth * 0.2;
      rElbX = -0.35 + depth * 0.2;
    } else if (pose === 'pushup') {
      // Horizontal plank facing down toward yoga mat
      const push = (Math.sin(elapsedSec * 4.8) + 1) * 0.5;
      hipsY = 0.22 + push * 0.14;
      hipsRotX = 1.38;
      torsoRotX = 0.04;
      headRotX = -0.65;
      lHipX = 0.08;
      rHipX = 0.08;
      lKneeX = 0.12;
      rKneeX = 0.12;
      lShX = -1.35 + (1 - push) * 0.22;
      rShX = -1.35 + (1 - push) * 0.22;
      lShZ = -0.26 - (1 - push) * 0.18;
      rShZ = 0.26 + (1 - push) * 0.18;
      lElbX = -0.15 - (1 - push) * 1.15;
      rElbX = -0.15 - (1 - push) * 1.15;
    } else if (pose === 'dumbbell') {
      // Alternating crisp bicep curls with visible 3D hex dumbbells
      const cL = (Math.sin(elapsedSec * 5.2) + 1) * 0.5;
      const cR = (Math.sin(elapsedSec * 5.2 + Math.PI) + 1) * 0.5;
      hipsY = 0.70 + Math.sin(elapsedSec * 5.2) * 0.01;
      lHipX = -0.08;
      rHipX = -0.08;
      lKneeX = 0.14;
      rKneeX = 0.14;
      lShX = -0.15;
      rShX = -0.15;
      lShZ = -0.16;
      rShZ = 0.16;
      lElbX = -0.22 - cL * 1.9;
      rElbX = -0.22 - cR * 1.9;
      torsoRotY = (cR - cL) * 0.08;
    } else if (pose === 'jumping_jack') {
      // Energetic cardio jumping jack
      const beat = (Math.sin(elapsedSec * 8.2) + 1) * 0.5;
      hipsY = 0.72 + beat * 0.15;
      lHipZ = -beat * 0.34;
      rHipZ = beat * 0.34;
      lKneeX = beat * 0.15;
      rKneeX = beat * 0.15;
      lShZ = -0.12 - beat * 2.55;
      rShZ = 0.12 + beat * 2.55;
      lElbX = -0.18;
      rElbX = -0.18;
    } else {
      // Relaxed athletic idle breathing
      hipsY = 0.72 + Math.sin(elapsedSec * 2.3) * 0.012;
      torsoRotX = Math.sin(elapsedSec * 2.3) * 0.025;
      headRotX = Math.sin(elapsedSec * 1.4) * 0.03;
    }

    hips.position.y = lerp(hips.position.y, hipsY, k);
    hips.rotation.x = lerp(hips.rotation.x, hipsRotX, k);
    torsoPivot.rotation.x = lerp(torsoPivot.rotation.x, torsoRotX, k);
    torsoPivot.rotation.y = lerp(torsoPivot.rotation.y, torsoRotY, k);
    head.rotation.x = lerp(head.rotation.x, headRotX, k);

    leftLegBuilt.hipPivot.rotation.x = lerp(leftLegBuilt.hipPivot.rotation.x, lHipX, k);
    rightLegBuilt.hipPivot.rotation.x = lerp(rightLegBuilt.hipPivot.rotation.x, rHipX, k);
    leftLegBuilt.hipPivot.rotation.z = lerp(leftLegBuilt.hipPivot.rotation.z, lHipZ, k);
    rightLegBuilt.hipPivot.rotation.z = lerp(rightLegBuilt.hipPivot.rotation.z, rHipZ, k);
    leftLegBuilt.kneePivot.rotation.x = lerp(leftLegBuilt.kneePivot.rotation.x, lKneeX, k);
    rightLegBuilt.kneePivot.rotation.x = lerp(rightLegBuilt.kneePivot.rotation.x, rKneeX, k);

    leftArmBuilt.shoulder.rotation.x = lerp(leftArmBuilt.shoulder.rotation.x, lShX, k);
    rightArmBuilt.shoulder.rotation.x = lerp(rightArmBuilt.shoulder.rotation.x, rShX, k);
    leftArmBuilt.shoulder.rotation.z = lerp(leftArmBuilt.shoulder.rotation.z, lShZ, k);
    rightArmBuilt.shoulder.rotation.z = lerp(rightArmBuilt.shoulder.rotation.z, rShZ, k);
    leftArmBuilt.elbow.rotation.x = lerp(leftArmBuilt.elbow.rotation.x, lElbX, k);
    rightArmBuilt.elbow.rotation.x = lerp(rightArmBuilt.elbow.rotation.x, rElbX, k);

    ponytailPivot.rotation.x =
      pose === 'jumping_jack' || pose === 'walk'
        ? Math.sin(elapsedSec * 9) * 0.25
        : Math.sin(elapsedSec * 2.5) * 0.06;

    shadowDisc.visible = showShadow;
  };

  applyAppearance(initialProfile);

  const dispose = () => {
    skinMat.dispose();
    hairMat.dispose();
    topMat.dispose();
    bottomMat.dispose();
    accentMat.dispose();
    sleeveMat.dispose();
    shoeUpperMat.dispose();
    soleMat.dispose();
    eyeWhiteMat.dispose();
    pupilMat.dispose();
    blushMat.dispose();
    mouthMat.dispose();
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
    leftShoulder: leftArmBuilt.shoulder,
    leftElbow: leftArmBuilt.elbow,
    rightShoulder: rightArmBuilt.shoulder,
    rightElbow: rightArmBuilt.elbow,
    leftHip: leftLegBuilt.hipPivot,
    leftKnee: leftLegBuilt.kneePivot,
    rightHip: rightLegBuilt.hipPivot,
    rightKnee: rightLegBuilt.kneePivot,
    leftDumbbell: leftArmBuilt.dumbbell,
    rightDumbbell: rightArmBuilt.dumbbell,
    shadowDisc,
    applyAppearance,
    setPose,
    dispose,
  };
}
