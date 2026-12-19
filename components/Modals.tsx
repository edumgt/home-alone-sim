'use client';

import React from 'react';
import { Home, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { getHouseStep } from '@/lib/game/catalog';
import { GameState } from '@/lib/game/types';

interface PauseModalProps {
  onResume: () => void;
  onEditCharacter: () => void;
  onOpenManual: () => void;
  onRestart: () => void;
  onToTitle: () => void;
}

export function PauseModal({
  onResume,
  onEditCharacter,
  onOpenManual,
  onRestart,
  onToTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="게임 일시정지"
        className="w-full max-w-sm rounded-xl border border-white/15 bg-[#1a1d24] p-6 text-[#f4f1ea] shadow-2xl"
      >
        <h2 className="text-xl font-bold text-center">일시정지</h2>
        <p className="mt-1.5 text-sm text-center text-[#9ca3af]">
          잠시 쉬었다가 다시 집을 꾸며보세요.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] font-semibold text-sm transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>계속하기</span>
          </button>

          <button
            type="button"
            onClick={onEditCharacter}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#134e4a] hover:bg-[#0f766e] text-[#f0fdfa] border border-[#2dd4bf]/30 text-sm font-medium transition-colors cursor-pointer"
          >
            <span>캐릭터 설정 변경</span>
          </button>

          <button
            type="button"
            onClick={onOpenManual}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#252934] hover:bg-[#303543] text-[#f4f1ea] border border-white/10 text-sm font-medium transition-colors cursor-pointer"
          >
            <span>게임 매뉴얼 보기</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#252934] hover:bg-[#303543] text-[#f4f1ea] border border-white/10 text-sm font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>처음부터 다시 시작</span>
          </button>

          <button
            type="button"
            onClick={onToTitle}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-transparent hover:bg-white/5 text-[#9ca3af] hover:text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>타이틀 화면으로</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface HouseMovedModalProps {
  gameState: GameState;
  isFinalPenthouse: boolean;
  onContinuePlaying: () => void;
  onRestart: () => void;
}

export function HouseMovedModal({
  gameState,
  isFinalPenthouse,
  onContinuePlaying,
  onRestart,
}: HouseMovedModalProps) {
  const house = getHouseStep(gameState.houseStep);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isFinalPenthouse ? '펜트하우스 입주 축하' : '이사 완료'}
        className="w-full max-w-md rounded-xl border border-[#f59e0b]/40 bg-[#1a1d24] p-6 text-[#f4f1ea] shadow-2xl"
      >
        <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-[#f59e0b]/15 text-[#fbbf24] mx-auto">
          {isFinalPenthouse ? (
            <Trophy className="w-6 h-6" />
          ) : (
            <Sparkles className="w-6 h-6" />
          )}
        </div>

        <p className="mt-3 text-xs font-medium text-center text-[#fbbf24]">
          STEP {house.step} 입주 완료
        </p>
        <h2 className="mt-1 text-2xl font-bold text-center text-[#f7f4ec]">
          {house.name}
        </h2>
        <p className="mt-2 text-sm text-center text-[#b7bcc8] leading-relaxed">
          {house.subtitle}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-lg bg-[#222631] p-3 border border-white/10">
            <div className="text-[11px] text-[#9ca3af]">집 크기</div>
            <div className="mt-1 text-base font-bold tabular-nums">
              {house.gridW}x{house.gridD}m
            </div>
          </div>
          <div className="rounded-lg bg-[#222631] p-3 border border-white/10">
            <div className="text-[11px] text-[#9ca3af]">해결한 일</div>
            <div className="mt-1 text-base font-bold tabular-nums">
              {gameState.troublesSolved}건
            </div>
          </div>
          <div className="rounded-lg bg-[#222631] p-3 border border-white/10">
            <div className="text-[11px] text-[#9ca3af]">집들이 보너스</div>
            <div className="mt-1 text-base font-bold text-[#34d399] tabular-nums">
              +₩{(house.housewarmingBonus / 10000).toFixed(1)}만
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onContinuePlaying}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] font-semibold text-sm transition-colors cursor-pointer"
          >
            <span>
              {isFinalPenthouse ? '펜트하우스 계속 꾸미기' : '새 집 둘러보기'}
            </span>
          </button>

          {isFinalPenthouse && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#252934] hover:bg-[#303543] text-[#e2e8f0] text-sm font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>새 게임 시작하기</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
