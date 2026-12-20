'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Armchair,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudHail,
  CloudLightning,
  CloudRain,
  Compass,
  Dumbbell,
  Flower2,
  Hammer,
  Home,
  LayoutGrid,
  Leaf,
  Pause,
  RotateCw,
  ShoppingBag,
  Snowflake,
  Sun,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  WORKOUT_ORDER,
  getHouseStep,
  getSeasonSpec,
  getTierSpec,
  getWeatherSpec,
  getWorkoutSpec,
} from '@/lib/game/catalog';
import {
  FurnitureCategory,
  GameState,
  HouseStats,
  InteractionMode,
  Season,
  WeatherKind,
  WorkoutKind,
} from '@/lib/game/types';
import { CameraPreset } from '@/lib/three/houseScene';
import ShopDrawer from './ShopDrawer';

interface FloatingToast {
  id: number;
  text: string;
  tone: 'gold' | 'green' | 'red';
}

interface GameHudProps {
  gameState: GameState;
  stats: HouseStats;
  placementMode: boolean;
  selectedFurnitureId: string | null;
  shopOpen: boolean;
  workoutOpen: boolean;
  muted: boolean;
  cameraPreset: CameraPreset;
  interactionMode: InteractionMode;
  interactionLabel: string;
  fixProgress: number;
  floatingMarker: { x: number; y: number; visible: boolean } | null;
  toasts: FloatingToast[];
  onTogglePlacement: () => void;
  onToggleShop: () => void;
  onToggleWorkout: () => void;
  onStartWorkout: (kind: WorkoutKind) => void;
  onRotateSelected: () => void;
  onSellSelected: () => void;
  onSelectFurnitureForMove: (id: string) => void;
  onBuyFurniture: (category: FurnitureCategory) => void;
  onUpgradeFurniture: (furnitureId: string) => void;
  onRelaxTv: () => void;
  onFixTrouble: () => void;
  onRepairHouse: () => void;
  onMoveHouse: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onOpenManual: () => void;
  onSkipTutorial: () => void;
  onPause: () => void;
}

const TUTORIAL_MISSIONS: Array<{
  title: string;
  hint: string;
  bonus: string;
}> = [
  {
    title: '1/4. 소파나 의자에서 TV 보며 쉬기',
    hint: '소파·TV를 클릭하거나 아래 [소파 & TV 휴식]을 누르세요.',
    bonus: '+₩5,000',
  },
  {
    title: '2/4. 귀찮은 일 해결하고 첫 수입 얻기',
    hint: '방 안의 노란 마커를 클릭하거나 [E] 키로 해결하세요.',
    bonus: '+₩8,000',
  },
  {
    title: '3/4. 가구 상점에서 구매 또는 업그레이드',
    hint: '아래 [가구 상점]에서 새 가구를 들이거나 업그레이드하세요.',
    bonus: '+₩8,000',
  },
  {
    title: '4/4. 내 마음대로 가구 배치 바꾸기',
    hint: '[가구 배치]에서 바닥을 눌러 옮기거나 [R]로 회전하세요.',
    bonus: '+₩15,000',
  },
];

function SeasonWeatherIcon({
  season,
  weather,
}: {
  season: Season;
  weather: WeatherKind;
}) {
  if (weather === 'typhoon') return <Wind className="w-3.5 h-3.5 text-[#38bdf8]" />;
  if (weather === 'rain') return <CloudRain className="w-3.5 h-3.5 text-[#60a5fa]" />;
  if (weather === 'hail') return <CloudHail className="w-3.5 h-3.5 text-[#bae6fd]" />;
  if (weather === 'thunder') return <CloudLightning className="w-3.5 h-3.5 text-[#fde047]" />;
  if (season === 'spring') return <Flower2 className="w-3.5 h-3.5 text-[#f9a8d4]" />;
  if (season === 'summer') return <Sun className="w-3.5 h-3.5 text-[#fbbf24]" />;
  if (season === 'autumn') return <Leaf className="w-3.5 h-3.5 text-[#fb923c]" />;
  return <Snowflake className="w-3.5 h-3.5 text-[#bae6fd]" />;
}

export default function GameHud({
  gameState,
  stats,
  placementMode,
  selectedFurnitureId,
  shopOpen,
  workoutOpen,
  muted,
  cameraPreset,
  interactionMode,
  interactionLabel,
  fixProgress,
  floatingMarker,
  toasts,
  onTogglePlacement,
  onToggleShop,
  onToggleWorkout,
  onStartWorkout,
  onRotateSelected,
  onSellSelected,
  onSelectFurnitureForMove,
  onBuyFurniture,
  onUpgradeFurniture,
  onRelaxTv,
  onFixTrouble,
  onRepairHouse,
  onMoveHouse,
  onCycleCamera,
  onToggleMute,
  onOpenManual,
  onSkipTutorial,
  onPause,
}: GameHudProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const house = getHouseStep(gameState.houseStep);
  const seasonSpec = getSeasonSpec(gameState.season);
  const weatherSpec = getWeatherSpec(gameState.weather);
  const durabilityPct = Math.round(gameState.houseDurability);
  const energyPct = Math.round(gameState.energy);

  const selectedItem = selectedFurnitureId
    ? gameState.furniture.find((f) => f.id === selectedFurnitureId)
    : null;
  const selectedSpec = selectedItem
    ? getTierSpec(selectedItem.category, selectedItem.tier)
    : null;

  const cameraLabel =
    cameraPreset === 'default'
      ? '기본'
      : cameraPreset === 'closeup'
        ? '가까이'
        : cameraPreset === 'city'
          ? '동네'
          : '위에서';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* 3D Projected Trouble Callout (guarded by z in scene, desktop only) */}
      {floatingMarker && floatingMarker.visible && gameState.activeTrouble && (
        <button
          type="button"
          onClick={onFixTrouble}
          style={{
            transform: `translate(${Math.round(floatingMarker.x)}px, ${Math.round(floatingMarker.y)}px) translate(-50%, -100%)`,
          }}
          className="fixed top-0 left-0 pointer-events-auto px-3 py-1.5 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] text-xs font-bold shadow-lg hidden sm:flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>{gameState.activeTrouble.title}</span>
          <span className="tabular-nums opacity-85">
            +₩{gameState.activeTrouble.baseReward.toLocaleString()}
          </span>
        </button>
      )}

      {/* Top Row: Left House/Money Readout + Tutorial Card & Right Trouble/Utility Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-start justify-between gap-2.5">
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left Readout */}
            <div className="pointer-events-auto flex-1 sm:flex-initial rounded-xl border border-white/12 bg-[#161920]/92 px-3.5 py-2.5 sm:px-4 sm:py-3 text-[#f4f1ea] shadow-xl sm:max-w-[340px] min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-xs text-[#b5b0a4]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-semibold text-[#fbbf24] whitespace-nowrap">
                    STEP {house.step}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{house.name}</span>
                </div>
                <div
                  data-testid="hud-weather"
                  className={`flex items-center gap-1 whitespace-nowrap shrink-0 font-medium ${
                    weatherSpec.isDisaster ? 'text-[#7dd3fc]' : 'text-[#d6d3cb]'
                  }`}
                >
                  <SeasonWeatherIcon
                    season={gameState.season}
                    weather={gameState.weather}
                  />
                  <span>
                    {seasonSpec.label} · {weatherSpec.label}
                  </span>
                </div>
              </div>

              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <div
                  data-testid="hud-money"
                  className="text-xl sm:text-3xl font-bold text-[#f7f4ec] tabular-nums tracking-tight"
                >
                  ₩{gameState.money.toLocaleString()}
                </div>
                <div
                  data-testid="hud-score"
                  className="text-[11px] sm:text-xs font-medium text-[#93c5fd] tabular-nums whitespace-nowrap"
                >
                  인테리어 {stats.interiorScore}점 (x{stats.rewardMultiplier})
                  {stats.durabilityPenaltyActive ? ' · 피해' : ''}
                </div>
              </div>

              {/* Character Identity, Fitness Level & Energy */}
              <div
                data-testid="hud-character"
                className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#cbd5e1]"
              >
                <span className="font-semibold text-[#f4f1ea] truncate">
                  {gameState.character.name} · 홈트 Lv.{gameState.fitnessLevel}
                </span>
                <span
                  data-testid="hud-energy"
                  className={`tabular-nums whitespace-nowrap font-medium ${
                    energyPct < 20 ? 'text-[#f87171]' : 'text-[#2dd4bf]'
                  }`}
                >
                  체력 {energyPct}%
                </span>
              </div>

              {/* House Durability & Repair Meter */}
              <div className="mt-2">
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span
                    data-testid="hud-durability"
                    className={`font-medium tabular-nums ${
                      durabilityPct < 65
                        ? 'text-[#f87171]'
                        : durabilityPct < 96
                          ? 'text-[#fbbf24]'
                          : 'text-[#94a3b8]'
                    }`}
                  >
                    집 내구도 {durabilityPct}%
                  </span>
                  {stats.needsRepair && interactionMode !== 'repairing' && (
                    <button
                      type="button"
                      onClick={onRepairHouse}
                      className="text-[#38bdf8] hover:text-[#7dd3fc] font-semibold underline cursor-pointer whitespace-nowrap"
                    >
                      수리 [F] (₩{stats.repairCost.toLocaleString()})
                    </button>
                  )}
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      durabilityPct < 65
                        ? 'bg-[#ef4444]'
                        : durabilityPct < 96
                          ? 'bg-[#f59e0b]'
                          : 'bg-[#38bdf8]'
                    }`}
                    style={{ width: `${durabilityPct}%` }}
                  />
                </div>
              </div>

              {stats.nextStep ? (
                <div className="mt-2">
                  <div className="flex items-center justify-between text-[11px] text-[#a3a8b5] gap-2">
                    <span className="truncate">다음: {stats.nextStep.name}</span>
                    <span className="tabular-nums whitespace-nowrap">
                      {stats.interiorScore}/{stats.nextStep.requiredScore}점 ·{' '}
                      {Math.floor(gameState.money / 1000)}k/
                      {Math.floor(stats.nextStep.moveCost / 1000)}k
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#f59e0b] transition-all duration-300"
                      style={{
                        width: `${Math.round(
                          ((stats.scoreProgress + stats.moneyProgress) / 2) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-2 text-xs text-[#34d399] font-medium">
                  최고 등급 펜트하우스 달성 · 해결 {gameState.troublesSolved}건
                </div>
              )}
            </div>

            {/* Mobile Utility Controls */}
            <div className="pointer-events-auto flex sm:hidden items-center gap-1 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenManual();
                }}
                aria-label="게임 매뉴얼 열기"
                className="w-9 h-9 rounded-lg border border-white/12 bg-[#161920]/92 hover:bg-[#232833] text-[#f4f1ea] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#fbbf24]" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleCamera();
                }}
                aria-label={`카메라 시점 변경 (현재 ${cameraLabel})`}
                className="w-9 h-9 rounded-lg border border-white/12 bg-[#161920]/92 hover:bg-[#232833] text-[#f4f1ea] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#93c5fd]" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={muted ? '소리 켜기' : '소리 끄기'}
                className="w-9 h-9 rounded-lg border border-white/12 bg-[#161920]/92 hover:bg-[#232833] text-[#f4f1ea] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-[#9ca3af]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#f4f1ea]" />
                )}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label="일시정지"
                className="w-9 h-9 rounded-lg border border-white/12 bg-[#161920]/92 hover:bg-[#232833] text-[#f4f1ea] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Early-Game Onboarding Mission Card */}
          {gameState.tutorialStep < 4 && (
            <div
              data-testid="tutorial-card"
              className="pointer-events-auto rounded-xl border border-[#38bdf8]/40 bg-[#15202d]/95 px-3.5 py-2.5 text-[#f4f1ea] shadow-xl sm:max-w-[330px]"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#7dd3fc]">
                  <Compass className="w-3.5 h-3.5" />
                  <span>초보 자취생 가이드</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[#34d399] font-semibold tabular-nums">
                    보상 {TUTORIAL_MISSIONS[gameState.tutorialStep].bonus}
                  </span>
                  <button
                    type="button"
                    onClick={onSkipTutorial}
                    className="text-[#94a3b8] hover:text-white underline cursor-pointer"
                  >
                    건너뛰기
                  </button>
                </div>
              </div>
              <p className="mt-1 text-xs font-bold text-[#f7f4ec]">
                {TUTORIAL_MISSIONS[gameState.tutorialStep].title}
              </p>
              <p className="mt-0.5 text-[11px] text-[#cbd5e1] leading-snug">
                {TUTORIAL_MISSIONS[gameState.tutorialStep].hint}
              </p>
            </div>
          )}
        </div>

        {/* Top-Right Cluster: Desktop Utilities + Active Trouble Alert */}
        <div className="flex flex-col items-stretch sm:items-end gap-2.5">
          <div className="pointer-events-auto hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenManual();
              }}
              aria-label="게임 매뉴얼 열기"
              className="h-9 px-3 rounded-lg border border-white/12 bg-[#161920]/92 hover:bg-[#232833] text-[#f4f1ea] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#fbbf24]" />
              <span>매뉴얼</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              aria-label={`카메라 시점 변경 (현재 ${cameraLabel})`}
              className="h-9 px-3 rounded-lg border border-white/12 bg-[#161920]/92 hover:bg-[#232833] text-[#f4f1ea] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-[#93c5fd]" />
              <span>시점: {cameraLabel}</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? '소리 켜기' : '소리 끄기'}
              className="w-9 h-9 rounded-lg border border-white/12 bg-[#161920]/92 hover:bg-[#232833] text-[#f4f1ea] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#9ca3af]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#f4f1ea]" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="일시정지"
              className="w-9 h-9 rounded-lg border border-white/12 bg-[#161920]/92 hover:bg-[#232833] text-[#f4f1ea] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Active Disaster Banner */}
          {weatherSpec.isDisaster && (
            <div
              data-testid="disaster-alert"
              className="pointer-events-auto w-full sm:w-[310px] rounded-xl border border-[#38bdf8]/45 bg-[#121e2b]/95 px-3 py-2.5 text-[#f4f1ea] shadow-xl"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#7dd3fc]">
                  <SeasonWeatherIcon
                    season={gameState.season}
                    weather={gameState.weather}
                  />
                  <span>
                    {seasonSpec.label} {weatherSpec.label} 경보
                  </span>
                </span>
                <span className="text-[#fbbf24] font-medium tabular-nums">
                  내구도 {durabilityPct}%
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#cbd5e1] leading-snug">
                {weatherSpec.description}
              </p>
            </div>
          )}

          {/* Active Repair / Workout Progress or Trouble Alert or Cozy Status */}
          {interactionMode === 'working_out' ? (
            <div
              data-testid="workout-progress"
              className="pointer-events-auto w-full sm:w-[310px] rounded-xl border border-[#2dd4bf]/45 bg-[#122625]/95 p-3 text-[#f4f1ea] shadow-xl"
            >
              <div className="flex items-center justify-between text-xs text-[#5eead4] mb-1.5 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>{interactionLabel}</span>
                </span>
                <span className="tabular-nums">
                  {Math.round(fixProgress * 100)}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#14b8a6] transition-all duration-100"
                  style={{ width: `${Math.round(fixProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : interactionMode === 'repairing' ? (
            <div className="pointer-events-auto w-full sm:w-[310px] rounded-xl border border-[#38bdf8]/45 bg-[#152230]/95 p-3 text-[#f4f1ea] shadow-xl">
              <div className="flex items-center justify-between text-xs text-[#7dd3fc] mb-1.5 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Hammer className="w-3.5 h-3.5" />
                  <span>집 외벽 &amp; 누수 수리 중...</span>
                </span>
                <span className="tabular-nums">
                  {Math.round(fixProgress * 100)}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-all duration-100"
                  style={{ width: `${Math.round(fixProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : gameState.activeTrouble ? (
            <div className="pointer-events-auto w-full sm:w-[310px] rounded-xl border border-[#f59e0b]/45 bg-[#211d16]/95 p-3 text-[#f4f1ea] shadow-xl">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#fbbf24] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#fbbf24]">
                      귀찮은 일 발생
                    </span>
                    <span className="text-xs font-bold text-[#34d399] tabular-nums">
                      +₩{gameState.activeTrouble.baseReward.toLocaleString()}
                    </span>
                  </div>
                  <h3 className="mt-0.5 text-sm font-bold truncate">
                    {gameState.activeTrouble.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#cfc8ba] leading-snug">
                    {gameState.activeTrouble.description}
                  </p>
                </div>
              </div>

              {interactionMode === 'fixing' ? (
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[11px] text-[#34d399] mb-1">
                    <span>해결하는 중...</span>
                    <span className="tabular-nums">
                      {Math.round(fixProgress * 100)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#22c55e] transition-all duration-100"
                      style={{ width: `${Math.round(fixProgress * 100)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onFixTrouble}
                  className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>바로 해결하고 돈 벌기 [E]</span>
                </button>
              )}
            </div>
          ) : interactionMode !== 'idle' ? (
            <div className="pointer-events-auto self-end rounded-lg border border-white/12 bg-[#161920]/90 px-3.5 py-2 text-xs text-[#d6d3cb] flex items-center gap-2 shadow-lg">
              {interactionMode === 'watching_tv' ? (
                <Tv className="w-3.5 h-3.5 text-[#38bdf8]" />
              ) : (
                <Armchair className="w-3.5 h-3.5 text-[#fbbf24]" />
              )}
              <span>{interactionLabel}</span>
              <span className="text-[#34d399] tabular-nums">
                +₩{stats.passiveTickIncome.toLocaleString()}/4초
              </span>
            </div>
          ) : null}

          {/* Action Feedback Toasts */}
          <div className="flex flex-col items-end gap-1.5">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold shadow-lg border ${
                  t.tone === 'green'
                    ? 'bg-[#122b20]/95 text-[#4ade80] border-[#22c55e]/35'
                    : t.tone === 'red'
                      ? 'bg-[#2d1619]/95 text-[#fca5a5] border-[#ef4444]/35'
                      : 'bg-[#292112]/95 text-[#fcd34d] border-[#f59e0b]/35'
                }`}
              >
                {t.text}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Area: Optional Placement Bar + Shop Drawer + Collapsible Dock */}
      <div className="flex flex-col items-center">
        {shopOpen && !dockCollapsed && (
          <ShopDrawer
            gameState={gameState}
            onBuyFurniture={onBuyFurniture}
            onUpgradeFurniture={onUpgradeFurniture}
            onSelectForMove={onSelectFurnitureForMove}
            onClose={onToggleShop}
          />
        )}

        {/* Compact Home Training Selector Drawer */}
        {workoutOpen && !dockCollapsed && (
          <div
            data-testid="workout-drawer"
            className="pointer-events-auto mb-2 w-full max-w-[680px] rounded-xl border border-[#2dd4bf]/40 bg-[#122021]/96 p-3 text-[#f4f1ea] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 mb-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#5eead4]">
                <Dumbbell className="w-3.5 h-3.5" />
                <span>홈트레이닝 메뉴 ({gameState.character.name} · Lv.{gameState.fitnessLevel})</span>
              </span>
              <span className="text-[#94a3b8] tabular-nums">
                체력 {energyPct}% · 보상 배율 +{stats.fitnessBonusPercent}%
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {WORKOUT_ORDER.map((kind) => {
                const spec = getWorkoutSpec(kind);
                const disabled = gameState.energy < spec.energyCost;
                return (
                  <button
                    key={kind}
                    type="button"
                    disabled={disabled}
                    onClick={() => onStartWorkout(kind)}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      disabled
                        ? 'bg-[#1a2224] border-white/8 text-[#64748b] cursor-not-allowed'
                        : 'bg-[#183130] hover:bg-[#1f413f] border-[#2dd4bf]/30 text-[#f0fdfa] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span>{spec.label}</span>
                      <span className="text-[#2dd4bf] tabular-nums">
                        +{spec.xpGain}XP
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[#99f6e4]/80 tabular-nums">
                      <span>+₩{spec.baseReward.toLocaleString()}</span>
                      <span>-{spec.energyCost}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Placement Helper Bar when in Placement Mode */}
        {placementMode && !dockCollapsed && (
          <div className="pointer-events-auto mb-2 px-4 py-2 rounded-xl border border-[#38bdf8]/40 bg-[#15202e]/95 text-[#f4f1ea] flex flex-wrap items-center gap-3 text-xs shadow-xl">
            <span className="font-semibold text-[#7dd3fc]">
              배치 모드: {selectedSpec ? selectedSpec.name : '가구를 클릭해 선택하세요'}
            </span>
            {selectedItem && (
              <>
                <button
                  type="button"
                  onClick={onRotateSelected}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#243447] hover:bg-[#2f435b] text-white font-medium cursor-pointer whitespace-nowrap"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>회전 [R]</span>
                </button>
                <button
                  type="button"
                  onClick={onSellSelected}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#3b2024] hover:bg-[#52292f] text-[#fca5a5] font-medium cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>처분 (+60%)</span>
                </button>
              </>
            )}
            <span className="text-[#94a3b8]">
              바닥 격자를 클릭해 이동
            </span>
          </div>
        )}

        {/* Collapse / Expand Toggle */}
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setDockCollapsed((v) => !v);
          }}
          className="pointer-events-auto mb-1 px-3 py-1 rounded-t-lg border border-b-0 border-white/12 bg-[#161920]/92 text-[11px] text-[#b5b0a4] hover:text-white inline-flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>컨트롤 열기</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>컨트롤 숨기기</span>
            </>
          )}
        </button>

        {/* Unified Bottom Dock */}
        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[960px] rounded-xl border border-white/14 bg-[#161920]/95 p-2 shadow-2xl flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onTogglePlacement}
              className={`flex-1 min-w-[94px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                placementMode
                  ? 'bg-[#38bdf8] text-[#0f172a]'
                  : 'bg-[#232732] hover:bg-[#2d3240] text-[#f4f1ea]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>{placementMode ? '배치 완료' : '가구 배치'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleShop}
              className={`flex-1 min-w-[94px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                shopOpen
                  ? 'bg-[#f59e0b] text-[#14161b]'
                  : 'bg-[#232732] hover:bg-[#2d3240] text-[#f4f1ea]'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>가구 상점</span>
            </button>

            <button
              type="button"
              onClick={onToggleWorkout}
              className={`flex-1 min-w-[88px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                workoutOpen
                  ? 'bg-[#14b8a6] text-[#091c1a]'
                  : 'bg-[#232732] hover:bg-[#2d3240] text-[#f4f1ea]'
              }`}
            >
              <Dumbbell className="w-4 h-4 text-[#2dd4bf]" />
              <span>홈트</span>
            </button>

            <button
              type="button"
              onClick={onRelaxTv}
              className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-lg bg-[#232732] hover:bg-[#2d3240] text-[#f4f1ea] text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Tv className="w-4 h-4 text-[#93c5fd]" />
              <span>소파 &amp; TV</span>
            </button>

            <button
              type="button"
              onClick={onRepairHouse}
              disabled={!stats.needsRepair}
              className={`flex-1 min-w-[102px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                stats.needsRepair
                  ? 'bg-[#0284c7] hover:bg-[#0ea5e9] text-white cursor-pointer shadow-lg'
                  : 'bg-[#1d2029] text-[#788091] border border-white/5 cursor-not-allowed'
              }`}
            >
              <Hammer className="w-4 h-4" />
              <span>
                {stats.needsRepair
                  ? `수리 (₩${stats.repairCost.toLocaleString()})`
                  : '상태 양호'}
              </span>
            </button>

            {stats.nextStep && (
              <button
                type="button"
                onClick={onMoveHouse}
                disabled={!stats.canMove}
                className={`flex-1 min-w-[108px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  stats.canMove
                    ? 'bg-[#22c55e] hover:bg-[#4ade80] text-[#0f172a] cursor-pointer shadow-lg'
                    : 'bg-[#1d2029] text-[#788091] border border-white/5 cursor-not-allowed'
                }`}
              >
                <Home className="w-4 h-4" />
                <span>
                  {stats.canMove
                    ? `STEP ${stats.nextStep.step} 이사!`
                    : `이사 (₩${Math.floor(stats.nextStep.moveCost / 1000)}k)`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
