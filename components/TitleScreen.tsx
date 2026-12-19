'use client';

import React from 'react';
import {
  ArrowRight,
  BookOpen,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { CHARACTER_PRESETS } from '@/lib/game/catalog';
import { CharacterProfile } from '@/lib/game/types';
import { CharacterPoseKind } from '@/lib/three/characterModel';
import CharacterSetupPanel from './CharacterSetupPanel';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedStep: number;
  selectedProfile: CharacterProfile;
  setupExpanded: boolean;
  previewPose: CharacterPoseKind;
  onSelectProfile: (profile: CharacterProfile) => void;
  onToggleSetup: () => void;
  onPreviewPoseChange: (pose: CharacterPoseKind) => void;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenManual: () => void;
}

export default function TitleScreen({
  hasSavedGame,
  savedStep,
  selectedProfile,
  setupExpanded,
  previewPose,
  onSelectProfile,
  onToggleSetup,
  onPreviewPoseChange,
  onStartNew,
  onContinue,
  onOpenManual,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between">
      {/* Mobile uniform scrim for legibility across full width */}
      <div className="absolute inset-0 bg-[#101218]/78 md:hidden pointer-events-none" />
      {/* Desktop left asymmetric scrim for crisp typography over live 3D diorama */}
      <div
        className="hidden md:block absolute inset-y-0 left-0 w-[60%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(16,18,24,0.94) 0%, rgba(16,18,24,0.78) 60%, rgba(16,18,24,0) 100%)',
        }}
      />

      <div className="relative z-10 flex-1 flex items-center px-5 sm:px-8 md:px-14 lg:px-20 overflow-y-auto py-4">
        <div className="w-full max-w-[500px] pointer-events-auto">
          {/* Bespoke inline SVG architectural home emblem */}
          <div className="mb-3">
            <svg
              width="58"
              height="44"
              viewBox="0 0 68 52"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M6 25L34 5L62 25"
                stroke="#f59e0b"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M14 22V45H54V22"
                stroke="#f4f1ea"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x="22"
                y="31"
                width="24"
                height="9"
                rx="2"
                fill="#e07a5f"
              />
              <rect x="20" y="29" width="5" height="11" rx="1.5" fill="#f4f1ea" />
              <rect x="43" y="29" width="5" height="11" rx="1.5" fill="#f4f1ea" />
            </svg>
          </div>

          <h1
            className="text-4xl sm:text-5xl font-bold tracking-tight text-[#f7f4ec] leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            나혼자산다
          </h1>

          <p className="mt-2.5 text-sm sm:text-base text-[#c9c5ba] leading-relaxed">
            나만의 캐릭터를 꾸미고 홈트레이닝부터 가구 배치, TV 휴식, 한강뷰
            펜트하우스 이사까지 즐기는 3D 자취 라이프 시뮬레이션입니다.
          </p>

          {/* Character Preset Picker */}
          <div className="mt-5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-[#e2e8f0]">
                캐릭터 선택 ({selectedProfile.name})
              </span>
              <button
                type="button"
                onClick={onToggleSetup}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fbbf24] hover:text-[#fcd34d] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{setupExpanded ? '세부 설정 접기' : '캐릭터 세부 설정'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CHARACTER_PRESETS.map((preset) => {
                const isSelected = selectedProfile.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-preset={preset.id}
                    onClick={() => onSelectProfile({ ...preset.profile })}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#252b38] border-[#f59e0b] text-[#f7f4ec]'
                        : 'bg-[#171a22]/90 border-white/12 text-[#cbd5e1] hover:bg-[#202531]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/25"
                        style={{ backgroundColor: preset.profile.topColor }}
                      />
                      <span className="text-xs font-bold truncate">
                        {preset.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-[#a3a8b5] truncate">
                      {preset.tagline}
                    </p>
                  </button>
                );
              })}
            </div>

            {setupExpanded && (
              <CharacterSetupPanel
                profile={selectedProfile}
                previewPose={previewPose}
                onChange={onSelectProfile}
                onPreviewPoseChange={onPreviewPoseChange}
              />
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {hasSavedGame ? (
              <>
                <button
                  type="button"
                  data-start="true"
                  onClick={onContinue}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
                >
                  <span>이어서 플레이 (STEP {savedStep})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onStartNew}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg bg-[#262a34] hover:bg-[#323846] text-[#f4f1ea] border border-white/15 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>새로 시작</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onStartNew}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
              >
                <span>{selectedProfile.name}(으)로 시작하기</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenManual}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg bg-[#20242d] hover:bg-[#2b303c] text-[#e2e8f0] border border-white/15 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4 text-[#93c5fd]" />
              <span>게임 매뉴얼</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single flat, borderless control hint footer */}
      <div className="relative z-10 px-5 sm:px-8 md:px-14 lg:px-20 pb-4">
        <p className="text-[11px] sm:text-xs text-[#9ca3af] tracking-wide">
          WASD / 방향키 이동 · E 귀찮은 일 해결 · F 집 수리 · T 홈트레이닝 · R
          가구 회전
        </p>
      </div>
    </div>
  );
}
