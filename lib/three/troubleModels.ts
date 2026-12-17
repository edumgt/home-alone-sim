import * as THREE from 'three';
import { TroubleKind } from '../game/types';

export interface BuiltTroubleProp {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  beacon: THREE.Mesh;
  progressRing: THREE.Mesh;
  setProgress: (ratio: number) => void;
}

export function buildTroubleProp(kind: TroubleKind): BuiltTroubleProp {
  const group = new THREE.Group();
  group.name = `Trouble_${kind}`;

  const propGroup = new THREE.Group();
  group.add(propGroup);

  if (kind === 'packages') {
    const boxMat = new THREE.MeshStandardMaterial({
      color: '#c6935a',
      roughness: 0.85,
      metalness: 0.02,
    });
    const tapeMat = new THREE.MeshStandardMaterial({
      color: '#e6d3a7',
      roughness: 0.55,
      metalness: 0.05,
    });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.42), boxMat);
    b1.position.set(-0.1, 0.17, 0.06);
    b1.rotation.y = 0.2;
    propGroup.add(b1);

    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.34), boxMat);
    b2.position.set(0.18, 0.14, -0.1);
    b2.rotation.y = -0.35;
    propGroup.add(b2);

    const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.28), boxMat);
    b3.position.set(-0.04, 0.45, 0.02);
    b3.rotation.y = -0.15;
    propGroup.add(b3);

    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.02, 0.07), tapeMat);
    tape.position.set(-0.04, 0.565, 0.02);
    tape.rotation.y = -0.15;
    propGroup.add(tape);
  } else if (kind === 'dust') {
    const dustMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.95,
      metalness: 0,
    });
    const offsets = [
      [0, 0.09, 0, 0.16],
      [-0.2, 0.07, 0.12, 0.11],
      [0.18, 0.08, -0.1, 0.13],
      [0.08, 0.06, 0.2, 0.09],
    ];
    for (const [x, y, z, r] of offsets) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), dustMat);
      puff.position.set(x, y, z);
      propGroup.add(puff);
    }
  } else if (kind === 'tv_glitch') {
    const sparkMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: new THREE.Color('#fb923c'),
      emissiveIntensity: 1.1,
      roughness: 0.3,
    });
    for (let i = 0; i < 4; i++) {
      const bolt = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.09, 0),
        sparkMat,
      );
      const a = (i / 4) * Math.PI * 2;
      bolt.position.set(Math.cos(a) * 0.22, 0.35 + (i % 2) * 0.15, Math.sin(a) * 0.22);
      propGroup.add(bolt);
    }
  } else if (kind === 'plant_dry') {
    const puddleMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78,
    });
    const puddle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.38, 0.015, 20),
      puddleMat,
    );
    puddle.position.set(0, 0.02, 0);
    propGroup.add(puddle);

    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }),
    );
    cup.rotation.z = Math.PI / 2 - 0.1;
    cup.position.set(-0.22, 0.07, 0.08);
    propGroup.add(cup);
  } else if (kind === 'recycling') {
    const bagMat = new THREE.MeshStandardMaterial({
      color: '#3b82f6',
      roughness: 0.65,
    });
    const canMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.25,
      metalness: 0.85,
    });
    const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), bagMat);
    bag.scale.set(1.1, 0.9, 1.0);
    bag.position.set(-0.08, 0.2, 0);
    propGroup.add(bag);

    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.24, 10),
      canMat,
    );
    bottle.rotation.z = 1.2;
    bottle.position.set(0.2, 0.06, 0.14);
    propGroup.add(bottle);
  } else {
    // breaker / power strip
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.08, 0.14),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 }),
    );
    strip.position.set(0, 0.04, 0);
    propGroup.add(strip);

    const warn = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 10),
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: new THREE.Color('#ef4444'),
        emissiveIntensity: 1.5,
      }),
    );
    warn.position.set(0.14, 0.09, 0);
    propGroup.add(warn);
  }

  propGroup.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  // Floating beacon diamond above the trouble
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );
  beacon.position.set(0, 1.15, 0);
  group.add(beacon);

  // Floor ring indicator
  const ringBg = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.5, 28),
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  ringBg.rotation.x = -Math.PI / 2;
  ringBg.position.y = 0.025;
  group.add(ringBg);

  const progressRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.42, 28),
    new THREE.MeshBasicMaterial({
      color: '#22c55e',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  progressRing.rotation.x = -Math.PI / 2;
  progressRing.position.y = 0.03;
  progressRing.scale.set(0.01, 0.01, 1);
  progressRing.visible = false;
  group.add(progressRing);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.4, 0.95),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 0.7, 0);
  hitProxy.userData.kind = 'trouble';
  group.add(hitProxy);

  const setProgress = (ratio: number) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    if (clamped <= 0.01) {
      progressRing.visible = false;
    } else {
      progressRing.visible = true;
      const s = 0.25 + clamped * 0.85;
      progressRing.scale.set(s, s, 1);
    }
  };

  return { group, hitProxy, beacon, progressRing, setProgress };
}
