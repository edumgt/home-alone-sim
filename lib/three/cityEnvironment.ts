import * as THREE from 'three';
import { getSeasonSpec, getWeatherSpec } from '../game/catalog';
import { Season, WeatherKind } from '../game/types';
import {
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createSidewalkTexture,
  createSignTexture,
  createStorefrontTexture,
  createSubwayCarTexture,
} from './cityTextures';

const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _quat = new THREE.Quaternion();

const INNER_SIDEWALK = 1.9;
const ROAD_W = 4.4;
const OUTER_SIDEWALK = 2.4;

interface VehicleState {
  group: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  pos: number;
  speed: number;
  laneOffset: number;
  span: number;
}

interface TrafficLightSet {
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
  phaseOffset: number;
}

function buildCarGroup(
  bodyColor: string,
  kind: 'sedan' | 'taxi' | 'van' | 'compact',
  headlightMat: THREE.MeshStandardMaterial,
  taillightMat: THREE.MeshStandardMaterial,
  wheelMat: THREE.MeshStandardMaterial,
  rimMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshStandardMaterial,
  roofSnowCaps: THREE.Mesh[],
  snowMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.34,
    metalness: 0.32,
  });

  const isVan = kind === 'van';
  const isCompact = kind === 'compact';
  const length = isVan ? 2.55 : isCompact ? 1.75 : 2.15;
  const width = isVan ? 1.08 : 0.98;
  const baseH = isVan ? 0.56 : 0.38;
  const cabinH = isVan ? 0.62 : 0.38;
  const cabinLen = isVan ? length * 0.88 : isCompact ? length * 0.58 : length * 0.54;

  // Lower chassis (+Z is forward)
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(width, baseH, length),
    bodyMat,
  );
  chassis.position.y = 0.2 + baseH / 2;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  // Cabin / greenhouse
  const cabinZ = isVan ? -0.05 : -0.1;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.92, cabinH, cabinLen),
    isVan ? bodyMat : glassMat,
  );
  cabin.position.set(0, 0.2 + baseH + cabinH / 2 - 0.02, cabinZ);
  cabin.castShadow = true;
  g.add(cabin);

  // Roof cap
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.94, 0.08, cabinLen * 0.96),
    bodyMat,
  );
  roof.position.set(0, 0.2 + baseH + cabinH - 0.01, cabinZ);
  g.add(roof);

  // Winter snow cap on car roof
  const snow = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.86, 0.05, cabinLen * 0.82),
    snowMat,
  );
  snow.position.set(0, 0.2 + baseH + cabinH + 0.045, cabinZ);
  snow.visible = false;
  g.add(snow);
  roofSnowCaps.push(snow);

  // Side windows strip for van
  if (isVan) {
    const winBand = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.95, 0.32, length * 0.36),
      glassMat,
    );
    winBand.position.set(0, 0.2 + baseH + 0.25, length * 0.22);
    g.add(winBand);
  }

  // Taxi roof light cap
  if (kind === 'taxi') {
    const taxiCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 0.18),
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: new THREE.Color('#fbbf24'),
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
    );
    taxiCap.position.set(0, 0.2 + baseH + cabinH + 0.08, cabinZ);
    g.add(taxiCap);
  }

  // Bumpers
  const bumperMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.72,
    metalness: 0.2,
  });
  for (const dir of [-1, 1]) {
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.98, 0.12, 0.1),
      bumperMat,
    );
    bumper.position.set(0, 0.24, dir * (length / 2 + 0.02));
    g.add(bumper);
  }

  // Headlights (+Z) & Taillights (-Z)
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.1, 0.05),
      headlightMat,
    );
    hl.position.set(sx * (width * 0.32), 0.2 + baseH * 0.56, length / 2 + 0.02);
    g.add(hl);

    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.09, 0.05),
      taillightMat,
    );
    tl.position.set(sx * (width * 0.32), 0.2 + baseH * 0.56, -length / 2 - 0.02);
    g.add(tl);
  }

  // 4 Wheels with rims
  const wheelPositions: Array<[number, number]> = [
    [-width / 2 - 0.02, length * 0.31],
    [width / 2 + 0.02, length * 0.31],
    [-width / 2 - 0.02, -length * 0.31],
    [width / 2 + 0.02, -length * 0.31],
  ];
  const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 12);
  const rimGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.15, 8);
  for (const [wx, wz] of wheelPositions) {
    const tire = new THREE.Mesh(wheelGeo, wheelMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.2, wz);
    g.add(tire);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.2, wz);
    g.add(rim);
  }

  return g;
}

function buildStreetLamp(
  poleMat: THREE.MeshStandardMaterial,
  lampBulbMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.14, 0.24, 8),
    poleMat,
  );
  base.position.y = 0.12;
  g.add(base);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.068, 3.0, 8),
    poleMat,
  );
  pole.position.y = 1.72;
  pole.castShadow = true;
  g.add(pole);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.06, 0.06),
    poleMat,
  );
  arm.position.set(0.3, 3.16, 0);
  g.add(arm);

  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.08, 0.2),
    poleMat,
  );
  housing.position.set(0.58, 3.14, 0);
  g.add(housing);

  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.06, 0.16),
    lampBulbMat,
  );
  bulb.position.set(0.58, 3.08, 0);
  g.add(bulb);

  return g;
}

function buildBicycle(
  frameColor: string,
  wheelMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.4,
    metalness: 0.55,
  });

  for (const dir of [-0.36, 0.36]) {
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.032, 6, 14),
      wheelMat,
    );
    wheel.position.set(dir, 0.25, 0);
    g.add(wheel);
  }
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.045, 0.045),
    frameMat,
  );
  bar.position.set(0, 0.46, 0);
  g.add(bar);

  const seatPost = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.34, 0.045),
    frameMat,
  );
  seatPost.position.set(-0.18, 0.45, 0);
  seatPost.rotation.z = 0.2;
  g.add(seatPost);

  const handlePost = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.44, 0.045),
    frameMat,
  );
  handlePost.position.set(0.28, 0.52, 0);
  handlePost.rotation.z = -0.22;
  g.add(handlePost);

  const handleBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.04, 0.38),
    wheelMat,
  );
  handleBar.position.set(0.23, 0.72, 0);
  g.add(handleBar);

  return g;
}

export class CityEnvironment {
  public readonly root = new THREE.Group();

  private cityGroup = new THREE.Group();
  private northRowGroup = new THREE.Group();
  private westBlockGroup = new THREE.Group();
  private frontRightPropsGroup = new THREE.Group();
  private viaductGroup = new THREE.Group();
  private skylineGroup = new THREE.Group();
  private roadNetworkGroup = new THREE.Group();
  private trainGroup = new THREE.Group();

  private snowCaps: THREE.Mesh[] = [];
  private parkGrassMeshes: THREE.Mesh[] = [];
  private vehicles: VehicleState[] = [];
  private trafficLights: TrafficLightSet[] = [];
  private emissiveSigns: THREE.MeshStandardMaterial[] = [];

  private groundMat: THREE.MeshStandardMaterial;
  private parkGrassMat: THREE.MeshStandardMaterial;
  private asphaltMat: THREE.MeshStandardMaterial;
  private sidewalkMat: THREE.MeshStandardMaterial;
  private curbMat: THREE.MeshStandardMaterial;
  private lineWhiteMat: THREE.MeshStandardMaterial;
  private lineYellowMat: THREE.MeshStandardMaterial;
  private tactileMat: THREE.MeshStandardMaterial;
  private snowMat: THREE.MeshStandardMaterial;
  private poleMat: THREE.MeshStandardMaterial;
  private lampBulbMat: THREE.MeshStandardMaterial;
  private headlightMat: THREE.MeshStandardMaterial;
  private taillightMat: THREE.MeshStandardMaterial;
  private windowGlassMat: THREE.MeshStandardMaterial;
  private wheelMat: THREE.MeshStandardMaterial;
  private rimMat: THREE.MeshStandardMaterial;

  private textures: THREE.Texture[] = [];
  private materials: THREE.Material[] = [];
  private maxAnisotropy: number;

  private trainX = -18;
  private trainDir: 1 | -1 = 1;
  private lotHalfW = 4.1;
  private lotHalfD = 4.1;
  private northRoadZ = -8.2;
  private westRoadX = -8.2;
  private southRoadZ = 8.2;
  private eastRoadX = 8.2;
  private viaductZ = -17.6;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
    this.root.name = 'CityEnvironment';

    const asphaltTex = createAsphaltTexture(this.maxAnisotropy);
    asphaltTex.repeat.set(8, 2);
    const sidewalkTex = createSidewalkTexture(this.maxAnisotropy);
    sidewalkTex.repeat.set(6, 2);
    this.textures.push(asphaltTex, sidewalkTex);

    this.groundMat = new THREE.MeshStandardMaterial({
      color: '#5c6670',
      roughness: 0.94,
      metalness: 0.02,
    });
    this.parkGrassMat = new THREE.MeshStandardMaterial({
      color: '#6ca65b',
      roughness: 0.92,
      metalness: 0.0,
    });
    this.asphaltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphaltTex,
      roughness: 0.9,
      metalness: 0.04,
    });
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: sidewalkTex,
      roughness: 0.86,
      metalness: 0.03,
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      color: '#9aa0a8',
      roughness: 0.88,
      metalness: 0.05,
    });
    this.lineWhiteMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.lineYellowMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.tactileMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.65,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.snowMat = new THREE.MeshStandardMaterial({
      color: '#edf5ff',
      roughness: 0.56,
      metalness: 0.04,
    });
    this.poleMat = new THREE.MeshStandardMaterial({
      color: '#374151',
      roughness: 0.42,
      metalness: 0.68,
    });
    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: new THREE.Color('#fde68a'),
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: '#fef9c3',
      emissive: new THREE.Color('#fef08a'),
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    this.taillightMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: new THREE.Color('#dc2626'),
      emissiveIntensity: 1.0,
      roughness: 0.25,
    });
    this.windowGlassMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.16,
      metalness: 0.42,
    });
    this.wheelMat = new THREE.MeshStandardMaterial({
      color: '#181c24',
      roughness: 0.85,
      metalness: 0.08,
    });
    this.rimMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.3,
      metalness: 0.78,
    });

    this.materials.push(
      this.groundMat,
      this.parkGrassMat,
      this.asphaltMat,
      this.sidewalkMat,
      this.curbMat,
      this.lineWhiteMat,
      this.lineYellowMat,
      this.tactileMat,
      this.snowMat,
      this.poleMat,
      this.lampBulbMat,
      this.headlightMat,
      this.taillightMat,
      this.windowGlassMat,
      this.wheelMat,
      this.rimMat,
    );

    // Wide seamless outer urban ground fading into horizon fog
    const baseGround = new THREE.Mesh(
      new THREE.CircleGeometry(85, 48),
      this.groundMat,
    );
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.y = -0.36;
    baseGround.receiveShadow = true;
    this.root.add(baseGround);

    this.root.add(this.cityGroup);
    this.cityGroup.add(
      this.roadNetworkGroup,
      this.northRowGroup,
      this.westBlockGroup,
      this.frontRightPropsGroup,
      this.viaductGroup,
      this.skylineGroup,
    );

    this.buildSkyline();
    this.buildTrain();
    this.buildNorthLandmarks();
    this.buildWestBlock();
    this.buildVehicles();
    this.setHouseBounds(6, 6);
  }

  private buildSkyline() {
    // Distant metropolitan skyline rings using InstancedMesh for low draw calls
    const count = 24;
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const towerMat = new THREE.MeshStandardMaterial({
      color: '#7c8ea3',
      roughness: 0.76,
      metalness: 0.12,
    });
    const winStripGeo = new THREE.BoxGeometry(1.02, 0.75, 0.24);
    const winStripMat = new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: new THREE.Color('#fbbf24'),
      emissiveIntensity: 0.38,
      roughness: 0.32,
    });
    this.emissiveSigns.push(winStripMat);
    this.materials.push(towerMat, winStripMat);

    const towers = new THREE.InstancedMesh(towerGeo, towerMat, count);
    const strips = new THREE.InstancedMesh(winStripGeo, winStripMat, count);
    const palette = ['#7b8da0', '#8b9cad', '#6f8195', '#8293a4', '#94a3b8'];

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.18;
      // Leave extra breathing distance on +X/+Z so camera never sits near a tower
      const inFrontCone = ang > 0.25 && ang < 1.4;
      const dist = (inFrontCone ? 52 : 42) + (i % 4) * 5.8;
      const bw = 3.8 + (i % 3) * 1.5;
      const bd = 3.8 + ((i + 1) % 3) * 1.4;
      const bh = (inFrontCone ? 6.5 : 8.5) + ((i * 7) % 10.5);

      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      _v1.set(x, bh / 2 - 0.36, z);
      _quat.identity();
      _v2.set(bw, bh, bd);
      _mat4.compose(_v1, _quat, _v2);
      towers.setMatrixAt(i, _mat4);
      towers.setColorAt(i, _color.set(palette[i % palette.length]));

      _v1.set(x, bh * 0.56 - 0.36, z);
      _v2.set(bw * 1.01, bh * 0.62, bd * 0.42);
      _mat4.compose(_v1, _quat, _v2);
      strips.setMatrixAt(i, _mat4);
    }
    towers.instanceMatrix.needsUpdate = true;
    if (towers.instanceColor) towers.instanceColor.needsUpdate = true;
    towers.computeBoundingSphere();

    strips.instanceMatrix.needsUpdate = true;
    strips.computeBoundingSphere();

    this.skylineGroup.add(towers, strips);
  }

  private buildTrain() {
    const carTex = createSubwayCarTexture(this.maxAnisotropy);
    this.textures.push(carTex);

    const sideMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: carTex,
      roughness: 0.32,
      metalness: 0.48,
      emissive: new THREE.Color('#fef3c7'),
      emissiveMap: carTex,
      emissiveIntensity: 0.25,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.42,
      metalness: 0.55,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      color: '#059669',
      roughness: 0.35,
      metalness: 0.45,
    });
    const cabGlassMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.14,
      metalness: 0.6,
    });
    this.emissiveSigns.push(sideMat);
    this.materials.push(sideMat, roofMat, frontMat, cabGlassMat);

    // 3-car sleek Seoul Line-2 metro train
    const carLen = 5.4;
    const carGap = 0.22;
    for (let i = -1; i <= 1; i++) {
      const car = new THREE.Group();
      car.position.x = i * (carLen + carGap);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(carLen, 1.48, 1.42),
        [frontMat, frontMat, roofMat, roofMat, sideMat, sideMat],
      );
      body.position.y = 0.88;
      body.castShadow = true;
      car.add(body);

      // Roof AC pods
      for (const ax of [-1.4, 1.4]) {
        const ac = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 0.18, 0.92),
          roofMat,
        );
        ac.position.set(ax, 1.69, 0);
        car.add(ac);
      }

      // Pantograph on middle car
      if (i === 0) {
        const panto = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.08, 0.72),
          this.poleMat,
        );
        panto.position.set(0, 1.98, 0);
        car.add(panto);
        for (const sx of [-0.32, 0.32]) {
          const arm = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 0.36, 0.06),
            this.poleMat,
          );
          arm.position.set(sx, 1.8, 0);
          arm.rotation.z = sx * -0.8;
          car.add(arm);
        }
      }

      // Flexible bellows coupling between cars
      if (i < 1) {
        const bellows = new THREE.Mesh(
          new THREE.BoxGeometry(carGap + 0.08, 1.24, 1.12),
          this.wheelMat,
        );
        bellows.position.set(carLen / 2 + carGap / 2, 0.84, 0);
        car.add(bellows);
      }

      // Front/rear cab windshield & headlights
      if (i === 1 || i === -1) {
        const dir = i === 1 ? 1 : -1;
        const windshield = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.56, 1.12),
          cabGlassMat,
        );
        windshield.position.set(dir * (carLen / 2 + 0.01), 1.12, 0);
        car.add(windshield);

        for (const sz of [-0.42, 0.42]) {
          const lamp = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 0.14, 0.18),
            i === 1 ? this.headlightMat : this.taillightMat,
          );
          lamp.position.set(dir * (carLen / 2 + 0.015), 0.56, sz);
          car.add(lamp);
        }
      }

      this.trainGroup.add(car);
    }

    this.viaductGroup.add(this.trainGroup);
  }

  private buildNorthLandmarks() {
    // 1. 전철역 (Subway Station Entrance — 나혼자역 1번출구)
    const station = new THREE.Group();
    station.name = 'SubwayStation';
    station.position.set(-4.3, -0.22, 0.35);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#d6dce3',
      roughness: 0.82,
      metalness: 0.05,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.38,
      metalness: 0.72,
    });
    const greenMat = new THREE.MeshStandardMaterial({
      color: '#059669',
      roughness: 0.38,
      metalness: 0.25,
    });
    const canopyGlassMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.56,
    });
    const stationSignTex = createSignTexture(
      {
        title: '나혼자역 1번출구',
        subtitle: 'NAHONEJA STATION · LINE 2',
        badge: '2',
        bgColor: '#0f172a',
        fgColor: '#ffffff',
        accentColor: '#10b981',
        width: 512,
        height: 136,
      },
      this.maxAnisotropy,
    );
    const stationSignMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stationSignTex,
      emissive: new THREE.Color('#d1fae5'),
      emissiveMap: stationSignTex,
      emissiveIntensity: 0.38,
      roughness: 0.28,
    });
    this.textures.push(stationSignTex);
    this.emissiveSigns.push(stationSignMat);
    this.materials.push(concreteMat, steelMat, greenMat, canopyGlassMat, stationSignMat);

    // Side parapet walls framing the entrance stairs
    for (const sx of [-1.85, 1.85]) {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 1.15, 2.7),
        concreteMat,
      );
      wall.position.set(sx, 0.575, 0);
      wall.castShadow = true;
      station.add(wall);
    }

    // Back wall of subway entrance portal
    const portalBack = new THREE.Mesh(
      new THREE.BoxGeometry(3.94, 1.15, 0.26),
      concreteMat,
    );
    portalBack.position.set(0, 0.575, -1.35);
    station.add(portalBack);

    // Dark recessed stairwell opening + descending stairs
    const stairPit = new THREE.Mesh(
      new THREE.BoxGeometry(3.48, 0.06, 2.55),
      this.wheelMat,
    );
    stairPit.position.set(0, 0.02, 0.02);
    station.add(stairPit);

    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(3.38, 0.12, 0.36),
        concreteMat,
      );
      step.position.set(0, 0.05 + (3 - s) * 0.045, 0.9 - s * 0.42);
      station.add(step);
    }

    // Steel truss columns + arched glass canopy roof
    for (const sx of [-1.8, 1.8]) {
      for (const sz of [-1.15, 0, 1.15]) {
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 1.55, 8),
          steelMat,
        );
        col.position.set(sx, 1.65, sz);
        col.castShadow = true;
        station.add(col);
      }
    }

    const archCanopy = new THREE.Mesh(
      new THREE.CylinderGeometry(2.05, 2.05, 3.05, 18, 1, false, -Math.PI / 2, Math.PI),
      canopyGlassMat,
    );
    archCanopy.rotation.x = Math.PI / 2;
    archCanopy.scale.set(1.0, 1.0, 0.42);
    archCanopy.position.set(0, 2.28, 0);
    station.add(archCanopy);

    // Green Line-2 roof ribs
    for (const sz of [-1.2, -0.4, 0.4, 1.2]) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(2.06, 0.055, 6, 18, Math.PI),
        greenMat,
      );
      rib.scale.set(1.0, 0.42, 1.0);
      rib.position.set(0, 2.28, sz);
      station.add(rib);
    }

    // Curved winter snow blanket hugging the arched glass canopy
    const stationSnow = new THREE.Mesh(
      new THREE.CylinderGeometry(
        2.09,
        2.09,
        2.98,
        18,
        1,
        false,
        -Math.PI * 0.34,
        Math.PI * 0.68,
      ),
      this.snowMat,
    );
    stationSnow.rotation.x = Math.PI / 2;
    stationSnow.scale.set(1.0, 1.0, 0.425);
    stationSnow.position.set(0, 2.32, 0);
    stationSnow.visible = false;
    station.add(stationSnow);
    this.snowCaps.push(stationSnow);

    // Bold front signboard (facing +Z toward house!)
    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(3.75, 0.96, 0.24),
      steelMat,
    );
    signBox.position.set(0, 2.48, 1.48);
    signBox.castShadow = true;
    station.add(signBox);

    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(3.58, 0.84),
      stationSignMat,
    );
    signFace.position.set(0, 2.48, 1.61);
    station.add(signFace);

    // Iconic tall Line-2 green lollipop pylon sign next to exit
    const pylonPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 3.7, 10),
      steelMat,
    );
    pylonPole.position.set(2.45, 1.85, 1.15);
    pylonPole.castShadow = true;
    station.add(pylonPole);

    const pylonDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.16, 18),
      greenMat,
    );
    pylonDisc.rotation.x = Math.PI / 2;
    pylonDisc.position.set(2.45, 3.68, 1.15);
    station.add(pylonDisc);

    const pylonBadgeTex = createSignTexture(
      {
        title: '2',
        bgColor: '#059669',
        fgColor: '#ffffff',
        accentColor: '#10b981',
        width: 128,
        height: 128,
      },
      this.maxAnisotropy,
    );
    const pylonFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 18),
      new THREE.MeshBasicMaterial({ map: pylonBadgeTex }),
    );
    pylonFace.position.set(2.45, 3.68, 1.24);
    station.add(pylonFace);
    this.textures.push(pylonBadgeTex);

    this.northRowGroup.add(station);

    // 2. 24시 동네 마트 (Supermarket / Neighborhood Mart)
    const mart = new THREE.Group();
    mart.name = 'NeighborhoodMart';
    mart.position.set(4.5, -0.22, -1.6);

    const martWallMat = new THREE.MeshStandardMaterial({
      color: '#f3efe6',
      roughness: 0.78,
      metalness: 0.04,
    });
    const martTrimMat = new THREE.MeshStandardMaterial({
      color: '#1f2937',
      roughness: 0.48,
      metalness: 0.45,
    });
    const martGreenMat = new THREE.MeshStandardMaterial({
      color: '#16a34a',
      roughness: 0.55,
      metalness: 0.12,
    });
    const martAmberMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.52,
      metalness: 0.1,
    });
    const martStoreTex = createStorefrontTexture(
      '#15803d',
      ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#f97316', '#e2e8f0'],
      this.maxAnisotropy,
    );
    const martStoreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: martStoreTex,
      emissive: new THREE.Color('#fef3c7'),
      emissiveMap: martStoreTex,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const martSignTex = createSignTexture(
      {
        title: '24H 동네마트',
        subtitle: '신선식품 · 생필품 · 할인행사',
        bgColor: '#14532d',
        fgColor: '#fef9c3',
        accentColor: '#f59e0b',
        width: 512,
        height: 144,
      },
      this.maxAnisotropy,
    );
    const martSignMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: martSignTex,
      emissive: new THREE.Color('#fde68a'),
      emissiveMap: martSignTex,
      emissiveIntensity: 0.38,
      roughness: 0.26,
    });
    this.textures.push(martStoreTex, martSignTex);
    this.emissiveSigns.push(martStoreMat, martSignMat);
    this.materials.push(
      martWallMat,
      martTrimMat,
      martGreenMat,
      martAmberMat,
      martStoreMat,
      martSignMat,
    );

    // Main mart building box
    const martBody = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 3.8, 4.4),
      martWallMat,
    );
    martBody.position.y = 1.9;
    martBody.castShadow = true;
    martBody.receiveShadow = true;
    mart.add(martBody);

    // Rooftop parapet trim + AC box
    const martParapet = new THREE.Mesh(
      new THREE.BoxGeometry(7.05, 0.28, 4.65),
      martGreenMat,
    );
    martParapet.position.y = 3.86;
    mart.add(martParapet);

    const martSnow = new THREE.Mesh(
      new THREE.BoxGeometry(6.7, 0.14, 4.3),
      this.snowMat,
    );
    martSnow.position.y = 4.02;
    martSnow.visible = false;
    mart.add(martSnow);
    this.snowCaps.push(martSnow);

    // Lit wide glass storefront
    const storeFront = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.05),
      martStoreMat,
    );
    storeFront.position.set(0, 1.15, 2.22);
    mart.add(storeFront);

    // Striped awning canopy
    for (let i = 0; i < 8; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.16, 1.05),
        i % 2 === 0 ? martGreenMat : martAmberMat,
      );
      stripe.position.set(-2.66 + i * 0.76, 2.38, 2.66);
      stripe.rotation.x = 0.28;
      stripe.castShadow = true;
      mart.add(stripe);
    }

    // Glowing Korean signboard
    const martSignFrame = new THREE.Mesh(
      new THREE.BoxGeometry(6.1, 1.24, 0.26),
      martTrimMat,
    );
    martSignFrame.position.set(0, 3.22, 2.32);
    martSignFrame.castShadow = true;
    mart.add(martSignFrame);

    const martSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.86, 1.08),
      martSignMat,
    );
    martSign.position.set(0, 3.22, 2.46);
    mart.add(martSign);

    // Outside produce crates (apples, oranges, greens)
    const crateColors = ['#ef4444', '#f97316', '#22c55e'];
    for (let i = 0; i < 3; i++) {
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.56, 0.65),
        new THREE.MeshStandardMaterial({ color: '#785032', roughness: 0.85 }),
      );
      stand.position.set(-2.15 + i * 1.1, 0.28, 2.62);
      mart.add(stand);

      const produce = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.18, 0.54),
        new THREE.MeshStandardMaterial({
          color: crateColors[i],
          roughness: 0.65,
        }),
      );
      produce.position.set(-2.15 + i * 1.1, 0.64, 2.62);
      mart.add(produce);
    }

    // Outdoor beverage vending machine
    const vend = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 1.72, 0.64),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.36 }),
    );
    vend.position.set(2.55, 0.86, 2.62);
    vend.castShadow = true;
    mart.add(vend);

    const vendWindow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.85),
      martStoreMat,
    );
    vendWindow.position.set(2.55, 1.15, 2.95);
    mart.add(vendWindow);

    this.northRowGroup.add(mart);

    // 3. Flank Commercial Building (분식·편의점) right of the mart
    const cornerShop = new THREE.Group();
    cornerShop.position.set(11.4, -0.22, -1.5);
    const shopFacadeTex = createBuildingFacadeTexture(
      '#d8d3c8',
      '#fde68a',
      3,
      4,
      2,
      this.maxAnisotropy,
    );
    const shopSignTex = createSignTexture(
      {
        title: '행복분식 · 편의점',
        subtitle: '24H OPEN',
        bgColor: '#1e3a8a',
        fgColor: '#ffffff',
        accentColor: '#38bdf8',
        width: 384,
        height: 112,
      },
      this.maxAnisotropy,
    );
    const shopSignMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: shopSignTex,
      emissive: new THREE.Color('#bae6fd'),
      emissiveMap: shopSignTex,
      emissiveIntensity: 0.32,
      roughness: 0.3,
    });
    this.textures.push(shopFacadeTex, shopSignTex);
    this.emissiveSigns.push(shopSignMat);

    const shopBody = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 6.2, 4.6),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: shopFacadeTex,
        roughness: 0.78,
      }),
    );
    shopBody.position.y = 3.1;
    shopBody.castShadow = true;
    cornerShop.add(shopBody);

    const shopSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.0),
      shopSignMat,
    );
    shopSign.position.set(0, 2.65, 2.33);
    cornerShop.add(shopSign);

    const shopSnow = new THREE.Mesh(
      new THREE.BoxGeometry(5.1, 0.14, 4.5),
      this.snowMat,
    );
    shopSnow.position.y = 6.26;
    shopSnow.visible = false;
    cornerShop.add(shopSnow);
    this.snowCaps.push(shopSnow);
    this.northRowGroup.add(cornerShop);

    // 4. Far-left Apartment Building flanking the subway station (positioned cleanly clear of train)
    const northApt = new THREE.Group();
    northApt.position.set(-12.6, -0.22, -1.6);
    const aptTex = createBuildingFacadeTexture(
      '#cbd5e1',
      '#fef08a',
      4,
      5,
      5,
      this.maxAnisotropy,
    );
    this.textures.push(aptTex);
    const aptBody = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 5.4, 4.6),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: aptTex,
        roughness: 0.8,
      }),
    );
    aptBody.position.y = 2.7;
    aptBody.castShadow = true;
    northApt.add(aptBody);

    const aptSnow = new THREE.Mesh(
      new THREE.BoxGeometry(5.1, 0.16, 4.5),
      this.snowMat,
    );
    aptSnow.position.y = 5.46;
    aptSnow.visible = false;
    northApt.add(aptSnow);
    this.snowCaps.push(aptSnow);
    this.northRowGroup.add(northApt);
  }

  private buildWestBlock() {
    // 1. Corner Cafe & Bakery (커피 & 베이커리) facing +X toward the house
    const cafe = new THREE.Group();
    cafe.position.set(-0.2, -0.22, -4.4);
    const cafeWallMat = new THREE.MeshStandardMaterial({
      color: '#ebe2d3',
      roughness: 0.82,
    });
    const cafeWoodMat = new THREE.MeshStandardMaterial({
      color: '#6b442a',
      roughness: 0.72,
    });
    const cafeSignTex = createSignTexture(
      {
        title: '모닝카페 · 베이커리',
        subtitle: 'COFFEE & BREAD',
        bgColor: '#3f2617',
        fgColor: '#fef3c7',
        accentColor: '#d97706',
        width: 384,
        height: 112,
      },
      this.maxAnisotropy,
    );
    const cafeSignMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cafeSignTex,
      emissive: new THREE.Color('#fde68a'),
      emissiveMap: cafeSignTex,
      emissiveIntensity: 0.36,
      roughness: 0.28,
    });
    const cafeStoreTex = createStorefrontTexture(
      '#6b442a',
      ['#d97706', '#92400e', '#fef3c7', '#fbbf24', '#a16207'],
      this.maxAnisotropy,
    );
    const cafeStoreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cafeStoreTex,
      emissive: new THREE.Color('#fde68a'),
      emissiveMap: cafeStoreTex,
      emissiveIntensity: 0.34,
      roughness: 0.25,
    });
    this.textures.push(cafeSignTex, cafeStoreTex);
    this.emissiveSigns.push(cafeSignMat, cafeStoreMat);
    this.materials.push(cafeWallMat, cafeWoodMat, cafeSignMat, cafeStoreMat);

    const cafeBody = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 4.6, 5.2),
      cafeWallMat,
    );
    cafeBody.position.y = 2.3;
    cafeBody.castShadow = true;
    cafe.add(cafeBody);

    const cafeWindow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.85),
      cafeStoreMat,
    );
    cafeWindow.rotation.y = Math.PI / 2;
    cafeWindow.position.set(2.12, 1.1, 0);
    cafe.add(cafeWindow);

    const cafeAwning = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.16, 4.6),
      cafeWoodMat,
    );
    cafeAwning.position.set(2.48, 2.25, 0);
    cafeAwning.rotation.z = -0.28;
    cafe.add(cafeAwning);

    const cafeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.1, 0.96),
      cafeSignMat,
    );
    cafeSign.rotation.y = Math.PI / 2;
    cafeSign.position.set(2.13, 3.15, 0);
    cafe.add(cafeSign);

    const cafeSnow = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 0.14, 5.1),
      this.snowMat,
    );
    cafeSnow.position.y = 4.66;
    cafeSnow.visible = false;
    cafe.add(cafeSnow);
    this.snowCaps.push(cafeSnow);
    this.westBlockGroup.add(cafe);

    // 2. Korean Multi-story Villa / Officetel
    const villa = new THREE.Group();
    villa.position.set(-0.3, -0.22, 2.4);
    const villaTex = createBuildingFacadeTexture(
      '#d5b9a2',
      '#fde68a',
      3,
      5,
      7,
      this.maxAnisotropy,
    );
    this.textures.push(villaTex);
    const villaBody = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 6.8, 5.8),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: villaTex,
        roughness: 0.84,
      }),
    );
    villaBody.position.y = 3.4;
    villaBody.castShadow = true;
    villa.add(villaBody);

    // Rooftop water tank + parapet
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 }),
    );
    tank.position.set(-0.9, 7.35, -1.2);
    villa.add(tank);

    const villaSnow = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.14, 5.7),
      this.snowMat,
    );
    villaSnow.position.y = 6.86;
    villaSnow.visible = false;
    villa.add(villaSnow);
    this.snowCaps.push(villaSnow);
    this.westBlockGroup.add(villa);

    // 3. Cozy Neighborhood Pocket Park (동네 쉼터)
    const park = new THREE.Group();
    park.position.set(0.2, -0.22, 8.2);
    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.08, 4.2),
      this.parkGrassMat,
    );
    grass.position.y = 0.04;
    grass.receiveShadow = true;
    park.add(grass);
    this.parkGrassMeshes.push(grass);

    // Park bench
    const benchSeat = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.08, 1.65),
      cafeWoodMat,
    );
    benchSeat.position.set(0.85, 0.48, 0);
    park.add(benchSeat);
    const benchBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.46, 1.65),
      cafeWoodMat,
    );
    benchBack.position.set(0.6, 0.72, 0);
    park.add(benchBack);
    for (const lz of [-0.65, 0.65]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.08),
        this.poleMat,
      );
      leg.position.set(0.85, 0.25, lz);
      park.add(leg);
    }
    this.westBlockGroup.add(park);
  }

  private buildVehicles() {
    const specs: Array<{
      color: string;
      kind: 'sedan' | 'taxi' | 'van' | 'compact';
      axis: 'x' | 'z';
      dir: 1 | -1;
      laneOffset: number;
      startPos: number;
      speed: number;
    }> = [
      { color: '#f59e0b', kind: 'taxi', axis: 'x', dir: 1, laneOffset: 1.05, startPos: -10, speed: 5.2 },
      { color: '#f1f5f9', kind: 'van', axis: 'x', dir: -1, laneOffset: -1.05, startPos: 9, speed: 3.9 },
      { color: '#2dd4bf', kind: 'compact', axis: 'x', dir: 1, laneOffset: 1.05, startPos: 6, speed: 4.5 },
      { color: '#e07a5f', kind: 'sedan', axis: 'z', dir: 1, laneOffset: -1.05, startPos: -12, speed: 4.6 },
      { color: '#3b82f6', kind: 'compact', axis: 'z', dir: -1, laneOffset: 1.05, startPos: 11, speed: 4.2 },
    ];

    for (const sp of specs) {
      const group = buildCarGroup(
        sp.color,
        sp.kind,
        this.headlightMat,
        this.taillightMat,
        this.wheelMat,
        this.rimMat,
        this.windowGlassMat,
        this.snowCaps,
        this.snowMat,
      );
      if (sp.axis === 'x') {
        group.rotation.y = sp.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        group.rotation.y = sp.dir === 1 ? 0 : Math.PI;
      }
      this.cityGroup.add(group);
      this.vehicles.push({
        group,
        axis: sp.axis,
        dir: sp.dir,
        pos: sp.startPos,
        speed: sp.speed,
        laneOffset: sp.laneOffset,
        span: 24,
      });
    }
  }

  public setHouseBounds(gridW: number, gridD: number) {
    this.lotHalfW = gridW / 2 + 1.1;
    this.lotHalfD = gridD / 2 + 1.1;

    this.northRoadZ = -(this.lotHalfD + INNER_SIDEWALK + ROAD_W / 2);
    this.southRoadZ = this.lotHalfD + INNER_SIDEWALK + ROAD_W / 2;
    this.westRoadX = -(this.lotHalfW + INNER_SIDEWALK + ROAD_W / 2);
    this.eastRoadX = this.lotHalfW + INNER_SIDEWALK + ROAD_W / 2;
    this.viaductZ = this.northRoadZ - ROAD_W / 2 - OUTER_SIDEWALK - 6.6;

    this.rebuildRoadAndSidewalkNetwork();
    this.rebuildViaduct();
    this.rebuildStreetProps();

    // Reposition hero landmark rows right across the roads
    const northEdgeZ = this.northRoadZ - ROAD_W / 2 - OUTER_SIDEWALK;
    this.northRowGroup.position.set(0, 0, northEdgeZ);

    const westEdgeX = this.westRoadX - ROAD_W / 2 - OUTER_SIDEWALK;
    this.westBlockGroup.position.set(westEdgeX, 0, 0);

    for (const v of this.vehicles) {
      v.span = Math.max(24, Math.max(gridW, gridD) * 2.2 + 14);
    }
  }

  private rebuildRoadAndSidewalkNetwork() {
    while (this.roadNetworkGroup.children.length > 0) {
      this.roadNetworkGroup.remove(this.roadNetworkGroup.children[0]);
    }
    this.trafficLights = [];

    const roadLen = Math.max(66, this.eastRoadX * 2 + 44);
    const roadDepth = Math.max(66, this.southRoadZ * 2 + 44);

    // 1. East-West roads (North main & South secondary)
    for (const rz of [this.northRoadZ, this.southRoadZ]) {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(roadLen, 0.04, ROAD_W),
        this.asphaltMat,
      );
      road.position.set(0, -0.35, rz);
      road.receiveShadow = true;
      this.roadNetworkGroup.add(road);

      // Yellow double centerline
      for (const dy of [-0.09, 0.09]) {
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(roadLen, 0.09),
          this.lineYellowMat,
        );
        line.rotation.x = -Math.PI / 2;
        line.position.set(0, -0.312, rz + dy);
        this.roadNetworkGroup.add(line);
      }

      // White dashed lane dividers
      for (let x = -roadLen / 2 + 2; x < roadLen / 2 - 2; x += 3.8) {
        if (
          Math.abs(x - this.westRoadX) < ROAD_W * 0.85 ||
          Math.abs(x - this.eastRoadX) < ROAD_W * 0.85
        ) {
          continue;
        }
        for (const dz of [-1.85, 1.85]) {
          const edge = new THREE.Mesh(
            new THREE.PlaneGeometry(1.9, 0.08),
            this.lineWhiteMat,
          );
          edge.rotation.x = -Math.PI / 2;
          edge.position.set(x, -0.312, rz + dz);
          this.roadNetworkGroup.add(edge);
        }
      }
    }

    // 2. North-South roads (West main & East secondary)
    for (const rx of [this.westRoadX, this.eastRoadX]) {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_W, 0.04, roadDepth),
        this.asphaltMat,
      );
      road.position.set(rx, -0.349, 0);
      road.receiveShadow = true;
      this.roadNetworkGroup.add(road);

      for (const dx of [-0.09, 0.09]) {
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(0.09, roadDepth),
          this.lineYellowMat,
        );
        line.rotation.x = -Math.PI / 2;
        line.position.set(rx + dx, -0.311, 0);
        this.roadNetworkGroup.add(line);
      }
    }

    // 3. Raised inner sidewalk wrapping around the house lot (leaves room inside for the lot)
    const innerOuterW = (this.lotHalfW + INNER_SIDEWALK) * 2;
    const innerOuterD = (this.lotHalfD + INNER_SIDEWALK) * 2;
    const addSidewalkSlab = (x: number, z: number, w: number, d: number) => {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.14, d),
        this.sidewalkMat,
      );
      slab.position.set(x, -0.29, z);
      slab.receiveShadow = true;
      this.roadNetworkGroup.add(slab);
    };

    // North & South inner sidewalk bands
    addSidewalkSlab(0, -(this.lotHalfD + INNER_SIDEWALK / 2), innerOuterW, INNER_SIDEWALK);
    addSidewalkSlab(0, this.lotHalfD + INNER_SIDEWALK / 2, innerOuterW, INNER_SIDEWALK);
    // West & East inner sidewalk bands
    addSidewalkSlab(-(this.lotHalfW + INNER_SIDEWALK / 2), 0, INNER_SIDEWALK, this.lotHalfD * 2);
    addSidewalkSlab(this.lotHalfW + INNER_SIDEWALK / 2, 0, INNER_SIDEWALK, this.lotHalfD * 2);

    // Opposite sidewalks framing the North landmark row & West block
    const northOppZ = this.northRoadZ - ROAD_W / 2 - OUTER_SIDEWALK / 2;
    addSidewalkSlab(0, northOppZ, roadLen * 0.72, OUTER_SIDEWALK + 3.8);

    const westOppX = this.westRoadX - ROAD_W / 2 - OUTER_SIDEWALK / 2;
    addSidewalkSlab(westOppX, 0, OUTER_SIDEWALK + 3.8, roadDepth * 0.6);

    // Lawn yard apron between house slab and inner sidewalk
    const lawnW = this.lotHalfW * 2;
    const lawnD = this.lotHalfD * 2;
    const yardLawn = new THREE.Mesh(
      new THREE.PlaneGeometry(lawnW, lawnD),
      this.parkGrassMat,
    );
    yardLawn.rotation.x = -Math.PI / 2;
    yardLawn.position.y = -0.338;
    yardLawn.receiveShadow = true;
    this.roadNetworkGroup.add(yardLawn);

    // Crisp zebra crosswalks at the main intersections
    const addCrosswalk = (
      cx: number,
      cz: number,
      horizontal: boolean,
    ) => {
      const bars = 6;
      for (let i = 0; i < bars; i++) {
        const offset = -1.55 + i * 0.62;
        const stripe = new THREE.Mesh(
          new THREE.PlaneGeometry(horizontal ? 1.45 : 0.34, horizontal ? 0.34 : 1.45),
          this.lineWhiteMat,
        );
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(
          horizontal ? cx : cx + offset,
          -0.31,
          horizontal ? cz + offset : cz,
        );
        this.roadNetworkGroup.add(stripe);
      }

      // Yellow tactile paving blocks near crosswalk entrance
      const tactile = new THREE.Mesh(
        new THREE.PlaneGeometry(horizontal ? 0.42 : 3.2, horizontal ? 3.2 : 0.42),
        this.tactileMat,
      );
      tactile.rotation.x = -Math.PI / 2;
      tactile.position.set(
        horizontal ? cx + (cx < 0 ? 1.3 : -1.3) : cx,
        -0.214,
        horizontal ? cz : cz + (cz < 0 ? 1.3 : -1.3),
      );
      this.roadNetworkGroup.add(tactile);
    };

    // North-West main 4-way intersection crosswalks (prominent behind house!)
    addCrosswalk(this.westRoadX, this.northRoadZ - ROAD_W / 2 - 0.15, false);
    addCrosswalk(this.westRoadX, this.northRoadZ + ROAD_W / 2 + 0.15, false);
    addCrosswalk(this.westRoadX - ROAD_W / 2 - 0.15, this.northRoadZ, true);
    addCrosswalk(this.westRoadX + ROAD_W / 2 + 0.15, this.northRoadZ, true);

    // Mid-block crosswalk directly between house sidewalk & subway/mart
    addCrosswalk(0.2, this.northRoadZ, false);

    // North-East corner crosswalk
    addCrosswalk(this.eastRoadX - ROAD_W / 2 - 0.15, this.northRoadZ, true);

    // Traffic lights at the main NW intersection
    const addTrafficLight = (x: number, z: number, rotY: number, phaseOffset: number) => {
      const g = new THREE.Group();
      g.position.set(x, -0.22, z);
      g.rotation.y = rotY;

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 3.3, 8),
        this.poleMat,
      );
      pole.position.y = 1.65;
      g.add(pole);

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.88, 0.24),
        this.wheelMat,
      );
      box.position.set(0, 3.05, 0.14);
      g.add(box);

      const redMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: new THREE.Color('#dc2626'),
        emissiveIntensity: 0.2,
      });
      const yellowMat = new THREE.MeshStandardMaterial({
        color: '#eab308',
        emissive: new THREE.Color('#ca8a04'),
        emissiveIntensity: 0.2,
      });
      const greenMat = new THREE.MeshStandardMaterial({
        color: '#22c55e',
        emissive: new THREE.Color('#16a34a'),
        emissiveIntensity: 1.4,
      });

      const lensGeo = new THREE.CircleGeometry(0.095, 12);
      const rLens = new THREE.Mesh(lensGeo, redMat);
      rLens.position.set(0, 3.32, 0.27);
      const yLens = new THREE.Mesh(lensGeo, yellowMat);
      yLens.position.set(0, 3.05, 0.27);
      const gLens = new THREE.Mesh(lensGeo, greenMat);
      gLens.position.set(0, 2.78, 0.27);
      g.add(rLens, yLens, gLens);

      this.roadNetworkGroup.add(g);
      this.trafficLights.push({ redMat, yellowMat, greenMat, phaseOffset });
    };

    addTrafficLight(
      this.westRoadX + ROAD_W / 2 + 0.45,
      this.northRoadZ + ROAD_W / 2 + 0.45,
      -Math.PI / 2,
      0,
    );
    addTrafficLight(
      this.westRoadX - ROAD_W / 2 - 0.45,
      this.northRoadZ - ROAD_W / 2 - 0.45,
      Math.PI / 2,
      Math.PI,
    );
  }

  private rebuildViaduct() {
    while (this.viaductGroup.children.length > 0) {
      this.viaductGroup.remove(this.viaductGroup.children[0]);
    }

    const deckY = 4.65;
    const len = 58;
    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#aeb6bf',
      roughness: 0.86,
      metalness: 0.06,
    });
    const steelRailMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.36,
      metalness: 0.78,
    });

    // Main concrete viaduct girder deck
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.56, 3.4),
      concreteMat,
    );
    deck.position.set(0, deckY, this.viaductZ);
    deck.receiveShadow = true;
    deck.castShadow = true;
    this.viaductGroup.add(deck);

    // Side safety parapets
    for (const sz of [-1.62, 1.62]) {
      const parapet = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.58, 0.18),
        concreteMat,
      );
      parapet.position.set(0, deckY + 0.52, this.viaductZ + sz);
      this.viaductGroup.add(parapet);
    }

    // Twin steel rails
    for (const rz of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.1, 0.1),
        steelRailMat,
      );
      rail.position.set(0, deckY + 0.33, this.viaductZ + rz);
      this.viaductGroup.add(rail);
    }

    // T-piers down to ground & overhead catenary gantry frames
    for (let x = -22; x <= 22; x += 8.8) {
      const pier = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.56, deckY + 0.25, 10),
        concreteMat,
      );
      pier.position.set(x, (deckY - 0.35) / 2 - 0.18, this.viaductZ);
      pier.castShadow = true;
      this.viaductGroup.add(pier);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.42, 3.6),
        concreteMat,
      );
      cap.position.set(x, deckY - 0.42, this.viaductZ);
      this.viaductGroup.add(cap);

      // Catenary steel portal arch
      for (const sz of [-1.58, 1.58]) {
        const mast = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 2.5, 0.14),
          steelRailMat,
        );
        mast.position.set(x, deckY + 1.55, this.viaductZ + sz);
        this.viaductGroup.add(mast);
      }
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 3.3),
        steelRailMat,
      );
      beam.position.set(x, deckY + 2.75, this.viaductZ);
      this.viaductGroup.add(beam);
    }

    // Re-attach moving subway train right on the track
    this.trainGroup.position.set(this.trainX, deckY + 0.26, this.viaductZ);
    this.viaductGroup.add(this.trainGroup);
  }

  private rebuildStreetProps() {
    while (this.frontRightPropsGroup.children.length > 0) {
      this.frontRightPropsGroup.remove(this.frontRightPropsGroup.children[0]);
    }

    const northEdgeZ = -(this.lotHalfD + 0.72);
    const southEdgeZ = this.lotHalfD + 0.72;
    const westEdgeX = -(this.lotHalfW + 0.72);
    const eastEdgeX = this.lotHalfW + 0.72;

    // 1. Streetlamps along the outer perimeter sidewalks (keep +X/+Z foreground sightline clear!)
    const lampSpots: Array<[number, number, number]> = [
      [-this.lotHalfW + 0.6, northEdgeZ, -Math.PI / 2],
      [this.lotHalfW - 0.6, northEdgeZ, -Math.PI / 2],
      [westEdgeX, -this.lotHalfD + 1.2, Math.PI],
      [westEdgeX, this.lotHalfD - 1.2, Math.PI],
      [eastEdgeX, -this.lotHalfD + 1.4, 0],
      [-this.lotHalfW + 0.2, southEdgeZ, Math.PI / 2],
      [-0.9, this.northRoadZ - ROAD_W / 2 - 0.65, Math.PI / 2],
    ];
    for (const [lx, lz, rot] of lampSpots) {
      const lamp = buildStreetLamp(this.poleMat, this.lampBulbMat);
      lamp.position.set(lx, -0.22, lz);
      lamp.rotation.y = rot;
      this.frontRightPropsGroup.add(lamp);
    }

    // 2. Bus stop shelter along north inner sidewalk (right behind house)
    const busStop = new THREE.Group();
    busStop.position.set(1.6, -0.22, northEdgeZ - 0.45);
    const busRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.1, 1.05),
      this.poleMat,
    );
    busRoof.position.y = 2.05;
    busStop.add(busRoof);
    const busGlass = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.5, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        roughness: 0.12,
        transparent: true,
        opacity: 0.48,
      }),
    );
    busGlass.position.set(0, 1.15, -0.45);
    busStop.add(busGlass);
    for (const bx of [-1.08, 1.08]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 2.0, 0.08),
        this.poleMat,
      );
      post.position.set(bx, 1.0, -0.45);
      busStop.add(post);
    }
    const busBench = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.08, 0.36),
      new THREE.MeshStandardMaterial({ color: '#9a6b3e', roughness: 0.78 }),
    );
    busBench.position.set(0, 0.45, -0.18);
    busStop.add(busBench);

    const busSignTex = createSignTexture(
      {
        title: '버스',
        subtitle: '272 · 420',
        bgColor: '#1d4ed8',
        fgColor: '#ffffff',
        accentColor: '#60a5fa',
        width: 128,
        height: 128,
      },
      this.maxAnisotropy,
    );
    this.textures.push(busSignTex);
    const busPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 2.25, 8),
      this.poleMat,
    );
    busPole.position.set(1.52, 1.12, 0.12);
    busStop.add(busPole);
    const busSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.46, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: busSignTex,
        roughness: 0.3,
      }),
    );
    busSign.position.set(1.52, 2.15, 0.12);
    busStop.add(busSign);
    this.frontRightPropsGroup.add(busStop);

    // 3. Red cylindrical Korean postbox (우체통) on front-left corner
    const postbox = new THREE.Group();
    postbox.position.set(westEdgeX - 0.3, -0.22, southEdgeZ - 0.1);
    const pbBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.92, 0.42),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }),
    );
    pbBody.position.y = 0.68;
    pbBody.castShadow = true;
    postbox.add(pbBody);
    const pbBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.24, 0.46),
      this.poleMat,
    );
    pbBase.position.y = 0.12;
    postbox.add(pbBase);
    const pbCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.48, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }),
    );
    pbCap.rotation.z = Math.PI / 2;
    pbCap.rotation.y = Math.PI / 2;
    pbCap.position.set(0, 1.14, 0);
    postbox.add(pbCap);
    this.frontRightPropsGroup.add(postbox);

    // 4. Bicycle rack with 2 bicycles along west sidewalk
    const bikeColors = ['#2563eb', '#f59e0b'];
    for (let i = 0; i < 2; i++) {
      const bike = buildBicycle(bikeColors[i], this.wheelMat);
      bike.position.set(westEdgeX - 0.25, -0.22, -0.9 + i * 0.65);
      bike.rotation.y = Math.PI / 2;
      this.frontRightPropsGroup.add(bike);
    }

    // 5. Recycling bins next to north-west sidewalk corner
    const binColors = ['#2563eb', '#16a34a', '#f59e0b'];
    for (let i = 0; i < 3; i++) {
      const bin = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.68, 0.36),
        new THREE.MeshStandardMaterial({ color: binColors[i], roughness: 0.55 }),
      );
      bin.position.set(-this.lotHalfW + 1.35 + i * 0.46, 0.12, northEdgeZ - 0.35);
      bin.castShadow = true;
      this.frontRightPropsGroup.add(bin);
    }

    // 6. Safety bollards along crosswalk curb corners
    const bollardSpots: Array<[number, number]> = [
      [-1.1, northEdgeZ - 0.65],
      [1.1, northEdgeZ - 0.65],
      [westEdgeX - 0.65, northEdgeZ - 0.65],
      [westEdgeX - 0.65, southEdgeZ + 0.65],
      [eastEdgeX + 0.65, southEdgeZ + 0.65],
    ];
    const bollardGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8);
    for (const [bx, bz] of bollardSpots) {
      const b = new THREE.Mesh(bollardGeo, this.poleMat);
      b.position.set(bx, 0.1, bz);
      this.frontRightPropsGroup.add(b);
    }
  }

  public setEnvironment(season: Season, weather: WeatherKind) {
    const showSnow = season === 'winter';
    for (const cap of this.snowCaps) {
      cap.visible = showSnow;
    }

    const sSpec = getSeasonSpec(season);
    this.parkGrassMat.color.set(sSpec.groundColor);
    const wSpec = getWeatherSpec(weather);

    // Gently darken urban base ground in storm weather / frost in winter
    if (season === 'winter') {
      this.groundMat.color.set('#b8c7d6');
    } else if (wSpec.isDisaster) {
      this.groundMat.color.set('#384048');
    } else {
      this.groundMat.color.set('#5c6670');
    }
  }

  public update(dt: number, elapsedSec: number, season: Season, weather: WeatherKind) {
    const wSpec = getWeatherSpec(weather);
    const duskBoost =
      wSpec.skyDarken > 0 ? 1 + wSpec.skyDarken * 1.9 : season === 'winter' ? 1.2 : 1.0;

    // 1. Glow intensity boost for streetlamps, store signs, headlights during storms
    this.lampBulbMat.emissiveIntensity = 0.85 * duskBoost;
    this.headlightMat.emissiveIntensity = 1.15 * duskBoost;
    for (const sm of this.emissiveSigns) {
      sm.emissiveIntensity = 0.34 * duskBoost;
    }

    // 2. Animated street vehicles looping cleanly along road lanes
    for (const v of this.vehicles) {
      v.pos += v.dir * v.speed * dt;
      if (v.pos > v.span) v.pos = -v.span;
      if (v.pos < -v.span) v.pos = v.span;

      if (v.axis === 'x') {
        v.group.position.set(v.pos, -0.33, this.northRoadZ + v.laneOffset);
      } else {
        v.group.position.set(this.westRoadX + v.laneOffset, -0.33, v.pos);
      }
    }

    // 3. Animated 3-car elevated subway train gliding smoothly across viaduct
    const trainSpan = 34;
    this.trainX += this.trainDir * 7.8 * dt;
    if (this.trainX > trainSpan) {
      this.trainX = -trainSpan;
    }
    this.trainGroup.position.x = this.trainX;

    // 4. Cycling traffic light lenses (red -> green -> yellow)
    for (const tl of this.trafficLights) {
      const cycle = (elapsedSec * 0.45 + tl.phaseOffset) % (Math.PI * 2);
      const isGreen = cycle < Math.PI * 0.85;
      const isYellow = cycle >= Math.PI * 0.85 && cycle < Math.PI;
      const isRed = cycle >= Math.PI;
      tl.greenMat.emissiveIntensity = isGreen ? 1.6 : 0.1;
      tl.yellowMat.emissiveIntensity = isYellow ? 1.6 : 0.1;
      tl.redMat.emissiveIntensity = isRed ? 1.6 : 0.1;
    }
  }

  public dispose() {
    for (const t of this.textures) t.dispose();
    for (const m of this.materials) m.dispose();
  }
}
