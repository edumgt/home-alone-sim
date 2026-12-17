import * as THREE from 'three';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  shadowDisc: THREE.Mesh;
}

export function createCharacterModel(
  shadowTex: THREE.CanvasTexture,
): CharacterRig {
  const root = new THREE.Group();
  root.name = 'PlayerCharacter';

  // Soft radial contact shadow on the floor (y = 0.015)
  const shadowGeo = new THREE.CircleGeometry(0.38, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({
    color: '#f4c7a5',
    roughness: 0.72,
    metalness: 0.02,
  });
  const hoodieMat = new THREE.MeshStandardMaterial({
    color: '#e07a5f',
    roughness: 0.82,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#344054',
    roughness: 0.85,
    metalness: 0.05,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.45,
    metalness: 0.08,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#2b2420',
    roughness: 0.75,
    metalness: 0.05,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.2,
    metalness: 0.1,
  });

  // Legs (pivot at hip y = 0.42)
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.24, 6, 10);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.11, 0.22, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.11, 0.22, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  // Shoes attached to legs
  const shoeGeo = new THREE.BoxGeometry(0.15, 0.09, 0.22);
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.18, 0.03);
  leftLeg.add(leftShoe);

  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.18, 0.03);
  rightLeg.add(rightShoe);

  // Torso (cozy sweater/hoodie)
  const torsoGeo = new THREE.CylinderGeometry(0.19, 0.22, 0.46, 14);
  const torso = new THREE.Mesh(torsoGeo, hoodieMat);
  torso.position.set(0, 0.65, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Collar trim
  const collarGeo = new THREE.TorusGeometry(0.13, 0.035, 8, 16);
  const collar = new THREE.Mesh(collarGeo, shoeMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.88, 0);
  bodyGroup.add(collar);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.068, 0.24, 6, 10);
  const leftArm = new THREE.Mesh(armGeo, hoodieMat);
  leftArm.position.set(-0.27, 0.66, 0);
  leftArm.castShadow = true;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, hoodieMat);
  rightArm.position.set(0.27, 0.66, 0);
  rightArm.castShadow = true;
  bodyGroup.add(rightArm);

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 1.07, 0);
  bodyGroup.add(head);

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 18, 16),
    skinMat,
  );
  headMesh.castShadow = true;
  head.add(headMesh);

  // Hair cap + bangs
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.212,
      18,
      14,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.56,
    ),
    hairMat,
  );
  hairCap.rotation.x = -0.18;
  hairCap.position.y = 0.02;
  hairCap.castShadow = true;
  head.add(hairCap);

  // Eyes (+Z is forward)
  const eyeGeo = new THREE.SphereGeometry(0.024, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.07, 0.01, 0.185);
  head.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.07, 0.01, 0.185);
  head.add(rightEye);

  return {
    root,
    bodyGroup,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadowDisc,
  };
}
