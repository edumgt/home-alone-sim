'use client';

import React, { useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  Move,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  FURNITURE_CATALOG,
  FURNITURE_CATEGORIES,
  getTierSpec,
} from '@/lib/game/catalog';
import { FurnitureCategory, GameState } from '@/lib/game/types';

interface ShopDrawerProps {
  gameState: GameState;
  onBuyFurniture: (category: FurnitureCategory) => void;
  onUpgradeFurniture: (furnitureId: string) => void;
  onSelectForMove: (furnitureId: string) => void;
  onClose: () => void;
}

export default function ShopDrawer({
  gameState,
  onBuyFurniture,
  onUpgradeFurniture,
  onSelectForMove,
  onClose,
}: ShopDrawerProps) {
  const [tab, setTab] = useState<'upgrade' | 'buy'>('upgrade');

  return (
    <div
      className="w-full max-w-[940px] mx-auto mb-2.5 rounded-xl border border-white/15 bg-[#181b22]/96 text-[#f4f1ea] shadow-2xl pointer-events-auto"
      role="dialog"
      aria-label="가구 상점 및 업그레이드"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#f59e0b]" />
          <span className="text-sm font-semibold whitespace-nowrap">
            가구 상점 &amp; 인테리어 업그레이드
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#101217]">
          <button
            type="button"
            onClick={() => setTab('upgrade')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'upgrade'
                ? 'bg-[#f59e0b] text-[#14161b]'
                : 'text-[#b5b0a4] hover:text-white'
            }`}
          >
            보유 가구 업그레이드 ({gameState.furniture.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('buy')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'buy'
                ? 'bg-[#f59e0b] text-[#14161b]'
                : 'text-[#b5b0a4] hover:text-white'
            }`}
          >
            새 가구 들이기
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="상점 닫기"
          className="p-1.5 rounded-lg text-[#b5b0a4] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Horizontal Card List */}
      <div className="p-3 overflow-x-auto shop-scroll">
        {tab === 'upgrade' ? (
          <div className="flex items-stretch gap-3 min-w-max">
            {gameState.furniture.map((item) => {
              const catSpec = FURNITURE_CATALOG[item.category];
              const currentSpec = getTierSpec(item.category, item.tier);
              const isMax = item.tier >= catSpec.tiers.length;
              const nextSpec = !isMax
                ? getTierSpec(item.category, item.tier + 1)
                : null;
              const canAfford =
                nextSpec !== null && gameState.money >= nextSpec.price;

              return (
                <div
                  key={item.id}
                  className="w-[238px] shrink-0 rounded-lg border border-white/10 bg-[#20242e] p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#a3a8b5]">
                      <span>
                        {catSpec.label} · {item.tier}단계
                      </span>
                      <span className="tabular-nums text-[#fbbf24]">
                        +{currentSpec.comfortScore}점
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[#f7f4ec] truncate">
                      {currentSpec.name}
                    </h3>
                    {nextSpec ? (
                      <p className="mt-1 text-xs text-[#b7bcc8] leading-snug">
                        다음: {nextSpec.name} (+
                        {nextSpec.comfortScore - currentSpec.comfortScore}점)
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-[#34d399]">
                        최고 등급 가구입니다
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isMax ? (
                      <span className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-md bg-[#163128] text-[#34d399] text-xs font-medium whitespace-nowrap">
                        <Check className="w-3.5 h-3.5" />
                        <span>최고 등급</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onUpgradeFurniture(item.id)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          canAfford
                            ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#14161b]'
                            : 'bg-[#2a2f3b] text-[#7c8291] cursor-not-allowed'
                        }`}
                      >
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span className="tabular-nums">
                          ₩{nextSpec!.price.toLocaleString()}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectForMove(item.id)}
                      aria-label={`${currentSpec.name} 위치 이동`}
                      title="위치 이동"
                      className="p-2 rounded-md bg-[#2b303c] hover:bg-[#383f4f] text-[#e2e8f0] transition-colors cursor-pointer"
                    >
                      <Move className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-stretch gap-3 min-w-max">
            {FURNITURE_CATEGORIES.map((category) => {
              const catSpec = FURNITURE_CATALOG[category];
              const tier1 = getTierSpec(category, 1);
              const canAfford = gameState.money >= tier1.price;

              return (
                <div
                  key={category}
                  className="w-[228px] shrink-0 rounded-lg border border-white/10 bg-[#20242e] p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#a3a8b5]">
                      <span>{catSpec.label}</span>
                      <span className="tabular-nums text-[#fbbf24]">
                        +{tier1.comfortScore}점
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[#f7f4ec] truncate">
                      {tier1.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#9ca3af] truncate">
                      {catSpec.roleLabel}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyFurniture(category)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      canAfford
                        ? 'bg-[#22c55e] hover:bg-[#4ade80] text-[#0f172a]'
                        : 'bg-[#2a2f3b] text-[#7c8291] cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      구매 · ₩{tier1.price.toLocaleString()}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
