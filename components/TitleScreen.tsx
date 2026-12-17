'use client';

import React from 'react';
import { ArrowRight, BookOpen, RotateCcw } from 'lucide-react';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedStep: number;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenManual: () => void;
}

export default function TitleScreen({
  hasSavedGame,
  savedStep,
  onStartNew,
  onContinue,
  onOpenManual,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between">
      {/* Left asymmetric scrim for crisp typography over live 3D diorama */}
      <div
        className="absolute inset-y-0 left-0 w-full md:w-[58%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(18,20,26,0.92) 0%, rgba(18,20,26,0.72) 58%, rgba(18,20,26,0) 100%)',
        }}
      />

      <div className="relative z-10 flex-1 flex items-center px-6 md:px-14 lg:px-20">
        <div className="max-w-lg pointer-events-auto">
          {/* Bespoke inline SVG architectural home emblem */}
          <div className="mb-5">
            <svg
              width="68"
              height="52"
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
            className="text-4xl sm:text-5xl font-bold tracking-tight text-[#f7f4ec] leading-[1.15]"
            style={{ textWrap: 'balance' }}
          >
            나혼자산다
          </h1>

          <p className="mt-4 text-base sm:text-lg text-[#c9c5ba] leading-relaxed">
            가구를 배치하고 소파에서 TV를 즐기세요. 불쑥 찾아오는 일상의
            귀찮은 일들을 해결하며 돈을 모아 더 좋은 가구와 한강뷰
            펜트하우스까지 이사하는 3D 라이프 시뮬레이션입니다.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {hasSavedGame ? (
              <>
                <button
                  type="button"
                  data-start="true"
                  onClick={onContinue}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] font-semibold text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
                >
                  <span>이어서 플레이 (STEP {savedStep})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onStartNew}
                  className="inline-flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#262a34] hover:bg-[#323846] text-[#f4f1ea] border border-white/15 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] font-semibold text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
              >
                <span>집 꾸미기 시작</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenManual}
              className="inline-flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#20242d] hover:bg-[#2b303c] text-[#e2e8f0] border border-white/15 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4 text-[#93c5fd]" />
              <span>게임 매뉴얼</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single flat, borderless control hint footer */}
      <div className="relative z-10 px-6 md:px-14 lg:px-20 pb-6">
        <p className="text-xs sm:text-sm text-[#9ca3af] tracking-wide">
          WASD / 방향키 이동 · 가구 클릭 휴식 &amp; TV 시청 · E / Space 귀찮은 일 해결 · R 가구 회전
        </p>
      </div>
    </div>
  );
}
