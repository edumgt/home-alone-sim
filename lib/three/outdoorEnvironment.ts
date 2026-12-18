import * as THREE from 'three';
import { getSeasonSpec, getWeatherSpec } from '../game/catalog';
import { Season, WeatherKind } from '../game/types';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _targetSky = new THREE.Color();
const _targetFog = new THREE.Color();
const _targetGround = new THREE.Color();
const _targetSun = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetFoliage1 = new THREE.Color();
const _targetFoliage2 = new THREE.Color();
const _stormTint = new THREE.Color('#1f2937');

interface WeatherParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  scale: number;
  bounced: boolean;
}

interface TreeInstance {
  group: THREE.Group;
  canopyGroup: THREE.Group;
  snowCaps: THREE.Mesh[];
  baseRelX: number;
  baseRelZ: number;
  phase: number;
  heightScale: number;
}

const PARTICLE_COUNT = 160;

export class OutdoorEnvironment {
  public readonly root = new THREE.Group();

  private groundMat: THREE.MeshStandardMaterial;
  private hillMat: THREE.MeshStandardMaterial;
  private foliageMatPrimary: THREE.MeshStandardMaterial;
  private foliageMatSecondary: THREE.MeshStandardMaterial;
  private snowCapMat: THREE.MeshStandardMaterial;
  private trunkMat: THREE.MeshStandardMaterial;

  private trees: TreeInstance[] = [];
  private yardRingGroup = new THREE.Group();
  private lightningBoltMesh: THREE.Mesh;
  private lightningTimer = 2.5;
  private lightningFlash = 0;

  private weatherMesh: THREE.InstancedMesh;
  private weatherMat: THREE.MeshStandardMaterial;
  private particles: WeatherParticle[] = [];

  private currentSeason: Season = 'spring';
  private currentWeather: WeatherKind = 'clear';
  private gridW = 6;
  private gridD = 6;

  constructor() {
    this.root.name = 'OutdoorEnvironment';

    this.groundMat = new THREE.MeshStandardMaterial({
      color: '#6ca65b',
      roughness: 0.92,
      metalness: 0.0,
    });
    this.hillMat = new THREE.MeshStandardMaterial({
      color: '#5a8f4c',
      roughness: 0.94,
      metalness: 0.0,
    });
    this.foliageMatPrimary = new THREE.MeshStandardMaterial({
      color: '#f6a5c0',
      roughness: 0.78,
      metalness: 0.0,
      flatShading: true,
    });
    this.foliageMatSecondary = new THREE.MeshStandardMaterial({
      color: '#86c975',
      roughness: 0.82,
      metalness: 0.0,
      flatShading: true,
    });
    this.snowCapMat = new THREE.MeshStandardMaterial({
      color: '#eef6ff',
      roughness: 0.55,
      metalness: 0.05,
    });
    this.trunkMat = new THREE.MeshStandardMaterial({
      color: '#6d4c3d',
      roughness: 0.9,
      metalness: 0.02,
    });

    // Main circular outdoor ground extending into fog
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(30, 48),
      this.groundMat,
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.34;
    ground.receiveShadow = true;
    this.root.add(ground);

    // Subtle rolling terrain mounds along perimeter (natural border, no box walls)
    const hillAngles = [
      -2.7, -2.2, -1.7, -1.2, -0.7, 0.35, 0.95, 1.8, 2.5,
    ];
    for (let i = 0; i < hillAngles.length; i++) {
      const ang = hillAngles[i];
      const dist = 16.5 + (i % 3) * 2.4;
      const radius = 3.2 + (i % 3) * 1.1;
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        this.hillMat,
      );
      hill.scale.set(1.4, 0.45 + (i % 2) * 0.15, 1.1);
      hill.position.set(Math.cos(ang) * dist, -0.36, Math.sin(ang) * dist);
      hill.receiveShadow = true;
      this.root.add(hill);
    }

    // Stepping stones & garden lamp outside
    this.root.add(this.yardRingGroup);
    this.buildYardDetails();

    // Composite 3-12 part trees placed naturally around the house (visible in default & title views)
    const treeSpecs: Array<[number, number, number]> = [
      [-1.1, -1.3, 1.08],
      [0.65, -1.45, 0.96],
      [-1.6, 0.25, 1.12],
      [-1.45, -1.9, 0.9],
      [1.75, -0.95, 1.04],
      [-1.25, 1.75, 0.92],
      [1.85, 1.45, 0.88],
    ];
    treeSpecs.forEach(([rx, rz, sc], idx) => {
      const t = this.buildCompositeTree(rx, rz, sc, idx * 1.15);
      this.trees.push(t);
      this.root.add(t.group);
    });

    // Lightning flash silhouette bolt in outer sky
    this.lightningBoltMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.18, 12, 5),
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.95,
      }),
    );
    this.lightningBoltMesh.position.set(-5.5, 5.8, -5.5);
    this.lightningBoltMesh.rotation.z = 0.24;
    this.lightningBoltMesh.visible = false;
    this.root.add(this.lightningBoltMesh);

    // Pooled InstancedMesh weather particles (petals, leaves, rain, typhoon, hail, snow)
    const pGeo = new THREE.BoxGeometry(0.08, 0.18, 0.08);
    this.weatherMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.3,
      metalness: 0.1,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.9,
    });
    this.weatherMesh = new THREE.InstancedMesh(
      pGeo,
      this.weatherMat,
      PARTICLE_COUNT,
    );
    this.weatherMesh.frustumCulled = false;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        x: (Math.random() - 0.5) * 14,
        y: Math.random() * 9,
        z: (Math.random() - 0.5) * 14,
        vx: 0,
        vy: -1.5,
        vz: 0,
        phase: Math.random() * Math.PI * 2,
        scale: 0.8 + Math.random() * 0.55,
        bounced: false,
      });
      _mat4.makeScale(0, 0, 0);
      this.weatherMesh.setMatrixAt(i, _mat4);
      this.weatherMesh.setColorAt(i, _color.set('#ffffff'));
    }
    this.weatherMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.weatherMesh);
  }

  private buildYardDetails() {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.88,
      metalness: 0.05,
    });
    const fenceMat = new THREE.MeshStandardMaterial({
      color: '#8b6343',
      roughness: 0.85,
      metalness: 0.02,
    });

    // Stepping stones & compact wooden garden fence centered behind the house
    for (let i = 0; i < 5; i++) {
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.32, 0.06, 7),
        stoneMat,
      );
      stone.position.set(-1.6 + i * 0.8, -0.31, 0.45);
      stone.receiveShadow = true;
      this.yardRingGroup.add(stone);
    }

    for (let i = 0; i < 4; i++) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.62, 0.11),
        fenceMat,
      );
      post.position.set(-1.8 + i * 1.2, -0.04, -0.35);
      post.castShadow = true;
      this.yardRingGroup.add(post);
    }
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(3.75, 0.07, 0.06),
      fenceMat,
    );
    rail.position.set(0, 0.12, -0.35);
    this.yardRingGroup.add(rail);
  }

  private buildCompositeTree(
    baseRelX: number,
    baseRelZ: number,
    heightScale: number,
    phase: number,
  ): TreeInstance {
    const group = new THREE.Group();
    const canopyGroup = new THREE.Group();
    const snowCaps: THREE.Mesh[] = [];

    // 1. Primary silhouette: flared root + tapered trunk
    const rootFlare = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.34, 0.35, 7),
      this.trunkMat,
    );
    rootFlare.position.y = 0.175;
    group.add(rootFlare);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.21, 1.85, 7),
      this.trunkMat,
    );
    trunk.position.y = 1.05;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    // 2. Secondary read: forked branches
    const branchL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.1, 0.9, 6),
      this.trunkMat,
    );
    branchL.position.set(-0.28, 1.85, 0.08);
    branchL.rotation.z = 0.58;
    group.add(branchL);

    const branchR = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.09, 0.8, 6),
      this.trunkMat,
    );
    branchR.position.set(0.26, 1.78, -0.1);
    branchR.rotation.z = -0.52;
    group.add(branchR);

    // 3. Canopy clusters (3 distinct foliage puffs + winter snow caps)
    canopyGroup.position.y = 1.9;
    group.add(canopyGroup);

    const puffs: Array<[number, number, number, number, boolean]> = [
      [0, 0.55, 0, 0.88, true],
      [-0.52, 0.22, 0.22, 0.62, false],
      [0.48, 0.18, -0.2, 0.58, true],
    ];
    for (const [px, py, pz, r, primary] of puffs) {
      const foliage = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 1),
        primary ? this.foliageMatPrimary : this.foliageMatSecondary,
      );
      foliage.position.set(px, py, pz);
      foliage.castShadow = true;
      foliage.receiveShadow = true;
      canopyGroup.add(foliage);

      const cap = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * 0.72, 1),
        this.snowCapMat,
      );
      cap.scale.set(1.05, 0.42, 1.05);
      cap.position.set(px, py + r * 0.52, pz);
      cap.visible = false;
      canopyGroup.add(cap);
      snowCaps.push(cap);
    }

    group.scale.setScalar(heightScale);
    return {
      group,
      canopyGroup,
      snowCaps,
      baseRelX,
      baseRelZ,
      phase,
      heightScale,
    };
  }

  public setHouseBounds(gridW: number, gridD: number) {
    this.gridW = gridW;
    this.gridD = gridD;
    const halfW = gridW / 2 + 1.4;
    const halfD = gridD / 2 + 1.4;

    for (const t of this.trees) {
      const x =
        t.baseRelX < 0 ? -halfW + t.baseRelX * 1.45 : halfW + t.baseRelX * 1.35;
      const z =
        t.baseRelZ < 0 ? -halfD + t.baseRelZ * 1.45 : halfD + t.baseRelZ * 1.35;
      t.group.position.set(x, -0.34, z);
    }

    this.yardRingGroup.position.set(0, 0, -halfD - 0.8);
  }

  public setEnvironment(season: Season, weather: WeatherKind) {
    this.currentSeason = season;
    this.currentWeather = weather;

    const showSnowCaps = season === 'winter';
    for (const t of this.trees) {
      for (const cap of t.snowCaps) {
        cap.visible = showSnowCaps;
      }
    }
  }

  public update(
    dt: number,
    elapsedSec: number,
    scene: THREE.Scene,
    dirLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    windowGlassMat: THREE.MeshStandardMaterial | null,
    onThunderStrike?: () => void,
  ) {
    const sSpec = getSeasonSpec(this.currentSeason);
    const wSpec = getWeatherSpec(this.currentWeather);

    // 1. Lightning system during thunder
    if (this.currentWeather === 'thunder') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 2.6 + Math.random() * 2.8;
        this.lightningFlash = 1.0;
        this.lightningBoltMesh.position.x = -this.gridW * 0.7 - 3 - Math.random() * 4;
        this.lightningBoltMesh.position.z = -this.gridD * 0.7 - 2 - Math.random() * 4;
        this.lightningBoltMesh.visible = true;
        onThunderStrike?.();
      }
    } else {
      this.lightningBoltMesh.visible = false;
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
      if (this.lightningFlash < 0.35) {
        this.lightningBoltMesh.visible = false;
      }
    }

    // 2. Smooth color interpolation for sky, fog, ground, foliage & lights
    const lerpAlpha = Math.min(1, dt * 4.5);
    _targetSky.set(sSpec.skyColor);
    if (wSpec.skyDarken > 0) {
      _targetSky.lerp(_stormTint, wSpec.skyDarken);
    }
    if (this.lightningFlash > 0) {
      _targetSky.lerp(_color.set('#e0f2fe'), this.lightningFlash * 0.55);
    }

    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(_targetSky, lerpAlpha);
    } else {
      scene.background = _targetSky.clone();
    }

    if (scene.fog instanceof THREE.FogExp2) {
      _targetFog.copy(_targetSky);
      scene.fog.color.lerp(_targetFog, lerpAlpha);
      scene.fog.density = THREE.MathUtils.damp(
        scene.fog.density,
        wSpec.fogDensity,
        3.5,
        dt,
      );
    }

    _targetGround.set(sSpec.groundColor);
    if (wSpec.isDisaster && this.currentSeason !== 'winter') {
      _targetGround.lerp(_color.set('#36413e'), 0.25);
    }
    this.groundMat.color.lerp(_targetGround, lerpAlpha);
    this.hillMat.color.lerp(_targetGround, lerpAlpha);

    _targetFoliage1.set(sSpec.foliagePrimary);
    _targetFoliage2.set(sSpec.foliageSecondary);
    this.foliageMatPrimary.color.lerp(_targetFoliage1, lerpAlpha);
    this.foliageMatSecondary.color.lerp(_targetFoliage2, lerpAlpha);

    _targetSun.set(sSpec.lightColor);
    if (wSpec.skyDarken > 0) {
      _targetSun.lerp(_color.set('#94a3b8'), wSpec.skyDarken * 0.7);
    }
    dirLight.color.lerp(_targetSun, lerpAlpha);
    const targetDirIntensity =
      1.65 * (1 - wSpec.skyDarken * 0.48) + this.lightningFlash * 2.1;
    dirLight.intensity = THREE.MathUtils.damp(
      dirLight.intensity,
      targetDirIntensity,
      8,
      dt,
    );

    _targetHemiSky.set(sSpec.ambientSky);
    if (wSpec.skyDarken > 0) {
      _targetHemiSky.lerp(_color.set('#64748b'), wSpec.skyDarken * 0.6);
    }
    hemiLight.color.lerp(_targetHemiSky, lerpAlpha);

    if (windowGlassMat) {
      windowGlassMat.emissive.lerp(_targetSky, lerpAlpha);
      windowGlassMat.emissiveIntensity =
        0.55 + this.lightningFlash * 1.4 - wSpec.skyDarken * 0.15;
    }

    // 3. Wind-animated tree sway
    const wind = wSpec.windStrength;
    for (const t of this.trees) {
      const gust =
        Math.sin(elapsedSec * (1.8 + wind * 2.2) + t.phase) * 0.045 * wind +
        Math.sin(elapsedSec * 4.5 + t.phase * 2) * 0.02 * wind;
      t.canopyGroup.rotation.z = gust + (wind > 1 ? 0.09 : 0);
      t.canopyGroup.rotation.x = Math.cos(elapsedSec * 1.5 + t.phase) * 0.025 * wind;
    }

    // 4. Pooled weather / seasonal particles
    this.updateWeatherParticles(dt, elapsedSec, wSpec.windStrength);
  }

  private updateWeatherParticles(dt: number, elapsedSec: number, wind: number) {
    const w = this.currentWeather;
    const s = this.currentSeason;

    let activeCount = 48;
    let mode: 'petal' | 'leaf' | 'snow' | 'rain' | 'typhoon' | 'hail' = 'petal';

    if (w === 'rain') {
      mode = 'rain';
      activeCount = 135;
    } else if (w === 'typhoon') {
      mode = 'typhoon';
      activeCount = 160;
    } else if (w === 'hail') {
      mode = 'hail';
      activeCount = 110;
    } else if (w === 'thunder') {
      mode = 'rain';
      activeCount = 150;
    } else if (s === 'spring') {
      mode = 'petal';
      activeCount = 46;
    } else if (s === 'summer') {
      mode = 'petal';
      activeCount = 26;
    } else if (s === 'autumn') {
      mode = 'leaf';
      activeCount = 48;
    } else {
      mode = 'snow';
      activeCount = 72;
    }

    const span = Math.max(7.5, Math.max(this.gridW, this.gridD) * 0.72 + 2.5);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (i >= activeCount) {
        _mat4.makeScale(0, 0, 0);
        this.weatherMesh.setMatrixAt(i, _mat4);
        continue;
      }

      const p = this.particles[i];

      if (mode === 'rain' || mode === 'typhoon') {
        const tilt = mode === 'typhoon' ? 0.52 : 0.08;
        const speedY = mode === 'typhoon' ? -15.5 : -12.5;
        const speedX = mode === 'typhoon' ? 8.2 : 1.0;
        p.y += speedY * dt;
        p.x += speedX * dt;
        p.z += (mode === 'typhoon' ? 2.2 : 0.2) * dt;
        if (p.y < -0.25 || p.x > span) {
          p.x = (Math.random() - 0.62) * span * 1.9;
          p.y = 7.5 + Math.random() * 3.0;
          p.z = (Math.random() - 0.5) * span * 1.9;
        }
        _v1.set(p.x, p.y, p.z);
        _euler.set(0, 0, tilt);
        _quat.setFromEuler(_euler);
        _v2.set(0.45, 3.3 * p.scale, 0.45);
        _mat4.compose(_v1, _quat, _v2);
        _color.set(mode === 'typhoon' ? '#e2e8f0' : '#bae6fd');
      } else if (mode === 'hail') {
        p.vy -= 22 * dt;
        p.x += 1.6 * dt;
        p.y += p.vy * dt;
        if (p.y <= -0.25) {
          if (!p.bounced) {
            p.y = -0.24;
            p.vy = 2.8 + Math.random() * 1.8;
            p.bounced = true;
          } else {
            p.x = (Math.random() - 0.5) * span * 1.8;
            p.y = 8.0 + Math.random() * 3.0;
            p.z = (Math.random() - 0.5) * span * 1.8;
            p.vy = -8.5 - Math.random() * 3;
            p.bounced = false;
          }
        }
        _v1.set(p.x, p.y, p.z);
        _euler.set(elapsedSec * 4 + p.phase, p.phase, 0);
        _quat.setFromEuler(_euler);
        const hs = 1.5 * p.scale;
        _v2.set(hs, hs * 0.65, hs);
        _mat4.compose(_v1, _quat, _v2);
        _color.set('#e0f2fe');
      } else {
        // Petals, autumn leaves, or snow
        const fallSpeed = mode === 'snow' ? 1.55 : 1.15;
        p.y -= fallSpeed * dt;
        p.x += (Math.sin(elapsedSec * 1.4 + p.phase) * 0.65 + wind * 0.8) * dt;
        p.z += Math.cos(elapsedSec * 1.1 + p.phase) * 0.45 * dt;
        if (p.y < -0.25) {
          p.x = (Math.random() - 0.5) * span * 1.8;
          p.y = 6.8 + Math.random() * 2.5;
          p.z = (Math.random() - 0.5) * span * 1.8;
        }
        _v1.set(p.x, p.y, p.z);
        _euler.set(
          elapsedSec * 1.2 + p.phase,
          elapsedSec * 0.9 + p.phase,
          p.phase,
        );
        _quat.setFromEuler(_euler);
        const sScale = 1.05 * p.scale;
        _v2.set(
          sScale * 1.2,
          mode === 'snow' ? sScale * 0.55 : sScale * 0.3,
          sScale * 0.95,
        );
        _mat4.compose(_v1, _quat, _v2);

        if (mode === 'snow') {
          _color.set('#ffffff');
        } else if (mode === 'leaf') {
          _color.set(i % 2 === 0 ? '#ea580c' : '#eab308');
        } else if (s === 'summer') {
          _color.set('#fde047');
        } else {
          _color.set(i % 2 === 0 ? '#fbcfe8' : '#f472b6');
        }
      }

      this.weatherMesh.setMatrixAt(i, _mat4);
      this.weatherMesh.setColorAt(i, _color);
    }

    this.weatherMesh.instanceMatrix.needsUpdate = true;
    if (this.weatherMesh.instanceColor) {
      this.weatherMesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose() {
    this.groundMat.dispose();
    this.hillMat.dispose();
    this.foliageMatPrimary.dispose();
    this.foliageMatSecondary.dispose();
    this.snowCapMat.dispose();
    this.trunkMat.dispose();
    this.weatherMat.dispose();
    this.weatherMesh.geometry.dispose();
  }
}
