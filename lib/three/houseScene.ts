import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getHouseStep, getTierSpec, getWorkoutSpec } from '../game/catalog';
import { canPlaceFurniture, getOrientedFootprint } from '../game/engine';
import {
  CharacterProfile,
  GameScreenState,
  GameState,
  InteractionMode,
  PlacedFurniture,
  TroubleEvent,
  WorkoutKind,
} from '../game/types';
import {
  CharacterPoseKind,
  CharacterRig,
  createCharacterModel,
} from './characterModel';
import { BuiltFurnitureModel, buildFurnitureModel } from './furnitureModels';
import { OutdoorEnvironment } from './outdoorEnvironment';
import {
  TvScreenController,
  createContactShadowTexture,
  createFloorTexture,
  createRugTexture,
  createTvScreenController,
} from './textures';
import { BuiltTroubleProp, buildTroubleProp } from './troubleModels';

// Pre-allocated scratch math helpers (Zero GC inside tick loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export type CameraPreset = 'default' | 'closeup' | 'top';

export interface SceneCallbacks {
  onTroubleSolved: () => void;
  onHouseRepaired: () => void;
  onWorkoutCompleted: (kind: WorkoutKind) => void;
  onPassiveCozyTick: () => void;
  onSelectFurniture: (id: string | null) => void;
  onMoveFurniture: (
    id: string,
    gx: number,
    gz: number,
    rotation: 0 | 1 | 2 | 3,
  ) => void;
  onInteractionChange: (
    mode: InteractionMode,
    label: string,
    fixProgress: number,
  ) => void;
  onFloatingMarker: (
    troubleScreen: { x: number; y: number; visible: boolean } | null,
  ) => void;
  onPlaySound: (
    kind:
      | 'step'
      | 'sit'
      | 'tv'
      | 'fixTick'
      | 'error'
      | 'thunder'
      | 'repairHit'
      | 'workoutRep',
    arg?: number,
  ) => void;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class HomeSimScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private callbacks: SceneCallbacks;
  private gameState: GameState;
  private screenState: GameScreenState = 'title';
  private placementMode = false;
  private selectedFurnitureId: string | null = null;

  private houseGroup = new THREE.Group();
  private furnitureGroup = new THREE.Group();
  private gridHelperGroup = new THREE.Group();
  private placementHighlight: THREE.Mesh;
  private floorMesh: THREE.Mesh | null = null;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private interiorLight: THREE.PointLight;
  private windowGlassMat: THREE.MeshStandardMaterial | null = null;
  private outdoorEnv: OutdoorEnvironment;

  private damageGroup = new THREE.Group();
  private minorDamageMeshes: THREE.Object3D[] = [];
  private severeDamageMeshes: THREE.Object3D[] = [];
  private repairBeacon: THREE.Mesh | null = null;
  private repairHitProxy: THREE.Mesh | null = null;
  private repairSpotLocal = new THREE.Vector3(-2, 0, 0);

  private furnitureModels = new Map<string, BuiltFurnitureModel>();
  private interactables: THREE.Object3D[] = [];
  private troubleProp: BuiltTroubleProp | null = null;
  private activeTroubleId: string | null = null;

  private character: CharacterRig;
  private charPos = new THREE.Vector3(1.5, 0, 1.7);
  private charYaw = -Math.PI * 0.75;
  private walkTarget: THREE.Vector3 | null = null;
  private walkDistAccum = 0;
  private stepSoundCooldown = 0;
  private lastCharProfileKey = '';
  private previewPose: CharacterPoseKind = 'idle';
  private showcaseMode = false;
  private workoutMat: THREE.Group;

  private interactionMode: InteractionMode = 'idle';
  private sittingOnId: string | null = null;
  private tvOn = false;
  private cozyTickTimer = 0;
  private fixingActive = false;
  private fixElapsed = 0;
  private repairingActive = false;
  private repairElapsed = 0;
  private activeWorkoutKind: WorkoutKind | null = null;
  private workoutElapsed = 0;
  private cameraTrauma = 0;
  private pendingAction:
    | { type: 'sit'; furnitureId: string }
    | { type: 'tv'; furnitureId: string }
    | { type: 'fix' }
    | { type: 'repair' }
    | { type: 'workout'; kind: WorkoutKind }
    | null = null;

  private tvScreenCtrl: TvScreenController;
  private shadowTex: THREE.CanvasTexture;

  // Pooled particle system (48 instances)
  private particleMesh: THREE.InstancedMesh;
  private particles: BurstParticle[] = [];
  private particleCursor = 0;

  private keysHeld = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hoverGrid: { gx: number; gz: number } | null = null;
  private lastHoverRaycastMs = 0;
  private lastHudSyncMs = 0;

  private desiredCamPos = new THREE.Vector3(7.5, 6.2, 8.2);
  private desiredCamTarget = new THREE.Vector3(0, 0.7, 0);
  private camTransitionActive = false;
  private currentHouseStepBuilt = -1;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsedSec = 0;

  constructor(
    container: HTMLElement,
    initialState: GameState,
    callbacks: SceneCallbacks,
  ) {
    this.container = container;
    this.gameState = initialState;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy() || 1,
    );

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);
    this.camera.position.set(7.5, 6.2, 8.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 20;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.target.set(0, 0.7, 0);
    this.controls.addEventListener('start', () => {
      this.camTransitionActive = false;
    });

    // 3-point warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight('#c4dcf5', '#4a3d33', 0.75);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#fff1d9', 1.65);
    this.dirLight.position.set(7, 11, 6);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 32;
    this.dirLight.shadow.camera.left = -9;
    this.dirLight.shadow.camera.right = 9;
    this.dirLight.shadow.camera.top = 9;
    this.dirLight.shadow.camera.bottom = -9;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    const rimLight = new THREE.DirectionalLight('#9ec5ff', 0.45);
    rimLight.position.set(-7, 5, -6);
    this.scene.add(rimLight);

    this.interiorLight = new THREE.PointLight('#ffdca8', 0.9, 14, 1.5);
    this.interiorLight.position.set(0, 2.4, 0);
    this.scene.add(this.interiorLight);

    this.outdoorEnv = new OutdoorEnvironment();
    this.scene.add(this.outdoorEnv.root);

    this.tvScreenCtrl = createTvScreenController(this.maxAnisotropy);
    this.shadowTex = createContactShadowTexture();

    this.scene.add(this.houseGroup);
    this.scene.add(this.damageGroup);
    this.scene.add(this.furnitureGroup);
    this.scene.add(this.gridHelperGroup);
    this.gridHelperGroup.visible = false;

    this.placementHighlight = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: '#22c55e',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    this.placementHighlight.rotation.x = -Math.PI / 2;
    this.placementHighlight.position.y = 0.035;
    this.placementHighlight.visible = false;
    this.scene.add(this.placementHighlight);

    this.character = createCharacterModel(
      this.shadowTex,
      initialState.character,
    );
    this.character.root.position.copy(this.charPos);
    this.scene.add(this.character.root);

    // Rolled-out sleek yoga mat prop for home training (hidden when not training)
    this.workoutMat = new THREE.Group();
    const matBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.022, 1.92),
      new THREE.MeshStandardMaterial({
        color: '#0f766e',
        roughness: 0.88,
        metalness: 0.02,
      }),
    );
    matBase.position.y = 0.026;
    matBase.receiveShadow = true;
    this.workoutMat.add(matBase);

    const matBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.016, 1.96),
      new THREE.MeshStandardMaterial({
        color: '#115e59',
        roughness: 0.9,
        metalness: 0.02,
      }),
    );
    matBorder.position.y = 0.022;
    this.workoutMat.add(matBorder);

    const matRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.92, 14),
      new THREE.MeshStandardMaterial({
        color: '#14b8a6',
        roughness: 0.82,
        metalness: 0.04,
      }),
    );
    matRoll.rotation.z = Math.PI / 2;
    matRoll.position.set(0, 0.072, -0.94);
    matRoll.castShadow = true;
    this.workoutMat.add(matRoll);

    this.workoutMat.visible = false;
    this.scene.add(this.workoutMat);

    // Pooled InstancedMesh particles (48)
    const pGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const pMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.3,
      metalness: 0.2,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.35,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, 48);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < 48; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.set('#fbbf24'));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this.syncState(initialState);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.updateSimulation(0.016, performance.now());
    this.renderer.render(this.scene, this.camera);
    this.startLoop();
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onWindowBlur = () => {
    this.keysHeld.clear();
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keysHeld.clear();
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.screenState !== 'playing') return;
    this.keysHeld.add(e.code);

    if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      // Cancel sit/walk target when manually driving
      this.walkTarget = null;
      this.pendingAction = null;
      if (
        this.interactionMode === 'sitting' ||
        this.interactionMode === 'watching_tv'
      ) {
        this.interactionMode = 'idle';
        this.sittingOnId = null;
        this.callbacks.onInteractionChange('idle', '', 0);
      }
    }

    if (e.code === 'KeyE' || e.code === 'Space') {
      if (this.gameState.activeTrouble && !this.placementMode) {
        e.preventDefault();
        this.commandFixActiveTrouble();
      }
    }

    if (e.code === 'KeyF' && !this.placementMode) {
      if (this.gameState.houseDurability < 100) {
        e.preventDefault();
        this.commandRepairHouse();
      }
    }

    if (e.code === 'KeyT' && !this.placementMode) {
      e.preventDefault();
      this.commandStartWorkout('squat');
    }

    if (e.code === 'KeyR' && this.placementMode && this.selectedFurnitureId) {
      e.preventDefault();
      this.rotateSelectedFurniture();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerMove = (e: PointerEvent) => {
    if (this.screenState !== 'playing') return;
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 40) return;
    this.lastHoverRaycastMs = now;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.placementMode && this.selectedFurnitureId && this.floorMesh) {
      const hits = this.raycaster.intersectObject(this.floorMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        const item = this.gameState.furniture.find(
          (f) => f.id === this.selectedFurnitureId,
        );
        if (item) {
          const house = getHouseStep(this.gameState.houseStep);
          const { w, d } = getOrientedFootprint(
            item.category,
            item.tier,
            item.rotation,
          );
          const gx = Math.max(
            0,
            Math.min(house.gridW - w, Math.round(pt.x + house.gridW / 2 - w / 2)),
          );
          const gz = Math.max(
            0,
            Math.min(house.gridD - d, Math.round(pt.z + house.gridD / 2 - d / 2)),
          );
          this.hoverGrid = { gx, gz };
          this.updatePlacementHighlight(item, gx, gz);
          this.renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }
      this.placementHighlight.visible = false;
      this.renderer.domElement.style.cursor = 'default';
      return;
    }

    const hits = this.raycaster.intersectObjects(this.interactables, false);
    this.renderer.domElement.style.cursor =
      hits.length > 0 ? 'pointer' : 'default';
  };

  private pointerDownPos = { x: 0, y: 0 };

  private onPointerDown = (e: PointerEvent) => {
    if (this.screenState !== 'playing' || e.button !== 0) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };

    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointerup', onUp);
      const dx = upEvent.clientX - this.pointerDownPos.x;
      const dy = upEvent.clientY - this.pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return; // Was camera drag, ignore click
      this.handleCanvasClick(upEvent);
    };
    window.addEventListener('pointerup', onUp);
  };

  private handleCanvasClick(e: PointerEvent) {
    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.placementMode) {
      // Check if clicking a furniture piece first
      const furnHits = this.raycaster.intersectObjects(
        this.interactables.filter((o) => o.userData.kind === 'furniture'),
        false,
      );
      if (furnHits.length > 0 && !this.selectedFurnitureId) {
        const fid = furnHits[0].object.userData.furnitureId as string;
        this.setSelectedFurniture(fid);
        this.callbacks.onSelectFurniture(fid);
        return;
      }

      if (this.selectedFurnitureId && this.floorMesh) {
        const floorHits = this.raycaster.intersectObject(this.floorMesh, false);
        if (floorHits.length > 0) {
          const item = this.gameState.furniture.find(
            (f) => f.id === this.selectedFurnitureId,
          );
          if (item) {
            const house = getHouseStep(this.gameState.houseStep);
            const { w, d } = getOrientedFootprint(
              item.category,
              item.tier,
              item.rotation,
            );
            const pt = floorHits[0].point;
            const gx = Math.max(
              0,
              Math.min(
                house.gridW - w,
                Math.round(pt.x + house.gridW / 2 - w / 2),
              ),
            );
            const gz = Math.max(
              0,
              Math.min(
                house.gridD - d,
                Math.round(pt.z + house.gridD / 2 - d / 2),
              ),
            );
            if (
              canPlaceFurniture(this.gameState.houseStep, this.gameState.furniture, {
                id: item.id,
                category: item.category,
                tier: item.tier,
                gx,
                gz,
                rotation: item.rotation,
              })
            ) {
              this.callbacks.onMoveFurniture(item.id, gx, gz, item.rotation);
              this.spawnBurst(pt.x, 0.25, pt.z, '#38bdf8', 10);
              return;
            } else {
              this.callbacks.onPlaySound('error');
              return;
            }
          }
        }
      }

      if (furnHits.length > 0) {
        const fid = furnHits[0].object.userData.furnitureId as string;
        this.setSelectedFurniture(fid);
        this.callbacks.onSelectFurniture(fid);
      }
      return;
    }

    // Normal Play Mode: check interactables (troubles, house repair spot, & furniture)
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    if (hits.length > 0) {
      const hit = hits[0].object;
      if (hit.userData.kind === 'trouble') {
        this.commandFixActiveTrouble();
        return;
      }
      if (hit.userData.kind === 'repair') {
        this.commandRepairHouse();
        return;
      }
      if (hit.userData.kind === 'furniture') {
        const fid = hit.userData.furnitureId as string;
        this.interactWithFurniture(fid);
        return;
      }
    }

    // Click on floor -> walk to spot
    if (this.floorMesh) {
      const floorHits = this.raycaster.intersectObject(this.floorMesh, false);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        this.interactionMode = 'idle';
        this.sittingOnId = null;
        this.pendingAction = null;
        this.fixingActive = false;
        this.repairingActive = false;
        this.activeWorkoutKind = null;
        this.workoutMat.visible = false;
        this.walkTarget = new THREE.Vector3(pt.x, 0, pt.z);
        this.callbacks.onInteractionChange('idle', '', 0);
      }
    }
  }

  private updatePlacementHighlight(
    item: PlacedFurniture,
    gx: number,
    gz: number,
  ) {
    const house = getHouseStep(this.gameState.houseStep);
    const { w, d } = getOrientedFootprint(
      item.category,
      item.tier,
      item.rotation,
    );
    const valid = canPlaceFurniture(
      this.gameState.houseStep,
      this.gameState.furniture,
      {
        id: item.id,
        category: item.category,
        tier: item.tier,
        gx,
        gz,
        rotation: item.rotation,
      },
    );
    this.placementHighlight.scale.set(w * 0.94, d * 0.94, 1);
    this.placementHighlight.position.set(
      -house.gridW / 2 + gx + w / 2,
      0.035,
      -house.gridD / 2 + gz + d / 2,
    );
    const mat = this.placementHighlight.material as THREE.MeshBasicMaterial;
    mat.color.set(valid ? '#22c55e' : '#ef4444');
    this.placementHighlight.visible = true;
  }

  public setScreenState(state: GameScreenState) {
    this.screenState = state;
    if (state === 'playing') {
      this.setCameraPreset('default');
    }
  }

  public setPlacementMode(enabled: boolean, selectedId: string | null = null) {
    this.placementMode = enabled;
    this.gridHelperGroup.visible = enabled;
    this.setSelectedFurniture(selectedId);
    if (!enabled) {
      this.placementHighlight.visible = false;
    }
  }

  public setSelectedFurniture(id: string | null) {
    this.selectedFurnitureId = id;
    if (!id || !this.placementMode) {
      this.placementHighlight.visible = false;
      return;
    }
    const item = this.gameState.furniture.find((f) => f.id === id);
    if (item) {
      this.updatePlacementHighlight(item, item.gx, item.gz);
    }
  }

  public rotateSelectedFurniture() {
    if (!this.selectedFurnitureId) return;
    const item = this.gameState.furniture.find(
      (f) => f.id === this.selectedFurnitureId,
    );
    if (!item) return;

    const nextRot = ((item.rotation + 1) % 4) as 0 | 1 | 2 | 3;
    if (
      canPlaceFurniture(this.gameState.houseStep, this.gameState.furniture, {
        id: item.id,
        category: item.category,
        tier: item.tier,
        gx: item.gx,
        gz: item.gz,
        rotation: nextRot,
      })
    ) {
      this.callbacks.onMoveFurniture(item.id, item.gx, item.gz, nextRot);
    } else {
      this.callbacks.onPlaySound('error');
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    const house = getHouseStep(this.gameState.houseStep);
    const span = Math.max(house.gridW, house.gridD);
    if (preset === 'default') {
      this.desiredCamPos.set(span * 0.92, span * 0.78, span * 1.02);
      this.desiredCamTarget.set(0, 0.7, 0);
    } else if (preset === 'closeup') {
      this.desiredCamPos.set(
        this.charPos.x + 2.8,
        2.6,
        this.charPos.z + 3.4,
      );
      this.desiredCamTarget.set(this.charPos.x, 0.8, this.charPos.z);
    } else {
      this.desiredCamPos.set(0.01, span * 1.38, 1.5);
      this.desiredCamTarget.set(0, 0.2, 0);
    }
    this.camTransitionActive = true;
  }

  public interactWithFurniture(furnitureId: string) {
    const item = this.gameState.furniture.find((f) => f.id === furnitureId);
    if (!item) return;
    const pos = this.getFurnitureWorldCenter(item);

    if (item.category === 'chair' || item.category === 'sofa') {
      this.walkTarget = new THREE.Vector3(pos.x, 0, pos.z);
      this.pendingAction = { type: 'sit', furnitureId: item.id };
      this.fixingActive = false;
    } else if (item.category === 'tv') {
      // If there is a sofa or chair, sit on it to watch TV, else stand in front of TV
      const seat =
        this.gameState.furniture.find((f) => f.category === 'sofa') ||
        this.gameState.furniture.find((f) => f.category === 'chair');
      if (seat) {
        const seatPos = this.getFurnitureWorldCenter(seat);
        this.walkTarget = new THREE.Vector3(seatPos.x, 0, seatPos.z);
        this.pendingAction = { type: 'tv', furnitureId: seat.id };
      } else {
        const front = new THREE.Vector3(pos.x, 0, pos.z + 1.0);
        this.walkTarget = front;
        this.pendingAction = { type: 'tv', furnitureId: item.id };
      }
      this.fixingActive = false;
    } else if (item.category === 'lamp') {
      const model = this.furnitureModels.get(item.id);
      if (model?.lampBulbMat && model.lampGlowDisc) {
        const isLit = model.lampBulbMat.emissiveIntensity > 0.5;
        model.lampBulbMat.emissiveIntensity = isLit ? 0.1 : 1.4;
        model.lampGlowDisc.visible = !isLit;
        this.callbacks.onPlaySound('tv', isLit ? 0 : 1);
      }
    }
  }

  public commandRelaxAndWatchTv() {
    const seat =
      this.gameState.furniture.find((f) => f.category === 'sofa') ||
      this.gameState.furniture.find((f) => f.category === 'chair');
    if (seat) {
      const pos = this.getFurnitureWorldCenter(seat);
      this.walkTarget = new THREE.Vector3(pos.x, 0, pos.z);
      this.pendingAction = { type: 'tv', furnitureId: seat.id };
      this.fixingActive = false;
    }
  }

  public commandFixActiveTrouble() {
    const trouble = this.gameState.activeTrouble;
    if (!trouble) return;
    const pos = this.getGridCellCenter(trouble.gx, trouble.gz);
    this.walkTarget = new THREE.Vector3(pos.x, 0, pos.z);
    this.pendingAction = { type: 'fix' };
    this.interactionMode = 'idle';
    this.sittingOnId = null;
    this.repairingActive = false;
  }

  public commandRepairHouse() {
    if (this.gameState.houseDurability >= 100) return;
    this.walkTarget = this.repairSpotLocal.clone();
    this.pendingAction = { type: 'repair' };
    this.interactionMode = 'idle';
    this.sittingOnId = null;
    this.fixingActive = false;
    this.activeWorkoutKind = null;
    this.workoutMat.visible = false;
  }

  public setPreviewCharacter(
    profile: CharacterProfile,
    pose: CharacterPoseKind,
    showcase: boolean,
  ) {
    this.previewPose = pose;
    this.showcaseMode = showcase;
    const key = JSON.stringify(profile);
    if (key !== this.lastCharProfileKey) {
      this.lastCharProfileKey = key;
      this.character.applyAppearance(profile);
    }
  }

  public commandStartWorkout(kind: WorkoutKind) {
    const spot = this.findWorkoutSpot();
    this.walkTarget = spot;
    this.pendingAction = { type: 'workout', kind };
    this.interactionMode = 'idle';
    this.sittingOnId = null;
    this.fixingActive = false;
    this.repairingActive = false;
    this.activeWorkoutKind = null;
    this.workoutMat.visible = false;
  }

  private findWorkoutSpot(): THREE.Vector3 {
    // Prefer open front-center spot on rug for clear home training visibility
    const candidates: Array<[number, number]> = [
      [1.35, 1.45],
      [0.0, 1.55],
      [-1.1, 1.55],
      [1.6, 0.25],
    ];
    const house = getHouseStep(this.gameState.houseStep);
    const maxX = house.gridW / 2 - 0.85;
    const maxZ = house.gridD / 2 - 1.05;
    const [cx, cz] = candidates[0];
    return new THREE.Vector3(
      Math.max(-maxX, Math.min(maxX, cx)),
      0,
      Math.max(-maxZ, Math.min(maxZ, cz)),
    );
  }

  public triggerUpgradeBurst(furnitureId: string) {
    const item = this.gameState.furniture.find((f) => f.id === furnitureId);
    if (!item) return;
    const c = this.getFurnitureWorldCenter(item);
    this.spawnBurst(c.x, 0.7, c.z, '#fbbf24', 18);
  }

  public syncState(nextState: GameState) {
    const prevStep = this.currentHouseStepBuilt;
    const prevFurnitureCount = this.gameState?.furniture.length ?? 0;
    const prevNeedsRepair = (this.gameState?.houseDurability ?? 100) < 96;
    this.gameState = nextState;

    if (prevStep !== nextState.houseStep) {
      this.rebuildHouseShell(nextState.houseStep);
      this.charPos.set(1.5, 0, 1.7);
      this.charYaw = -Math.PI * 0.75;
      this.walkTarget = null;
      this.pendingAction = null;
      this.interactionMode = 'idle';
      this.sittingOnId = null;
      this.repairingActive = false;
      this.setCameraPreset('default');
      if (prevStep !== -1) {
        this.spawnBurst(0, 1.2, 0, '#34d399', 24);
      }
    }

    this.outdoorEnv.setEnvironment(nextState.season, nextState.weather);
    this.syncHouseDamageVisuals(nextState.houseDurability);
    const profileKey = JSON.stringify(nextState.character);
    if (profileKey !== this.lastCharProfileKey && this.screenState !== 'title') {
      this.lastCharProfileKey = profileKey;
      this.character.applyAppearance(nextState.character);
    }
    this.syncFurnitureModels(
      nextState.furniture,
      nextState.furniture.length > prevFurnitureCount,
    );
    this.syncTroubleModel(nextState.activeTrouble);
    if (prevNeedsRepair !== nextState.houseDurability < 96) {
      this.rebuildInteractables();
    }

    if (this.placementMode && this.selectedFurnitureId) {
      const sel = nextState.furniture.find(
        (f) => f.id === this.selectedFurnitureId,
      );
      if (sel) this.updatePlacementHighlight(sel, sel.gx, sel.gz);
    }
  }

  private getGridCellCenter(gx: number, gz: number): { x: number; z: number } {
    const house = getHouseStep(this.gameState.houseStep);
    return {
      x: -house.gridW / 2 + gx + 0.5,
      z: -house.gridD / 2 + gz + 0.5,
    };
  }

  private getFurnitureWorldCenter(item: PlacedFurniture): {
    x: number;
    z: number;
  } {
    const house = getHouseStep(this.gameState.houseStep);
    const { w, d } = getOrientedFootprint(
      item.category,
      item.tier,
      item.rotation,
    );
    return {
      x: -house.gridW / 2 + item.gx + w / 2,
      z: -house.gridD / 2 + item.gz + d / 2,
    };
  }

  private rebuildHouseShell(stepNum: number) {
    this.currentHouseStepBuilt = stepNum;
    const house = getHouseStep(stepNum);

    // Clear previous house geometry
    while (this.houseGroup.children.length > 0) {
      const child = this.houseGroup.children[0];
      this.houseGroup.remove(child);
    }
    while (this.gridHelperGroup.children.length > 0) {
      this.gridHelperGroup.remove(this.gridHelperGroup.children[0]);
    }

    this.scene.background = new THREE.Color(house.skyColor);
    this.scene.fog = new THREE.FogExp2(house.skyColor, 0.022);

    const w = house.gridW;
    const d = house.gridD;
    const h = house.wallHeight;

    // Thick architectural slab beneath floor
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.32, d + 0.4),
      new THREE.MeshStandardMaterial({
        color: '#282c34',
        roughness: 0.78,
        metalness: 0.1,
      }),
    );
    slab.position.set(0, -0.165, 0);
    slab.receiveShadow = true;
    this.houseGroup.add(slab);

    // Main floor with procedural texture
    const floorTex = createFloorTexture(house.floorTheme, this.maxAnisotropy);
    floorTex.repeat.set(w / 2.5, d / 2.5);
    const floorGeo = new THREE.PlaneGeometry(w, d);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: house.floorTheme === 'marble' ? 0.28 : 0.68,
      metalness: house.floorTheme === 'marble' ? 0.08 : 0.02,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.floorMesh = floor;
    this.houseGroup.add(floor);

    // Cozy living area rug (offset by +0.02 on Y to prevent Z-fighting)
    const rugTex = createRugTexture(house.rugColor, this.maxAnisotropy);
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.48, d * 0.44),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rugTex,
        roughness: 0.94,
        metalness: 0.0,
      }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.02, 0.1);
    rug.receiveShadow = true;
    this.houseGroup.add(rug);

    // Cutaway back wall (-Z) & left wall (-X)
    const wallMat = new THREE.MeshStandardMaterial({
      color: house.wallColor,
      roughness: 0.85,
      metalness: 0.02,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: stepNum === 4 ? '#c9a66b' : '#f1ede4',
      roughness: 0.45,
      metalness: stepNum === 4 ? 0.7 : 0.05,
    });

    const wallThick = 0.2;
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(w + wallThick * 2, h, wallThick),
      wallMat,
    );
    backWall.position.set(0, h / 2, -d / 2 - wallThick / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    this.houseGroup.add(backWall);

    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallThick, h, d + wallThick),
      wallMat,
    );
    leftWall.position.set(-w / 2 - wallThick / 2, h / 2, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    this.houseGroup.add(leftWall);

    // Baseboard trim
    const backSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.14, 0.04),
      trimMat,
    );
    backSkirt.position.set(0, 0.07, -d / 2 + 0.02);
    this.houseGroup.add(backSkirt);

    const leftSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.14, d),
      trimMat,
    );
    leftSkirt.position.set(-w / 2 + 0.02, 0.07, 0);
    this.houseGroup.add(leftSkirt);

    // Window on left wall (bigger & brighter at higher house steps!)
    const winW = stepNum === 1 ? 1.4 : stepNum === 2 ? 2.4 : stepNum === 3 ? 3.2 : 4.6;
    const winH = stepNum === 1 ? 0.7 : stepNum === 2 ? 1.4 : stepNum === 3 ? 1.7 : 2.3;
    const winY = stepNum === 1 ? 1.9 : h * 0.56;

    const winFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, winH + 0.14, winW + 0.14),
      trimMat,
    );
    winFrame.position.set(-w / 2 + 0.03, winY, -0.2);
    this.houseGroup.add(winFrame);

    const winGlassMat = new THREE.MeshStandardMaterial({
      color: stepNum === 4 ? '#1e3a5f' : '#bae6fd',
      emissive: new THREE.Color(
        stepNum === 4 ? '#1d4ed8' : stepNum === 3 ? '#f6bd60' : '#93c5fd',
      ),
      emissiveIntensity: stepNum === 1 ? 0.45 : 0.75,
      roughness: 0.1,
      metalness: 0.2,
    });
    this.windowGlassMat = winGlassMat;
    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(winW, winH),
      winGlassMat,
    );
    winGlass.rotation.y = Math.PI / 2;
    winGlass.position.set(-w / 2 + 0.075, winY, -0.2);
    this.houseGroup.add(winGlass);

    // Decorative framed artwork on back wall (steps 2+)
    if (stepNum >= 2) {
      const artFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.78, 0.05),
        trimMat,
      );
      artFrame.position.set(-w * 0.24, h * 0.62, -d / 2 + 0.03);
      this.houseGroup.add(artFrame);

      const artCanvas = new THREE.Mesh(
        new THREE.PlaneGeometry(0.96, 0.64),
        new THREE.MeshStandardMaterial({
          color: stepNum === 4 ? '#c9a66b' : '#e07a5f',
          roughness: 0.75,
        }),
      );
      artCanvas.position.set(-w * 0.24, h * 0.62, -d / 2 + 0.06);
      this.houseGroup.add(artCanvas);
    }

    // Distant penthouse skyline silhouettes (step 4)
    if (stepNum === 4) {
      const bldgMat = new THREE.MeshStandardMaterial({
        color: '#111827',
        roughness: 0.7,
      });
      const winLitMat = new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: new THREE.Color('#fbbf24'),
        emissiveIntensity: 1.1,
      });
      for (let i = 0; i < 6; i++) {
        const bh = 3.2 + (i % 3) * 1.6;
        const bx = -w * 0.9 - 5.2;
        const bz = -d * 0.6 + i * 2.5;
        const bldg = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, bh, 1.6),
          bldgMat,
        );
        bldg.position.set(bx, bh / 2 - 2.2, bz);
        this.houseGroup.add(bldg);

        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, bh * 0.5, 0.32),
          winLitMat,
        );
        strip.position.set(bx + 0.72, bh / 2 - 1.9, bz);
        this.houseGroup.add(strip);
      }
    }

    // Update outdoor yard & trees around the house bounds
    this.outdoorEnv.setHouseBounds(w, d);

    // Build visible structural damage overlays (wall cracks, leaks & repair beacon)
    this.rebuildDamageOverlays(w, d, h);

    // Grid lines for Placement Mode (y = 0.03)
    const lineMat = new THREE.LineBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.32,
    });
    const pts: THREE.Vector3[] = [];
    for (let x = 0; x <= w; x++) {
      const wx = -w / 2 + x;
      pts.push(new THREE.Vector3(wx, 0.03, -d / 2));
      pts.push(new THREE.Vector3(wx, 0.03, d / 2));
    }
    for (let z = 0; z <= d; z++) {
      const wz = -d / 2 + z;
      pts.push(new THREE.Vector3(-w / 2, 0.03, wz));
      pts.push(new THREE.Vector3(w / 2, 0.03, wz));
    }
    const gridGeo = new THREE.BufferGeometry().setFromPoints(pts);
    this.gridHelperGroup.add(new THREE.LineSegments(gridGeo, lineMat));
  }

  private rebuildDamageOverlays(w: number, d: number, h: number) {
    while (this.damageGroup.children.length > 0) {
      this.damageGroup.remove(this.damageGroup.children[0]);
    }
    this.minorDamageMeshes = [];
    this.severeDamageMeshes = [];

    const crackMat = new THREE.MeshStandardMaterial({
      color: '#2b2523',
      roughness: 0.95,
      metalness: 0,
    });
    const leakMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.65,
    });

    // Multi-segment jagged wall crack + damp spot near front-left wall
    const crackSegments: Array<[number, number, number, number, number]> = [
      [h * 0.44, -0.35, 0.42, 0.35, 0],
      [h * 0.33, -0.25, 0.38, -0.45, 0],
      [h * 0.22, -0.32, 0.32, 0.25, 0],
    ];
    for (const [cy, cz, len, rx, rz] of crackSegments) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, len, 0.035),
        crackMat,
      );
      seg.position.set(-w / 2 + 0.02, cy, cz);
      seg.rotation.x = rx;
      seg.rotation.z = rz;
      this.damageGroup.add(seg);
      this.minorDamageMeshes.push(seg);
    }

    const floorDamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.44, 0.014, 16),
      leakMat,
    );
    floorDamp.position.set(-w / 2 + 0.52, 0.022, 0.72);
    this.damageGroup.add(floorDamp);
    this.minorDamageMeshes.push(floorDamp);

    // Severe jagged cracks on back wall when durability < 68
    const backSegments: Array<[number, number, number, number]> = [
      [w * 0.18, h * 0.55, 0.48, -0.42],
      [w * 0.24, h * 0.43, 0.42, 0.38],
      [w * 0.21, h * 0.31, 0.36, -0.28],
    ];
    for (const [bx, by, len, rz] of backSegments) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, len, 0.025),
        crackMat,
      );
      seg.position.set(bx, by, -d / 2 + 0.02);
      seg.rotation.z = rz;
      this.damageGroup.add(seg);
      this.severeDamageMeshes.push(seg);
    }

    // Repair marker & invisible clickable hit proxy in clear spot along left wall
    this.repairSpotLocal.set(-w / 2 + 0.78, 0, 0.72);

    const repairBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: new THREE.Color('#0284c7'),
        emissiveIntensity: 1.0,
        roughness: 0.25,
        metalness: 0.3,
      }),
    );
    repairBeacon.position.set(
      this.repairSpotLocal.x - 0.35,
      1.08,
      this.repairSpotLocal.z,
    );
    this.damageGroup.add(repairBeacon);
    this.repairBeacon = repairBeacon;

    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.5, 0.95),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitProxy.position.set(
      this.repairSpotLocal.x - 0.25,
      0.75,
      this.repairSpotLocal.z,
    );
    hitProxy.userData.kind = 'repair';
    this.damageGroup.add(hitProxy);
    this.repairHitProxy = hitProxy;

    this.syncHouseDamageVisuals(this.gameState.houseDurability);
  }

  private syncHouseDamageVisuals(durability: number) {
    const showMinor = durability < 96;
    const showSevere = durability < 68;
    for (const m of this.minorDamageMeshes) m.visible = showMinor;
    for (const m of this.severeDamageMeshes) m.visible = showSevere;
    if (this.repairBeacon) this.repairBeacon.visible = showMinor;
  }

  private syncFurnitureModels(
    items: PlacedFurniture[],
    shouldCelebrateNew: boolean,
  ) {
    const incomingIds = new Set(items.map((i) => i.id));

    // Remove deleted furniture
    for (const [id, built] of this.furnitureModels.entries()) {
      if (!incomingIds.has(id)) {
        this.furnitureGroup.remove(built.group);
        this.furnitureModels.delete(id);
      }
    }

    // Add or update
    for (const item of items) {
      const existing = this.furnitureModels.get(item.id);
      const prevTier = existing?.group.userData.tier as number | undefined;
      const prevCat = existing?.group.userData.category as string | undefined;

      if (!existing || prevTier !== item.tier || prevCat !== item.category) {
        if (existing) {
          this.furnitureGroup.remove(existing.group);
        }
        const built = buildFurnitureModel(
          item.id,
          item.category,
          item.tier,
          item.category === 'tv' ? this.tvScreenCtrl.texture : undefined,
        );
        built.group.userData.tier = item.tier;
        built.group.userData.category = item.category;
        this.furnitureModels.set(item.id, built);
        this.furnitureGroup.add(built.group);

        if (existing && prevTier !== item.tier) {
          // Upgraded! Pop animation + golden burst
          built.group.scale.set(0.7, 0.7, 0.7);
          const pos = this.getFurnitureWorldCenter(item);
          this.spawnBurst(pos.x, 0.75, pos.z, '#fbbf24', 18);
        } else if (!existing && shouldCelebrateNew) {
          built.group.scale.set(0.75, 0.75, 0.75);
          const pos = this.getFurnitureWorldCenter(item);
          this.spawnBurst(pos.x, 0.65, pos.z, '#38bdf8', 12);
        }
      }

      const model = this.furnitureModels.get(item.id)!;
      const center = this.getFurnitureWorldCenter(item);
      model.group.position.set(center.x, 0, center.z);
      model.group.rotation.y = (item.rotation * Math.PI) / 2;
    }

    this.rebuildInteractables();
  }

  private syncTroubleModel(trouble: TroubleEvent | null) {
    if (!trouble) {
      if (this.troubleProp) {
        this.scene.remove(this.troubleProp.group);
        this.troubleProp = null;
        this.activeTroubleId = null;
        this.fixingActive = false;
        this.fixElapsed = 0;
        this.rebuildInteractables();
      }
      return;
    }

    if (this.activeTroubleId !== trouble.id) {
      if (this.troubleProp) {
        this.scene.remove(this.troubleProp.group);
      }
      this.troubleProp = buildTroubleProp(trouble.kind);
      const center = this.getGridCellCenter(trouble.gx, trouble.gz);
      this.troubleProp.group.position.set(center.x, 0, center.z);
      this.scene.add(this.troubleProp.group);
      this.activeTroubleId = trouble.id;
      this.fixingActive = false;
      this.fixElapsed = 0;
      this.rebuildInteractables();
    }
  }

  private rebuildInteractables() {
    this.interactables = [];
    for (const model of this.furnitureModels.values()) {
      this.interactables.push(model.hitProxy);
    }
    if (this.troubleProp) {
      this.interactables.push(this.troubleProp.hitProxy);
    }
    if (this.repairHitProxy && this.gameState.houseDurability < 96) {
      this.interactables.push(this.repairHitProxy);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    hexColor: string,
    count: number,
  ) {
    _color.set(hexColor);
    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      const p = this.particles[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.2;
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.0 + Math.random() * 2.6;
      p.vz = Math.sin(ang) * spd;
      p.life = 0;
      p.maxLife = 0.55 + Math.random() * 0.35;
      this.particleMesh.setColorAt(idx, _color);
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const totalDt = Math.min(Math.max(rawDt, 0.001), 0.25);

      let remaining = totalDt;
      while (remaining > 0.0001) {
        const step = Math.min(remaining, 0.05);
        this.updateSimulation(step, now);
        remaining -= step;
      }
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync =
      typeof gl.fenceSync === 'function'
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
    gl.flush();
    let polls = 0;
    const poll = () => {
      if (this.disposed) return;
      polls++;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED && polls < 10) {
        this.frameId = window.setTimeout(poll, 25);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 220);
      }
    };
    this.frameId = window.setTimeout(poll, 25);
  }

  private updateSimulation(dt: number, nowMs: number) {
    this.elapsedSec += dt;

    // Smooth title screen turntable or close-up character showcase camera
    if (this.screenState === 'title') {
      const house = getHouseStep(this.gameState.houseStep);
      const isWorkoutPreview =
        this.previewPose === 'squat' ||
        this.previewPose === 'pushup' ||
        this.previewPose === 'dumbbell' ||
        this.previewPose === 'jumping_jack';

      this.workoutMat.visible = isWorkoutPreview;
      if (isWorkoutPreview) {
        this.workoutMat.position.set(this.charPos.x, 0, this.charPos.z);
        this.workoutMat.rotation.y = this.character.root.rotation.y;
      }

      if (this.showcaseMode) {
        // Close-up flattering framing so character sits clearly on the right half of viewport
        const targetYaw =
          this.previewPose === 'pushup'
            ? 1.18
            : isWorkoutPreview
              ? 0.48
              : 0.35 + Math.sin(this.elapsedSec * 0.55) * 0.22;
        this.character.root.rotation.y = THREE.MathUtils.damp(
          this.character.root.rotation.y,
          targetYaw,
          6,
          dt,
        );
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.charPos.x + 1.15,
          5.5,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          1.42,
          5.5,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.charPos.z + 3.15,
          5.5,
          dt,
        );
        this.camera.lookAt(this.charPos.x - 0.72, 0.85, this.charPos.z);
      } else {
        const radius = Math.max(house.gridW, house.gridD) * 1.44;
        const ang = this.elapsedSec * 0.16 + 0.78;
        this.camera.position.set(
          Math.cos(ang) * radius,
          radius * 0.62,
          Math.sin(ang) * radius,
        );
        this.camera.lookAt(-1.25, 0.75, 0.2);
        this.character.root.rotation.y = Math.atan2(
          this.camera.position.x - this.charPos.x,
          this.camera.position.z - this.charPos.z,
        );
      }

      this.character.setPose(this.previewPose, this.elapsedSec, 0, dt);
      this.tvScreenCtrl.draw(this.elapsedSec, true, false, 2);
      this.outdoorEnv.update(
        dt,
        this.elapsedSec,
        this.scene,
        this.dirLight,
        this.hemiLight,
        this.windowGlassMat,
      );
      return;
    }

    if (this.screenState === 'paused') {
      return;
    }

    // Update outdoor 4-season scenery, weather & thunder lightning
    this.outdoorEnv.update(
      dt,
      this.elapsedSec,
      this.scene,
      this.dirLight,
      this.hemiLight,
      this.windowGlassMat,
      () => {
        this.cameraTrauma = 0.45;
        this.callbacks.onPlaySound('thunder');
      },
    );

    if (this.repairBeacon && this.repairBeacon.visible) {
      this.repairBeacon.rotation.y += dt * 2.2;
      this.repairBeacon.position.y =
        1.08 + Math.sin(this.elapsedSec * 3.8) * 0.08;
    }

    // Smooth camera preset damping
    if (this.camTransitionActive) {
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.desiredCamPos.x,
        5.5,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.desiredCamPos.y,
        5.5,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.desiredCamPos.z,
        5.5,
        dt,
      );
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.desiredCamTarget.x,
        5.5,
        dt,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.desiredCamTarget.y,
        5.5,
        dt,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.desiredCamTarget.z,
        5.5,
        dt,
      );
      if (
        this.camera.position.distanceTo(this.desiredCamPos) < 0.05 &&
        this.controls.target.distanceTo(this.desiredCamTarget) < 0.05
      ) {
        this.camTransitionActive = false;
      }
    }
    this.controls.update();

    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.4);
      const shake = this.cameraTrauma * this.cameraTrauma * 0.14;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }

    // Update furniture scale pop-in damping
    for (const model of this.furnitureModels.values()) {
      model.group.scale.x = THREE.MathUtils.damp(model.group.scale.x, 1, 9, dt);
      model.group.scale.y = THREE.MathUtils.damp(model.group.scale.y, 1, 9, dt);
      model.group.scale.z = THREE.MathUtils.damp(model.group.scale.z, 1, 9, dt);
    }

    // Update animated TV texture
    const tvItem = this.gameState.furniture.find((f) => f.category === 'tv');
    const isTvGlitch = this.gameState.activeTrouble?.kind === 'tv_glitch';
    this.tvScreenCtrl.draw(
      this.elapsedSec,
      this.tvOn || this.interactionMode === 'watching_tv',
      isTvGlitch,
      tvItem?.tier ?? 1,
    );

    // Character movement (WASD / Arrows or WalkTarget)
    this.updateCharacter(dt);

    // Trouble beacon animation + fixing timer
    if (this.troubleProp && this.gameState.activeTrouble) {
      this.troubleProp.beacon.rotation.y += dt * 2.4;
      this.troubleProp.beacon.position.y =
        1.15 + Math.sin(this.elapsedSec * 4.2) * 0.1;

      if (this.fixingActive) {
        this.fixElapsed += dt;
        const dur = this.gameState.activeTrouble.fixDurationSec;
        const ratio = Math.min(1, this.fixElapsed / dur);
        this.troubleProp.setProgress(ratio);

        if (nowMs - this.lastHudSyncMs > 100) {
          this.lastHudSyncMs = nowMs;
          this.callbacks.onInteractionChange('fixing', '해결 중...', ratio);
          this.callbacks.onPlaySound('fixTick', ratio);
        }

        if (ratio >= 1) {
          this.fixingActive = false;
          this.fixElapsed = 0;
          this.interactionMode = 'idle';
          const c = this.getGridCellCenter(
            this.gameState.activeTrouble.gx,
            this.gameState.activeTrouble.gz,
          );
          this.spawnBurst(c.x, 0.7, c.z, '#22c55e', 22);
          this.callbacks.onInteractionChange('idle', '', 0);
          this.callbacks.onTroubleSolved();
        }
      }
    }

    // House repair timer & particles
    if (this.repairingActive) {
      this.repairElapsed += dt;
      const dur = 1.25;
      const ratio = Math.min(1, this.repairElapsed / dur);
      if (nowMs - this.lastHudSyncMs > 100) {
        this.lastHudSyncMs = nowMs;
        this.callbacks.onInteractionChange('repairing', '집 수리 중...', ratio);
        this.callbacks.onPlaySound('repairHit', ratio);
      }
      if (ratio >= 1) {
        this.repairingActive = false;
        this.repairElapsed = 0;
        this.interactionMode = 'idle';
        this.spawnBurst(
          this.repairSpotLocal.x,
          0.95,
          this.repairSpotLocal.z,
          '#38bdf8',
          24,
        );
        this.callbacks.onInteractionChange('idle', '', 0);
        this.callbacks.onHouseRepaired();
      }
    }

    // Home training workout timer & particles
    if (this.activeWorkoutKind) {
      const kind = this.activeWorkoutKind;
      const spec = getWorkoutSpec(kind);
      this.workoutElapsed += dt;
      const ratio = Math.min(1, this.workoutElapsed / spec.durationSec);
      if (nowMs - this.lastHudSyncMs > 120) {
        this.lastHudSyncMs = nowMs;
        this.callbacks.onInteractionChange(
          'working_out',
          `${spec.label} 홈트레이닝 중...`,
          ratio,
        );
        if (Math.floor(this.workoutElapsed * 2.5) !== Math.floor((this.workoutElapsed - dt) * 2.5)) {
          this.callbacks.onPlaySound('workoutRep', ratio);
        }
      }
      if (ratio >= 1) {
        this.activeWorkoutKind = null;
        this.workoutElapsed = 0;
        this.workoutMat.visible = false;
        this.interactionMode = 'idle';
        this.spawnBurst(this.charPos.x, 1.1, this.charPos.z, '#14b8a6', 22);
        this.callbacks.onInteractionChange('idle', '', 0);
        this.callbacks.onWorkoutCompleted(kind);
      }
    }

    // Passive cozy income ticks while sitting or watching TV
    if (
      this.interactionMode === 'sitting' ||
      this.interactionMode === 'watching_tv'
    ) {
      this.cozyTickTimer += dt;
      if (this.cozyTickTimer >= 4.0) {
        this.cozyTickTimer = 0;
        this.callbacks.onPassiveCozyTick();
        this.spawnBurst(
          this.charPos.x,
          1.35,
          this.charPos.z,
          '#fbbf24',
          6,
        );
      }
    } else {
      this.cozyTickTimer = 0;
    }

    // Update pooled particles
    let anyParticleUpdated = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticleUpdated = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
      } else {
        p.vy -= 7.5 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += p.vz * dt;
        const s = 1 - p.life / p.maxLife;
        _v1.set(p.x, p.y, p.z);
        _v2.set(s, s, s);
        _quat.setFromAxisAngle(_v3.set(0, 1, 0), p.life * 6);
        _mat4.compose(_v1, _quat, _v2);
        this.particleMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyParticleUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // Project active trouble marker to screen coordinates (~15Hz)
    if (nowMs - this.lastHudSyncMs > 70) {
      this.lastHudSyncMs = nowMs;
      if (this.troubleProp && this.gameState.activeTrouble) {
        _v1.copy(this.troubleProp.group.position);
        _v1.y = 1.65;
        _v1.project(this.camera);
        if (_v1.z >= -1 && _v1.z <= 1) {
          const w = this.container.clientWidth;
          const h = this.container.clientHeight;
          this.callbacks.onFloatingMarker({
            x: ((_v1.x + 1) / 2) * w,
            y: ((-_v1.y + 1) / 2) * h,
            visible: true,
          });
        } else {
          this.callbacks.onFloatingMarker(null);
        }
      } else {
        this.callbacks.onFloatingMarker(null);
      }
    }
  }

  private updateCharacter(dt: number) {
    const house = getHouseStep(this.gameState.houseStep);
    const speed = 4.6;
    let moveX = 0;
    let moveZ = 0;

    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    let moving = false;

    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;
      this.charPos.x += moveX * speed * dt;
      this.charPos.z += moveZ * speed * dt;
      this.charYaw = Math.atan2(moveX, moveZ);
      moving = true;
      this.fixingActive = false;
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.charPos.x;
      const dz = this.walkTarget.z - this.charPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.14) {
        const step = Math.min(dist, speed * dt);
        this.charPos.x += (dx / dist) * step;
        this.charPos.z += (dz / dist) * step;
        this.charYaw = Math.atan2(dx, dz);
        moving = true;
      } else {
        this.walkTarget = null;
        this.onArriveAtTarget();
      }
    }

    // Clamp to room bounds
    const maxX = house.gridW / 2 - 0.36;
    const maxZ = house.gridD / 2 - 0.36;
    this.charPos.x = Math.max(-maxX, Math.min(maxX, this.charPos.x));
    this.charPos.z = Math.max(-maxZ, Math.min(maxZ, this.charPos.z));

    this.character.root.position.x = this.charPos.x;
    this.character.root.position.z = this.charPos.z;

    // Smooth yaw rotation
    let diff = this.charYaw - this.character.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.character.root.rotation.y += diff * Math.min(1, dt * 12);

    // Articulated limb pose & gait animation
    let pose: CharacterPoseKind = 'idle';
    let sitOffsetY = 0.42;
    if (moving) {
      this.walkDistAccum += speed * dt * 3.8;
      pose = 'walk';
      this.stepSoundCooldown -= dt;
      if (this.stepSoundCooldown <= 0) {
        this.stepSoundCooldown = 0.28;
        this.callbacks.onPlaySound('step');
      }
    } else if (this.activeWorkoutKind) {
      pose = this.activeWorkoutKind;
    } else if (
      this.interactionMode === 'sitting' ||
      this.interactionMode === 'watching_tv'
    ) {
      const seat = this.gameState.furniture.find(
        (f) => f.id === this.sittingOnId,
      );
      const spec = seat ? getTierSpec(seat.category, seat.tier) : null;
      sitOffsetY = spec?.sitOffsetY ?? 0.42;
      pose = this.interactionMode === 'watching_tv' ? 'watch_tv' : 'sit';
    } else if (this.fixingActive) {
      pose = 'fix';
    } else if (this.repairingActive) {
      pose = 'repair';
    }

    this.character.setPose(pose, this.elapsedSec, this.walkDistAccum, dt, sitOffsetY);
  }

  private onArriveAtTarget() {
    if (!this.pendingAction) return;
    const action = this.pendingAction;
    this.pendingAction = null;

    if (action.type === 'fix') {
      if (this.gameState.activeTrouble) {
        this.fixingActive = true;
        this.fixElapsed = 0;
        this.interactionMode = 'fixing';
        this.callbacks.onInteractionChange('fixing', '해결 중...', 0);
      }
      return;
    }

    if (action.type === 'repair') {
      if (this.gameState.houseDurability < 100) {
        this.charYaw = -Math.PI / 2;
        this.repairingActive = true;
        this.repairElapsed = 0;
        this.interactionMode = 'repairing';
        this.callbacks.onInteractionChange('repairing', '집 수리 중...', 0);
      }
      return;
    }

    if (action.type === 'workout') {
      const spec = getWorkoutSpec(action.kind);
      this.charYaw = 0.42;
      this.activeWorkoutKind = action.kind;
      this.workoutElapsed = 0;
      this.interactionMode = 'working_out';
      this.workoutMat.position.set(this.charPos.x, 0, this.charPos.z);
      this.workoutMat.rotation.y = this.charYaw;
      this.workoutMat.visible = true;
      this.callbacks.onInteractionChange(
        'working_out',
        `${spec.label} 홈트레이닝 중...`,
        0,
      );
      return;
    }

    const item = this.gameState.furniture.find((f) => f.id === action.furnitureId);
    if (!item) return;

    if (action.type === 'sit' || action.type === 'tv') {
      this.sittingOnId = item.id;
      if (item.category === 'chair' || item.category === 'sofa') {
        this.charYaw = (item.rotation * Math.PI) / 2;
      } else {
        // Face TV
        const tvPos = this.getFurnitureWorldCenter(item);
        this.charYaw = Math.atan2(
          tvPos.x - this.charPos.x,
          tvPos.z - this.charPos.z,
        );
      }

      if (action.type === 'tv') {
        this.tvOn = true;
        this.interactionMode = 'watching_tv';
        this.callbacks.onPlaySound('tv', 1);
        this.callbacks.onInteractionChange('watching_tv', 'TV 시청 중', 0);
      } else {
        this.interactionMode = 'sitting';
        this.callbacks.onPlaySound('sit');
        this.callbacks.onInteractionChange(
          'sitting',
          `${getTierSpec(item.category, item.tier).name} 휴식 중`,
          0,
        );
      }
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    this.character.dispose();
    this.outdoorEnv.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
