'use client';

import React from 'react';
import {
  BookOpen,
  CloudLightning,
  Gamepad2,
  Home,
  LayoutGrid,
  RotateCcw,
  Wrench,
  X,
} from 'lucide-react';
import { HOUSE_STEPS } from '@/lib/game/catalog';

interface ManualModalProps {
  inGame: boolean;
  onClose: () => void;
  onRestartTutorial?: () => void;
}

export default function ManualModal({
  inGame,
  onClose,
  onRestartTutorial,
}: ManualModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="나혼자산다 게임 매뉴얼"
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl border border-white/15 bg-[#181b22] text-[#f4f1ea] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#f59e0b]" />
            <h2 className="text-lg font-bold text-[#f7f4ec]">
              나혼자산다 게임 매뉴얼
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="매뉴얼 닫기"
            className="p-1.5 rounded-lg text-[#b5b0a4] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Manual Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-sm leading-relaxed shop-scroll">
          {/* 1. Controls */}
          <section className="rounded-lg border border-white/10 bg-[#20242e] p-4">
            <div className="flex items-center gap-2 text-[#93c5fd] font-semibold">
              <Gamepad2 className="w-4 h-4" />
              <h3>1. 기본 조작 방법</h3>
            </div>
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-[#d6d3cb]">
              <div>
                <span className="font-semibold text-[#f7f4ec]">캐릭터 이동:</span>{' '}
                WASD / 방향키 또는 바닥 클릭
              </div>
              <div>
                <span className="font-semibold text-[#f7f4ec]">카메라 조작:</span>{' '}
                마우스 드래그 회전 · 휠 확대/축소
              </div>
              <div>
                <span className="font-semibold text-[#f7f4ec]">가구 사용:</span>{' '}
                의자·소파·TV 클릭 시 앉아서 시청
              </div>
              <div>
                <span className="font-semibold text-[#f7f4ec]">가구 배치:</span>{' '}
                배치 모드에서 바닥 클릭 이동 · R 키 회전
              </div>
              <div>
                <span className="font-semibold text-[#f7f4ec]">집 수리:</span>{' '}
                F 키 또는 [집 수리] 버튼 · 손상된 벽 클릭
              </div>
              <div>
                <span className="font-semibold text-[#f7f4ec]">홈트레이닝:</span>{' '}
                T 키 또는 하단 [홈트] 메뉴 (스쿼트·푸시업·덤벨·점핑잭)
              </div>
            </div>
          </section>

          {/* 2. Core Money Loop */}
          <section className="rounded-lg border border-white/10 bg-[#20242e] p-4">
            <div className="flex items-center gap-2 text-[#fbbf24] font-semibold">
              <Wrench className="w-4 h-4" />
              <h3>2. 돈 버는 법 — 귀찮은 일 해결 &amp; 휴식</h3>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-[#d6d3cb] list-disc pl-5">
              <li>
                생활하다 보면 <strong className="text-white">택배 폭탄, 바닥 먼지, TV 전파 방해, 물 엎질러짐</strong> 같은 귀찮은 일이 수시로 생깁니다.
              </li>
              <li>
                방 안의 빛나는 마커를 클릭하거나 <strong className="text-white">E / Space 키</strong>를 눌러 해결하면 큰 보상을 받습니다.
              </li>
              <li>
                소파나 의자에 앉아 TV를 보는 중에는 <strong className="text-white">4초마다 휴식 보너스</strong>가 자동으로 들어옵니다.
              </li>
            </ul>
          </section>

          {/* 3. Furniture Upgrades */}
          <section className="rounded-lg border border-white/10 bg-[#20242e] p-4">
            <div className="flex items-center gap-2 text-[#34d399] font-semibold">
              <LayoutGrid className="w-4 h-4" />
              <h3>3. 가구 구매 &amp; 4단계 업그레이드</h3>
            </div>
            <p className="mt-2 text-xs sm:text-sm text-[#d6d3cb]">
              하단 <strong className="text-white">[가구 상점]</strong>에서 새 가구(의자·소파·TV·테이블·조명·화분)를 들이거나, 기존 가구를 최대 4단계 고급 모델로 업그레이드할 수 있습니다. 인테리어 점수가 오를수록{' '}
              <strong className="text-[#fbbf24]">귀찮은 일 보상 배율</strong>도 함께 커집니다.
            </p>
          </section>

          {/* 4. Seasons, Weather Disasters & House Repair */}
          <section className="rounded-lg border border-white/10 bg-[#20242e] p-4">
            <div className="flex items-center gap-2 text-[#38bdf8] font-semibold">
              <CloudLightning className="w-4 h-4" />
              <h3>4. 4계절 변화 · 자연재해 &amp; 집 수리</h3>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-[#d6d3cb] list-disc pl-5">
              <li>
                집 밖 마당은 <strong className="text-white">봄(벚꽃) · 여름(녹음) · 가을(단풍) · 겨울(눈)</strong> 4계절로 순환하며, 계절에 따라 <strong className="text-white">폭우, 태풍, 우박, 천둥번개</strong>가 발생합니다.
              </li>
              <li>
                자연재해가 닥치면 <strong className="text-white">집 내구도</strong>가 줄어들고 벽면 균열과 누수가 나타납니다. 내구도가 65% 아래로 떨어지면 보상 배율이 줄어듭니다.
              </li>
              <li>
                <strong className="text-white">F 키</strong>나 <strong className="text-white">[집 수리]</strong> 버튼을 눌러 집을 보수하면 내구도가 100%로 복구됩니다. (자금이 부족할 때도 보유 자금 한도 내 응급 수리가 가능합니다!)
              </li>
            </ul>
          </section>

          {/* 5. Character & Home Training */}
          <section className="rounded-lg border border-white/10 bg-[#20242e] p-4">
            <div className="flex items-center gap-2 text-[#2dd4bf] font-semibold">
              <Gamepad2 className="w-4 h-4" />
              <h3>5. 캐릭터 커스터마이징 &amp; 홈트레이닝</h3>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-[#d6d3cb] list-disc pl-5">
              <li>
                시작 화면에서 4명의 기본 캐릭터를 고르거나{' '}
                <strong className="text-white">세부 설정</strong>으로 이름, 헤어,
                체형, 복장, 색상, 헤어밴드를 직접 설정하고 3D 홈트 동작을 미리 볼
                수 있습니다.
              </li>
              <li>
                게임 중 하단 <strong className="text-white">[홈트]</strong>{' '}
                메뉴로 <strong className="text-white">스쿼트·푸시업·덤벨 컬·점핑잭</strong>을
                실행하면 요가 매트와 덤벨이 등장하며 오운완 보상과 체력 경험치를
                받습니다.
              </li>
              <li>
                체력 레벨이 오를수록 모든 보상 배율이 함께 커지며, 소파나
                의자에서 휴식하면 <strong className="text-white">체력(에너지)</strong>이
                빠르게 회복됩니다.
              </li>
            </ul>
          </section>

          {/* 6. House Progression */}
          <section className="rounded-lg border border-white/10 bg-[#20242e] p-4">
            <div className="flex items-center gap-2 text-[#f472b6] font-semibold">
              <Home className="w-4 h-4" />
              <h3>6. 단계별 집 이사 목표 (STEP 1 ~ 4)</h3>
            </div>
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {HOUSE_STEPS.map((h) => (
                <div
                  key={h.step}
                  className="rounded-md bg-[#161920] px-3 py-2 border border-white/5 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-[#f7f4ec]">
                    <span>
                      STEP {h.step}. {h.name}
                    </span>
                    <span className="tabular-nums text-[#93c5fd]">
                      {h.gridW}x{h.gridD}m
                    </span>
                  </div>
                  <div className="mt-0.5 text-[#a3a8b5] tabular-nums">
                    {h.step === 1
                      ? '기본 시작 자취방'
                      : `조건: 인테리어 ${h.requiredScore}점 · 자금 ₩${h.moveCost.toLocaleString()}`}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-white/10 bg-[#14171d] shrink-0">
          {inGame && onRestartTutorial ? (
            <button
              type="button"
              onClick={onRestartTutorial}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#252934] hover:bg-[#313746] text-[#e2e8f0] text-xs font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>초반 가이드 미션 다시 보기</span>
            </button>
          ) : (
            <span className="text-xs text-[#9ca3af]">
              새 게임을 시작하면 초반 가이드 미션이 함께 진행됩니다.
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b] text-sm font-semibold transition-colors cursor-pointer"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
}
