'use client';

import { Feather, Flame, Play, Plus, Sparkles, User } from 'lucide-react';
import { DEPTH_LEVELS, LANGUAGES } from '../services/geminiService';
import { MAX_UPLOAD_LABEL } from '../config/uploadConfig';

/**
 * Single horizontal header bar with brand identity, language selector,
 * segmented Depth Level pills, + Upload New PDF / Photo button, and Student Profile card.
 */
export default function NavbarAndProfile({
  selectedLanguage,
  onLanguageChange,
  depthLevel,
  onDepthChange,
  onUploadClick,
  pdfInfo = null,
  learnerName = 'Demo Student',
  xp = 350,
  streakDays = 7,
  onOpenProfile,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#DFDDD2] bg-[#F7F6F0]/90 px-4 py-3 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
        {/* Left: Brand Identity + Active PDF Badge */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#2D5A4C] text-white shadow-2xs">
            <Feather className="h-5 w-5" />
            <Play className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-white p-0.5 text-[#C88A2B] fill-[#C88A2B]" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-[#1F2933] sm:text-lg">
              AnalogyMotion
            </h1>
            <p className="text-[11px] text-slate-500 sm:text-xs">
              Animated Analogy Explainer &amp; Study Studio
            </p>
          </div>
          {pdfInfo && (
            <span className="rounded-full border border-[#C9DDD3] bg-[#DCE6DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F3A2E]">
              {pdfInfo.fileName} • Loaded {pdfInfo.totalPages} pages •{' '}
              {(pdfInfo.totalChars || 0).toLocaleString()} chars
            </span>
          )}
        </div>

        {/* Center-Right Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Language Dropdown Pill */}
          <select
            aria-label="Select explainer language"
            value={selectedLanguage}
            onChange={(e) => onLanguageChange?.(e.target.value)}
            className="rounded-full border border-[#DFDDD2] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1F2933] shadow-2xs transition focus:border-[#2D5A4C] focus:outline-none sm:text-sm"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>

          {/* Segmented Depth Level Pill Group */}
          <div
            className="inline-flex flex-wrap items-center rounded-full border border-[#DFDDD2] bg-white/80 p-0.5"
            role="group"
            aria-label="Select explanation depth level"
          >
            {DEPTH_LEVELS.map((lvl) => {
              const active = depthLevel === lvl.id;
              const displayLabel =
                lvl.id === 'beginner'
                  ? 'Beginner'
                  : lvl.id === 'standard'
                    ? 'Standard Exam'
                    : 'Deep-Dive Mastery';

              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onDepthChange?.(lvl.id)}
                  title={lvl.description}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs transition-all duration-200 ${
                    active
                      ? 'bg-[#DCE6DC] font-medium text-[#1F3A2E]'
                      : 'text-slate-600 hover:text-[#1F2933]'
                  }`}
                >
                  <span>{lvl.emoji}</span>
                  <span>{displayLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Upload New PDF (Any Size) Button */}
          <button
            type="button"
            onClick={onUploadClick}
            title={`Upload New PDF (Any Size — up to ${MAX_UPLOAD_LABEL})`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E3E7DF] px-3.5 py-2 text-xs font-medium text-[#1F2933] transition hover:bg-[#D5DDD0] active:scale-[0.99] sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0 text-[#2D5A4C]" />
            <span>Upload New PDF (Any Size)</span>
          </button>

          {/* Far Right: Compact Student Profile Card */}
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-2.5 rounded-xl border border-[#DFDDD2] bg-white/90 px-3 py-1.5 text-left transition hover:border-[#2D5A4C]/40 hover:bg-white"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DCE6DC] text-[#1F3A2E]">
              <User className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <p className="text-xs font-semibold text-[#1F2933]">{learnerName}</p>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium">
                <span className="inline-flex items-center gap-0.5 text-[#2D5A4C]">
                  <Sparkles className="h-2.5 w-2.5 text-[#C88A2B]" />
                  {xp} XP
                </span>
                <span className="text-slate-300">•</span>
                <span className="inline-flex items-center gap-0.5 text-[#B45309]">
                  <Flame className="h-2.5 w-2.5 fill-[#EA580C] text-[#EA580C]" />
                  {streakDays}d Streak
                </span>
              </div>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
