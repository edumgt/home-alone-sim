'use client';

import React from 'react';
import { Dumbbell, Sparkles, UserRound } from 'lucide-react';
import {
  BODY_BUILD_OPTIONS,
  HAIR_COLOR_SWATCHES,
  HAIR_STYLE_OPTIONS,
  OUTFIT_BOTTOM_SWATCHES,
  OUTFIT_STYLE_OPTIONS,
  OUTFIT_TOP_SWATCHES,
  SKIN_TONE_SWATCHES,
} from '@/lib/game/catalog';
import { CharacterProfile, WorkoutKind } from '@/lib/game/types';
import { CharacterPoseKind } from '@/lib/three/characterModel';

interface CharacterSetupPanelProps {
  profile: CharacterProfile;
  previewPose: CharacterPoseKind;
  onChange: (next: CharacterProfile) => void;
  onPreviewPoseChange: (pose: CharacterPoseKind) => void;
}

const PREVIEW_POSES: Array<{ id: 'idle' | WorkoutKind; label: string }> = [
  { id: 'idle', label: '기본' },
  { id: 'squat', label: '스쿼트' },
  { id: 'dumbbell', label: '덤벨' },
  { id: 'pushup', label: '푸시업' },
  { id: 'jumping_jack', label: '점핑잭' },
];

export default function CharacterSetupPanel({
  profile,
  previewPose,
  onChange,
  onPreviewPoseChange,
}: CharacterSetupPanelProps) {
  const update = (patch: Partial<CharacterProfile>) => {
    onChange({ ...profile, presetId: 'custom', ...patch });
  };

  return (
    <div
      data-testid="character-setup-panel"
      className="mt-3 rounded-xl border border-white/14 bg-[#14171f]/95 p-3.5 text-[#f4f1ea] shadow-2xl max-h-[50vh] overflow-y-auto shop-scroll space-y-3"
    >
      {/* Name input & Headband toggle */}
      <div className="flex flex-wrap items-end gap-2.5">
        <label className="flex-1 min-w-[140px]">
          <span className="flex items-center gap-1 text-[11px] font-medium text-[#b5b0a4] mb-1">
            <UserRound className="w-3.5 h-3.5 text-[#fbbf24]" />
            <span>캐릭터 이름</span>
          </span>
          <input
            type="text"
            value={profile.name}
            maxLength={12}
            onChange={(e) => update({ name: e.target.value })}
            placeholder="이름 입력 (최대 12자)"
            className="w-full rounded-lg border border-white/15 bg-[#1e222d] px-2.5 py-1.5 text-sm text-[#f7f4ec] focus:outline-none focus:border-[#f59e0b]"
          />
        </label>

        <button
          type="button"
          onClick={() => update({ hasHeadband: !profile.hasHeadband })}
          className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            profile.hasHeadband
              ? 'bg-[#0f766e] border-[#2dd4bf]/50 text-white'
              : 'bg-[#1e222d] border-white/15 text-[#cbd5e1] hover:bg-[#272c3a]'
          }`}
        >
          헤어밴드 {profile.hasHeadband ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Live 3D home-training pose preview */}
      <div>
        <div className="flex items-center gap-1 text-[11px] font-medium text-[#b5b0a4] mb-1.5">
          <Dumbbell className="w-3.5 h-3.5 text-[#2dd4bf]" />
          <span>3D 홈트 동작 미리보기</span>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {PREVIEW_POSES.map((p) => {
            const active = previewPose === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onPreviewPoseChange(p.id)}
                className={`py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#14b8a6] text-[#0b1716]'
                    : 'bg-[#1e222d] text-[#cbd5e1] hover:bg-[#282e3d]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hairstyle */}
      <div>
        <span className="flex items-center gap-1 text-[11px] font-medium text-[#b5b0a4] mb-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#93c5fd]" />
          <span>헤어스타일</span>
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {HAIR_STYLE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => update({ hairStyle: opt.id })}
              className={`px-2 py-1.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                profile.hairStyle === opt.id
                  ? 'bg-[#f59e0b] text-[#14161b] border-[#fbbf24] font-semibold'
                  : 'bg-[#1e222d] text-[#d6d3cb] border-white/10 hover:bg-[#282e3d]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Body build & Outfit style */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <span className="block text-[11px] font-medium text-[#b5b0a4] mb-1">
            체형
          </span>
          <div className="grid grid-cols-3 gap-1">
            {BODY_BUILD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => update({ bodyBuild: opt.id })}
                className={`py-1.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  profile.bodyBuild === opt.id
                    ? 'bg-[#38bdf8] text-[#0b1522] border-[#7dd3fc] font-semibold'
                    : 'bg-[#1e222d] text-[#d6d3cb] border-white/10 hover:bg-[#282e3d]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-[11px] font-medium text-[#b5b0a4] mb-1">
            복장 스타일
          </span>
          <div className="grid grid-cols-3 gap-1">
            {OUTFIT_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => update({ outfitStyle: opt.id })}
                className={`py-1.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  profile.outfitStyle === opt.id
                    ? 'bg-[#38bdf8] text-[#0b1522] border-[#7dd3fc] font-semibold'
                    : 'bg-[#1e222d] text-[#d6d3cb] border-white/10 hover:bg-[#282e3d]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Color Swatches */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <span className="block text-[11px] font-medium text-[#b5b0a4] mb-1">
            피부 톤
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SKIN_TONE_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`피부 톤 ${hex}`}
                onClick={() => update({ skinTone: hex })}
                style={{ backgroundColor: hex }}
                className={`w-6 h-6 rounded-md border-2 transition-transform cursor-pointer ${
                  profile.skinTone.toLowerCase() === hex.toLowerCase()
                    ? 'border-[#fbbf24] scale-110'
                    : 'border-white/20 hover:scale-105'
                }`}
              />
            ))}
          </div>
        </div>

        <div>
          <span className="block text-[11px] font-medium text-[#b5b0a4] mb-1">
            헤어 색상
          </span>
          <div className="flex flex-wrap gap-1.5">
            {HAIR_COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`헤어 색상 ${hex}`}
                onClick={() => update({ hairColor: hex })}
                style={{ backgroundColor: hex }}
                className={`w-6 h-6 rounded-md border-2 transition-transform cursor-pointer ${
                  profile.hairColor.toLowerCase() === hex.toLowerCase()
                    ? 'border-[#fbbf24] scale-110'
                    : 'border-white/20 hover:scale-105'
                }`}
              />
            ))}
          </div>
        </div>

        <div>
          <span className="block text-[11px] font-medium text-[#b5b0a4] mb-1">
            상의 색상
          </span>
          <div className="flex flex-wrap gap-1.5">
            {OUTFIT_TOP_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`상의 색상 ${hex}`}
                onClick={() => update({ topColor: hex })}
                style={{ backgroundColor: hex }}
                className={`w-6 h-6 rounded-md border-2 transition-transform cursor-pointer ${
                  profile.topColor.toLowerCase() === hex.toLowerCase()
                    ? 'border-[#fbbf24] scale-110'
                    : 'border-white/20 hover:scale-105'
                }`}
              />
            ))}
          </div>
        </div>

        <div>
          <span className="block text-[11px] font-medium text-[#b5b0a4] mb-1">
            하의 색상
          </span>
          <div className="flex flex-wrap gap-1.5">
            {OUTFIT_BOTTOM_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`하의 색상 ${hex}`}
                onClick={() => update({ bottomColor: hex })}
                style={{ backgroundColor: hex }}
                className={`w-6 h-6 rounded-md border-2 transition-transform cursor-pointer ${
                  profile.bottomColor.toLowerCase() === hex.toLowerCase()
                    ? 'border-[#fbbf24] scale-110'
                    : 'border-white/20 hover:scale-105'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
