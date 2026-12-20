'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundManager } from '@/lib/audio/sound';
import {
  DEFAULT_CHARACTER_PROFILE,
  getHouseStep,
  getSeasonSpec,
  getTierSpec,
  getWeatherSpec,
  getWorkoutSpec,
} from '@/lib/game/catalog';
import {
  SAVE_STORAGE_KEY,
  advanceSeason,
  advanceTutorialStep,
  applyWeatherDamage,
  buyNewFurniture,
  canStartWorkout,
  completeWorkout,
  computeHouseStats,
  createInitialGameState,
  createTroubleEvent,
  movePlacedFurniture,
  moveToNextHouse,
  parseSave,
  pickNextWeather,
  recoverEnergy,
  repairHouse,
  resolveActiveTrouble,
  sellPlacedFurniture,
  serializeSave,
  skipTutorial,
  transitionWeather,
  upgradePlacedFurniture,
} from '@/lib/game/engine';
import {
  CharacterProfile,
  FurnitureCategory,
  GameScreenState,
  GameState,
  InteractionMode,
  Season,
  WeatherKind,
  WorkoutKind,
} from '@/lib/game/types';
import { CharacterPoseKind } from '@/lib/three/characterModel';
import { CameraPreset, HomeSimScene } from '@/lib/three/houseScene';
import GameHud from './GameHud';
import ManualModal from './ManualModal';
import { HouseMovedModal, PauseModal } from './Modals';
import TitleScreen from './TitleScreen';

interface FloatingToast {
  id: number;
  text: string;
  tone: 'gold' | 'green' | 'red';
}

export default function HomeGame() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<HomeSimScene | null>(null);

  const [screenState, setScreenState] = useState<GameScreenState>('title');
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(),
  );
  const [savedPreview, setSavedPreview] = useState<GameState | null>(null);

  const [placementMode, setPlacementMode] = useState(false);
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(
    null,
  );
  const [shopOpen, setShopOpen] = useState(false);
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('default');

  const [selectedProfile, setSelectedProfile] = useState<CharacterProfile>(() => ({
    ...DEFAULT_CHARACTER_PROFILE,
  }));
  const [setupExpanded, setSetupExpanded] = useState(false);
  const [previewPose, setPreviewPose] = useState<CharacterPoseKind>('idle');

  const [interactionMode, setInteractionMode] =
    useState<InteractionMode>('idle');
  const [interactionLabel, setInteractionLabel] = useState('');
  const [fixProgress, setFixProgress] = useState(0);
  const [floatingMarker, setFloatingMarker] = useState<{
    x: number;
    y: number;
    visible: boolean;
  } | null>(null);
  const [toasts, setToasts] = useState<FloatingToast[]>([]);

  const stateRef = useRef(gameState);
  const screenStateRef = useRef(screenState);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    screenStateRef.current = screenState;
  }, [screenState]);

  const toastIdRef = useRef(1);

  const pushToast = useCallback(
    (text: string, tone: 'gold' | 'green' | 'red' = 'gold') => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2600);
    },
    [],
  );

  // Sync body[data-state] for accessibility & testing
  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  // Persist save state
  useEffect(() => {
    if (screenState === 'playing' || screenState === 'gameover') {
      try {
        window.localStorage.setItem(SAVE_STORAGE_KEY, serializeSave(gameState));
      } catch {
        // Ignore quota errors
      }
    }
  }, [gameState, screenState]);

  // Load saved game + ?autostart=1 (& optional initial season/weather/durability params) on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shouldAutostart = params.get('autostart') === '1';
    const paramSeason = params.get('season') as Season | null;
    const paramWeather = params.get('weather') as WeatherKind | null;
    const paramDurability = params.get('durability');
    const paramSetup = params.get('setup') === '1';
    const paramPose = params.get('pose') as WorkoutKind | 'idle' | null;
    const paramWorkout = params.get('workout') as WorkoutKind | null;
    const paramCam = params.get('cam') as CameraPreset | null;

    let parsed: GameState | null = null;
    try {
      const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
      parsed = parseSave(raw);
    } catch {
      // Ignore storage failures
    }

    if (shouldAutostart) {
      document.body.dataset.state = 'playing';
    }

    Promise.resolve().then(() => {
      if (parsed) {
        setSavedPreview(parsed);
        setSelectedProfile({ ...parsed.character });
      }
      if (paramSetup) {
        setSetupExpanded(true);
      }
      if (
        paramPose &&
        (['idle', 'squat', 'pushup', 'dumbbell', 'jumping_jack'] as string[]).includes(
          paramPose,
        )
      ) {
        setPreviewPose(paramPose as CharacterPoseKind);
      }
      if (shouldAutostart) {
        if (
          paramSeason &&
          (['spring', 'summer', 'autumn', 'winter'] as Season[]).includes(paramSeason)
        ) {
          setGameState((prev) => ({
            ...prev,
            season: paramSeason,
            weather:
              paramWeather &&
              (['clear', 'rain', 'typhoon', 'hail', 'thunder'] as WeatherKind[]).includes(
                paramWeather,
              )
                ? paramWeather
                : prev.weather,
            houseDurability:
              paramDurability !== null && !Number.isNaN(Number(paramDurability))
                ? Math.max(10, Math.min(100, Number(paramDurability)))
                : prev.houseDurability,
          }));
        } else if (
          paramWeather ||
          (paramDurability !== null && !Number.isNaN(Number(paramDurability)))
        ) {
          setGameState((prev) => ({
            ...prev,
            weather:
              paramWeather &&
              (['clear', 'rain', 'typhoon', 'hail', 'thunder'] as WeatherKind[]).includes(
                paramWeather,
              )
                ? paramWeather
                : prev.weather,
            houseDurability:
              paramDurability !== null && !Number.isNaN(Number(paramDurability))
                ? Math.max(10, Math.min(100, Number(paramDurability)))
                : prev.houseDurability,
          }));
        }
        setScreenState('playing');
        if (
          paramWorkout &&
          (['squat', 'pushup', 'dumbbell', 'jumping_jack'] as string[]).includes(
            paramWorkout,
          )
        ) {
          window.setTimeout(() => {
            sceneRef.current?.commandStartWorkout(paramWorkout);
          }, 250);
        }
        if (
          paramCam &&
          (['default', 'closeup', 'top', 'city'] as CameraPreset[]).includes(paramCam)
        ) {
          setCameraPreset(paramCam);
          window.setTimeout(() => {
            sceneRef.current?.snapCameraPreset(paramCam);
          }, 260);
        }
      }
    });
  }, []);

  // Stable callback bridge for Three.js scene
  const handleSceneTroubleSolved = useCallback(() => {
    const res = resolveActiveTrouble(stateRef.current);
    if (res.ok) {
      let nextState = res.state;
      const tut = advanceTutorialStep(nextState, 1);
      if (tut.advanced) {
        nextState = tut.state;
        pushToast(
          `가이드 2단계 완료! +₩${tut.bonus.toLocaleString()}`,
          'gold',
        );
      }
      setGameState(nextState);
      soundManager.playReward();
      pushToast(`해결 완료! +₩${res.earned.toLocaleString()}`, 'green');
    }
  }, [pushToast]);

  const handleSceneHouseRepaired = useCallback(() => {
    const res = repairHouse(stateRef.current);
    if (res.ok) {
      stateRef.current = res.state;
      setGameState(res.state);
      soundManager.playRepairComplete();
      pushToast(
        res.cost > 0
          ? `집 수리 완료! (-₩${res.cost.toLocaleString()})`
          : '응급 자가 수리 완료! 내구도 100%',
        'green',
      );
    }
  }, [pushToast]);

  const handleSceneWorkoutCompleted = useCallback(
    (kind: WorkoutKind) => {
      const spec = getWorkoutSpec(kind);
      const res = completeWorkout(stateRef.current, kind);
      if (res.ok) {
        stateRef.current = res.state;
        setGameState(res.state);
        soundManager.playWorkoutComplete(res.leveledUp);
        pushToast(
          res.leveledUp
            ? `오운완 레벨 업! Lv.${res.newLevel} (+₩${res.earned.toLocaleString()})`
            : `${spec.label} 완료! +${res.xpGain}XP · +₩${res.earned.toLocaleString()}`,
          res.leveledUp ? 'gold' : 'green',
        );
      }
    },
    [pushToast],
  );

  const handleScenePassiveCozyTick = useCallback(() => {
    const cur = stateRef.current;
    const stats = computeHouseStats(cur);
    const bonus = stats.passiveTickIncome;
    setGameState((prev) => ({
      ...prev,
      money: prev.money + bonus,
      totalEarned: prev.totalEarned + bonus,
    }));
    pushToast(`편안한 휴식 보너스 +₩${bonus.toLocaleString()}`, 'gold');
  }, [pushToast]);

  const handleSceneMoveFurniture = useCallback(
    (id: string, gx: number, gz: number, rotation: 0 | 1 | 2 | 3) => {
      const res = movePlacedFurniture(stateRef.current, id, gx, gz, rotation);
      if (res.ok) {
        let nextState = res.state;
        const tut = advanceTutorialStep(nextState, 3);
        if (tut.advanced) {
          nextState = tut.state;
          soundManager.playReward();
          pushToast(
            `모든 가이드 완료! +₩${tut.bonus.toLocaleString()}`,
            'gold',
          );
        }
        setGameState(nextState);
        soundManager.playPlace();
      } else {
        soundManager.playError();
      }
    },
    [pushToast],
  );

  // Mount Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new HomeSimScene(container, stateRef.current, {
      onTroubleSolved: handleSceneTroubleSolved,
      onHouseRepaired: handleSceneHouseRepaired,
      onWorkoutCompleted: handleSceneWorkoutCompleted,
      onPassiveCozyTick: handleScenePassiveCozyTick,
      onSelectFurniture: (id) => setSelectedFurnitureId(id),
      onMoveFurniture: handleSceneMoveFurniture,
      onInteractionChange: (mode, label, progress) => {
        setInteractionMode(mode);
        setInteractionLabel(label);
        setFixProgress(progress);
        if (
          (mode === 'sitting' || mode === 'watching_tv') &&
          stateRef.current.tutorialStep === 0
        ) {
          const tut = advanceTutorialStep(stateRef.current, 0);
          if (tut.advanced) {
            stateRef.current = tut.state;
            setGameState(tut.state);
            pushToast(
              `가이드 1단계 완료! +₩${tut.bonus.toLocaleString()}`,
              'gold',
            );
          }
        }
      },
      onFloatingMarker: (marker) => setFloatingMarker(marker),
      onPlaySound: (kind, arg) => {
        if (kind === 'step') soundManager.playStep();
        else if (kind === 'sit') soundManager.playSit();
        else if (kind === 'tv') soundManager.playTvToggle(arg === 1);
        else if (kind === 'fixTick') soundManager.playFixTick(arg ?? 0);
        else if (kind === 'error') soundManager.playError();
        else if (kind === 'thunder') soundManager.playThunder();
        else if (kind === 'repairHit') soundManager.playRepairHit(arg ?? 0);
        else if (kind === 'workoutRep') soundManager.playWorkoutRep(arg ?? 0);
      },
    });

    sceneRef.current = scene;
    scene.setScreenState(screenStateRef.current);

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [
    handleSceneHouseRepaired,
    handleSceneMoveFurniture,
    handleScenePassiveCozyTick,
    handleSceneTroubleSolved,
    handleSceneWorkoutCompleted,
    pushToast,
  ]);

  // Sync gameState & screenState & placementMode into Three.js scene
  useEffect(() => {
    sceneRef.current?.syncState(gameState);
  }, [gameState]);

  useEffect(() => {
    sceneRef.current?.setScreenState(screenState);
  }, [screenState]);

  useEffect(() => {
    sceneRef.current?.setPlacementMode(placementMode, selectedFurnitureId);
  }, [placementMode, selectedFurnitureId]);

  useEffect(() => {
    if (screenState === 'title') {
      sceneRef.current?.setPreviewCharacter(
        selectedProfile,
        previewPose,
        setupExpanded || previewPose !== 'idle',
      );
    }
  }, [screenState, selectedProfile, previewPose, setupExpanded]);

  // Trouble spawning timer while playing
  useEffect(() => {
    if (screenState !== 'playing') return;
    if (gameState.activeTrouble) return;

    const house = getHouseStep(gameState.houseStep);
    const isFirst = gameState.troublesSolved === 0;
    const baseMs = isFirst ? 2200 : house.troubleIntervalSec * 1000;
    const delayMs =
      interactionMode === 'watching_tv' || interactionMode === 'sitting'
        ? Math.round(baseMs * 0.72)
        : baseMs;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (prev.activeTrouble) return prev;
        const trouble = createTroubleEvent(prev);
        if (!trouble) return prev;
        soundManager.playTroubleAlert();
        return { ...prev, activeTrouble: trouble };
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    screenState,
    gameState.activeTrouble,
    gameState.houseStep,
    gameState.troublesSolved,
    interactionMode,
  ]);

  // 4-Season cycle timer while playing (24s per season)
  useEffect(() => {
    if (screenState !== 'playing') return;
    const timer = window.setInterval(() => {
      const next = advanceSeason(stateRef.current);
      stateRef.current = next;
      setGameState(next);
      const spec = getSeasonSpec(next.season);
      pushToast(`계절이 ${spec.label}(으)로 바뀌었습니다`, 'gold');
    }, 24000);
    return () => window.clearInterval(timer);
  }, [screenState, pushToast]);

  // Weather & natural disaster cycle while playing
  useEffect(() => {
    if (screenState !== 'playing') return;
    const currentSpec = getWeatherSpec(gameState.weather);
    const delayMs = currentSpec.durationSec * 1000;

    const timer = window.setTimeout(() => {
      const cur = stateRef.current;
      const nextWeather = pickNextWeather(cur.season, cur.weather);
      const next = transitionWeather(cur, nextWeather);
      stateRef.current = next;
      setGameState(next);

      const nextSpec = getWeatherSpec(nextWeather);
      if (nextSpec.isDisaster) {
        soundManager.playDisasterAlert();
        pushToast(`자연재해 발생: ${nextSpec.label}! 집 내구도를 확인하세요`, 'red');
      } else {
        pushToast('날씨가 맑게 개었습니다', 'green');
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [screenState, gameState.weather, pushToast]);

  // Continuous mild structural wear during active natural disasters
  useEffect(() => {
    if (screenState !== 'playing') return;
    const wSpec = getWeatherSpec(gameState.weather);
    if (!wSpec.isDisaster || wSpec.damagePerSecond <= 0) return;

    const timer = window.setInterval(() => {
      setGameState((prev) => applyWeatherDamage(prev, wSpec.damagePerSecond * 2));
    }, 2000);

    return () => window.clearInterval(timer);
  }, [screenState, gameState.weather]);

  // Gentle energy recovery (faster when resting on sofa / watching TV)
  useEffect(() => {
    if (screenState !== 'playing') return;
    if (interactionMode === 'working_out') return;
    const rate =
      interactionMode === 'sitting' || interactionMode === 'watching_tv'
        ? 8
        : 2.5;
    const timer = window.setInterval(() => {
      setGameState((prev) => recoverEnergy(prev, rate));
    }, 1500);
    return () => window.clearInterval(timer);
  }, [screenState, interactionMode]);

  const startNewGame = useCallback(() => {
    const fresh = createInitialGameState(selectedProfile);
    setGameState(fresh);
    setPlacementMode(false);
    setSelectedFurnitureId(null);
    setShopOpen(false);
    setWorkoutOpen(false);
    setInteractionMode('idle');
    setFixProgress(0);
    setScreenState('playing');
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [selectedProfile]);

  const continueSavedGame = useCallback(() => {
    if (savedPreview) {
      setGameState({ ...savedPreview, character: selectedProfile });
    } else {
      setGameState((prev) => ({ ...prev, character: selectedProfile }));
    }
    setPlacementMode(false);
    setShopOpen(false);
    setWorkoutOpen(false);
    setScreenState('playing');
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [savedPreview, selectedProfile]);

  // Global keyboard shortcuts (Title Enter/Space, Pause Esc/P, Mute M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screenStateRef.current === 'title') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (savedPreview) continueSavedGame();
          else startNewGame();
        }
        return;
      }

      if (screenStateRef.current === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setScreenState('paused');
          return;
        }
        if (e.code === 'KeyM') {
          e.preventDefault();
          soundManager.muted = !soundManager.muted;
          setMuted(soundManager.muted);
        }
      } else if (screenStateRef.current === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setScreenState('playing');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [continueSavedGame, savedPreview, startNewGame]);

  const stats = useMemo(() => computeHouseStats(gameState), [gameState]);

  const handleBuyFurniture = (category: FurnitureCategory) => {
    const res = buyNewFurniture(gameState, category);
    if (!res.ok) {
      soundManager.playError();
      pushToast(res.reason ?? '구매할 수 없습니다.', 'red');
      return;
    }
    let nextState = res.state;
    const tut = advanceTutorialStep(nextState, 2);
    if (tut.advanced) {
      nextState = tut.state;
      pushToast(`가이드 3단계 완료! +₩${tut.bonus.toLocaleString()}`, 'gold');
    }
    setGameState(nextState);
    soundManager.playUpgrade();
    const spec = getTierSpec(category, 1);
    pushToast(`${spec.name} 배치 완료!`, 'green');
    if (res.placedId) {
      setSelectedFurnitureId(res.placedId);
      setPlacementMode(true);
      setShopOpen(false);
    }
  };

  const handleUpgradeFurniture = (furnitureId: string) => {
    const res = upgradePlacedFurniture(gameState, furnitureId);
    if (!res.ok) {
      soundManager.playError();
      pushToast(res.reason ?? '업그레이드할 수 없습니다.', 'red');
      return;
    }
    let nextState = res.state;
    const tut = advanceTutorialStep(nextState, 2);
    if (tut.advanced) {
      nextState = tut.state;
      pushToast(`가이드 3단계 완료! +₩${tut.bonus.toLocaleString()}`, 'gold');
    }
    setGameState(nextState);
    soundManager.playUpgrade();
    sceneRef.current?.triggerUpgradeBurst(furnitureId);
    const updated = res.state.furniture.find((f) => f.id === furnitureId);
    if (updated) {
      const spec = getTierSpec(updated.category, updated.tier);
      pushToast(`${spec.name}(으)로 업그레이드!`, 'gold');
    }
  };

  const handleSellSelected = () => {
    if (!selectedFurnitureId) return;
    const res = sellPlacedFurniture(gameState, selectedFurnitureId);
    if (!res.ok) {
      soundManager.playError();
      pushToast(res.reason ?? '처분할 수 없습니다.', 'red');
      return;
    }
    setGameState(res.state);
    setSelectedFurnitureId(null);
    soundManager.playReward();
    pushToast(`가구 처분 +₩${res.refund.toLocaleString()}`, 'gold');
  };

  const handleMoveHouse = () => {
    const res = moveToNextHouse(gameState);
    if (!res.ok) {
      soundManager.playError();
      pushToast(res.reason ?? '아직 이사 조건을 충족하지 못했습니다.', 'red');
      return;
    }
    setGameState(res.state);
    setPlacementMode(false);
    setShopOpen(false);
    setSelectedFurnitureId(null);
    soundManager.playMoveHouse();
    setScreenState('gameover');
    document.body.dataset.state = 'gameover';
  };

  const handleCycleCamera = () => {
    const order: CameraPreset[] = ['default', 'city', 'closeup', 'top'];
    const next = order[(order.indexOf(cameraPreset) + 1) % order.length];
    setCameraPreset(next);
    sceneRef.current?.setCameraPreset(next);
  };

  const handleToggleMute = () => {
    soundManager.muted = !soundManager.muted;
    setMuted(soundManager.muted);
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#16181d]">
      {/* Dedicated WebGL Mount Container (isolated from React HUD re-renders) */}
      <div
        ref={mountRef}
        data-testid="home-3d-canvas"
        className="fixed inset-0 w-full h-full"
      />

      {screenState === 'title' && (
        <TitleScreen
          hasSavedGame={savedPreview !== null}
          savedStep={savedPreview?.houseStep ?? 1}
          selectedProfile={selectedProfile}
          setupExpanded={setupExpanded}
          previewPose={previewPose}
          onSelectProfile={setSelectedProfile}
          onToggleSetup={() => setSetupExpanded((v) => !v)}
          onPreviewPoseChange={setPreviewPose}
          onStartNew={startNewGame}
          onContinue={continueSavedGame}
          onOpenManual={() => setManualOpen(true)}
        />
      )}

      {(screenState === 'playing' || screenState === 'paused') && (
        <GameHud
          gameState={gameState}
          stats={stats}
          placementMode={placementMode}
          selectedFurnitureId={selectedFurnitureId}
          shopOpen={shopOpen}
          workoutOpen={workoutOpen}
          muted={muted}
          cameraPreset={cameraPreset}
          interactionMode={interactionMode}
          interactionLabel={interactionLabel}
          fixProgress={fixProgress}
          floatingMarker={floatingMarker}
          toasts={toasts}
          onTogglePlacement={() => {
            setShopOpen(false);
            setWorkoutOpen(false);
            setPlacementMode((v) => {
              const next = !v;
              if (next && !selectedFurnitureId && gameState.furniture[0]) {
                setSelectedFurnitureId(gameState.furniture[0].id);
              }
              return next;
            });
          }}
          onToggleShop={() => {
            setPlacementMode(false);
            setWorkoutOpen(false);
            setShopOpen((v) => !v);
          }}
          onToggleWorkout={() => {
            setPlacementMode(false);
            setShopOpen(false);
            setWorkoutOpen((v) => !v);
          }}
          onStartWorkout={(kind) => {
            const check = canStartWorkout(gameState, kind);
            if (!check.ok) {
              soundManager.playError();
              pushToast(check.reason ?? '체력이 부족합니다.', 'red');
              return;
            }
            setPlacementMode(false);
            setShopOpen(false);
            setWorkoutOpen(false);
            sceneRef.current?.commandStartWorkout(kind);
          }}
          onRotateSelected={() => sceneRef.current?.rotateSelectedFurniture()}
          onSellSelected={handleSellSelected}
          onSelectFurnitureForMove={(id) => {
            setShopOpen(false);
            setWorkoutOpen(false);
            setPlacementMode(true);
            setSelectedFurnitureId(id);
          }}
          onBuyFurniture={handleBuyFurniture}
          onUpgradeFurniture={handleUpgradeFurniture}
          onRelaxTv={() => {
            setPlacementMode(false);
            setShopOpen(false);
            setWorkoutOpen(false);
            sceneRef.current?.commandRelaxAndWatchTv();
          }}
          onFixTrouble={() => {
            setPlacementMode(false);
            setShopOpen(false);
            setWorkoutOpen(false);
            sceneRef.current?.commandFixActiveTrouble();
          }}
          onRepairHouse={() => {
            setPlacementMode(false);
            setShopOpen(false);
            setWorkoutOpen(false);
            sceneRef.current?.commandRepairHouse();
          }}
          onMoveHouse={handleMoveHouse}
          onCycleCamera={handleCycleCamera}
          onToggleMute={handleToggleMute}
          onOpenManual={() => setManualOpen(true)}
          onSkipTutorial={() => setGameState((prev) => skipTutorial(prev))}
          onPause={() => setScreenState('paused')}
        />
      )}

      {screenState === 'paused' && (
        <PauseModal
          onResume={() => setScreenState('playing')}
          onEditCharacter={() => {
            setSavedPreview(gameState);
            setSelectedProfile({ ...gameState.character });
            setSetupExpanded(true);
            setScreenState('title');
          }}
          onOpenManual={() => setManualOpen(true)}
          onRestart={startNewGame}
          onToTitle={() => {
            setSavedPreview(gameState);
            setSetupExpanded(false);
            setScreenState('title');
          }}
        />
      )}

      {screenState === 'gameover' && (
        <HouseMovedModal
          gameState={gameState}
          isFinalPenthouse={gameState.houseStep === 4}
          onContinuePlaying={() => {
            setScreenState('playing');
            document.body.dataset.state = 'playing';
          }}
          onRestart={startNewGame}
        />
      )}

      {manualOpen && (
        <ManualModal
          inGame={screenState !== 'title'}
          onClose={() => setManualOpen(false)}
          onRestartTutorial={() => {
            setGameState((prev) => ({ ...prev, tutorialStep: 0 }));
            setManualOpen(false);
            setScreenState('playing');
          }}
        />
      )}
    </main>
  );
}
