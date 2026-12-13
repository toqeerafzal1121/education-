'use client';

import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { cleanMathSymbols } from '../services/geminiService';
import { playEurekaChime, playPencilWhoosh } from '../utils/soundEffects';

const ANALOGY_BADGE_PALETTES = [
  'bg-[#DCE6DC] text-[#1F3A2E] border-[#BBD0BB]',
  'bg-[#FDF0D5] text-[#8A5A12] border-[#EBD19B]',
  'bg-[#FDECE4] text-[#9A3412] border-[#F4CBB8]',
  'bg-[#E3ECEF] text-[#1E3A4C] border-[#C1D5DC]',
];

function getAnalogyBadgeClass(themeLabel = '') {
  const sum = String(themeLabel)
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return ANALOGY_BADGE_PALETTES[sum % ANALOGY_BADGE_PALETTES.length];
}

/**
 * Topic-Specific Animated SVG & Pipeline Diagram on a #FAF8F3 warm cream dot-grid.
 * Features hand-drawn ink strokes (#1F2933), soft sage/amber/terracotta fills,
 * drawing SVG arrows, moving tokens, and sequential Beats 1-3.
 */
export default function WhiteboardDiagram({
  scene,
  analogyTheme = 'Everyday Real-World Analogy',
  surfaceMode = 'whiteboard',
  activeBeatIndex = 0,
  isPlaying = false,
  isSfxMuted = false,
}) {
  const beats = useMemo(() => {
    if (!scene) return [];
    if (scene.beat1 && scene.beat2 && scene.beat3) {
      return [scene.beat1, scene.beat2, scene.beat3];
    }
    return (scene.beats || []).slice(0, 3);
  }, [scene]);

  const isWhiteboard = surfaceMode === 'whiteboard';
  const badgeColor = getAnalogyBadgeClass(analogyTheme);

  const lastPlayedBeatKeyRef = useRef('');

  useEffect(() => {
    if (!isPlaying || isSfxMuted || !scene) return;
    const beat = beats[activeBeatIndex];
    if (!beat) return;

    const key = `${scene.sceneNumber}-${activeBeatIndex}`;
    if (lastPlayedBeatKeyRef.current === key) return;
    lastPlayedBeatKeyRef.current = key;

    if (beat.visualEffect === 'eureka_burst' || activeBeatIndex === 2) {
      playPencilWhoosh();
      const timer = window.setTimeout(() => playEurekaChime(), 120);
      return () => window.clearTimeout(timer);
    }

    playPencilWhoosh();
    return undefined;
  }, [activeBeatIndex, beats, isPlaying, isSfxMuted, scene]);

  if (!scene) return null;

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border p-3 transition-all duration-300 sm:p-4 ${
        isWhiteboard
          ? 'border-[#DFDDD2] text-[#1F2933]'
          : 'border-slate-700 text-slate-100'
      }`}
      style={{
        backgroundColor: isWhiteboard ? '#FAF8F3' : '#1e293b',
        backgroundImage: isWhiteboard
          ? 'radial-gradient(rgba(31, 41, 51, 0.14) 1.15px, transparent 1.15px)'
          : 'radial-gradient(rgba(226, 232, 240, 0.14) 1.15px, transparent 1.15px)',
        backgroundSize: '18px 18px',
      }}
    >
      {/* Top Analogy Flow Strip */}
      <div
        className={`flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs ${
          isWhiteboard
            ? 'border-[#DFDDD2] bg-white/90 text-[#1F2933]'
            : 'border-slate-700 bg-slate-900/80 text-slate-200'
        }`}
      >
        <div className="flex items-center gap-1.5 font-semibold">
          <span className="text-[10px] uppercase tracking-wider text-slate-500">From</span>
          <span className="max-w-[130px] truncate sm:max-w-[175px]">
            {cleanMathSymbols(scene.leftNodeLabel)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <ArrowRight className="h-3.5 w-3.5 text-[#2D5A4C]" />
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeColor}`}
          >
            {cleanMathSymbols(scene.movingItemLabel)}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-[#2D5A4C]" />
        </div>

        <div className="flex items-center gap-1.5 font-semibold">
          <span className="text-[10px] uppercase tracking-wider text-slate-500">To</span>
          <span className="max-w-[130px] truncate sm:max-w-[175px]">
            {cleanMathSymbols(scene.rightNodeLabel)}
          </span>
        </div>
      </div>

      {/* Structured 3-Column Horizontal Beat Pipeline */}
      <div className="my-auto grid min-h-0 flex-1 grid-cols-[1fr_24px_1fr_24px_1fr] items-center gap-1 py-2 sm:grid-cols-[1fr_38px_1fr_38px_1fr] sm:gap-1.5">
        {beats.map((beat, idx) => {
          const isFuture = idx > activeBeatIndex;
          const isCurrent = idx === activeBeatIndex;
          const isCompleted = idx < activeBeatIndex;
          const isEurekaBurst =
            !isFuture &&
            (beat.visualEffect === 'eureka_burst' ||
              (idx === 2 && activeBeatIndex >= 2));

          return (
            <div key={`slot-${scene.sceneNumber}-${idx}`} className="contents">
              {idx > 0 && (
                <div className="relative flex h-24 items-center justify-center">
                  {idx <= activeBeatIndex ? (
                    <div className="relative flex w-full items-center justify-center">
                      <svg
                        viewBox="0 0 48 28"
                        className="h-7 w-full overflow-visible"
                        aria-hidden="true"
                      >
                        <motion.path
                          d="M 2 14 L 40 14"
                          fill="none"
                          stroke={isCurrent ? '#C88A2B' : '#2D5A4C'}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.4, ease: 'easeOut' }}
                        />
                        <motion.path
                          d="M 34 8 L 42 14 L 34 20"
                          fill="none"
                          stroke={isCurrent ? '#C88A2B' : '#2D5A4C'}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.22, delay: 0.25 }}
                        />
                      </svg>

                      {isCurrent && (
                        <motion.span
                          key={`dock-${scene.sceneNumber}-${idx}`}
                          initial={{ x: -16, opacity: 0, scale: 0.85 }}
                          animate={{
                            x: [-16, 4, 18],
                            opacity: [0, 1, 0],
                            scale: [0.85, 1.04, 0.75],
                          }}
                          transition={{ duration: 0.75, ease: 'easeOut' }}
                          className={`pointer-events-none absolute -top-4 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[9px] font-bold shadow-xs ${badgeColor}`}
                        >
                          {cleanMathSymbols(scene.movingItemLabel)}
                        </motion.span>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`h-0.5 w-full border-t-2 border-dashed ${
                        isWhiteboard ? 'border-[#DFDDD2]' : 'border-slate-600'
                      } opacity-65`}
                    />
                  )}
                </div>
              )}

              {isFuture ? (
                <div
                  className={`flex h-full max-h-[205px] min-h-[136px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-2.5 text-center opacity-35 ${
                    isWhiteboard
                      ? 'border-[#C9C6B8] bg-white/50 text-slate-500'
                      : 'border-slate-500 bg-slate-900/30 text-slate-400'
                  }`}
                >
                  <span className="rounded-full border border-current px-2 py-0.5 text-[10px] font-bold">
                    Beat {idx + 1}
                  </span>
                  <span className="mt-1.5 text-[11px] font-medium">Up Next...</span>
                </div>
              ) : (
                <motion.div
                  key={`card-${scene.sceneNumber}-${idx}`}
                  initial={
                    beat.visualEffect === 'slide_in'
                      ? { opacity: 0, x: -12, scale: 0.96 }
                      : { opacity: 0, y: 8, scale: 0.94 }
                  }
                  animate={{
                    opacity: 1,
                    x: 0,
                    y: 0,
                    scale: isCurrent ? 1.02 : 1,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 240,
                    damping: 22,
                  }}
                  className={`relative flex h-full max-h-[205px] min-h-[136px] flex-col justify-between rounded-2xl border-2 p-2.5 transition-all duration-300 sm:p-3.5 ${
                    isWhiteboard ? 'bg-white' : 'bg-slate-900'
                  } ${
                    isCurrent
                      ? 'border-[#C88A2B] ring-2 ring-[#C88A2B]/25 shadow-sm'
                      : isCompleted
                        ? isWhiteboard
                          ? 'border-[#2D5A4C]/55 bg-[#F8FAF8]'
                          : 'border-emerald-500/40'
                        : 'border-[#1F2933]'
                  }`}
                >
                  {isEurekaBurst && isCurrent && <EurekaSparkleBurst />}

                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isCurrent
                          ? 'bg-[#FDF0D5] text-[#8A5A12]'
                          : 'bg-[#DCE6DC] text-[#1F3A2E]'
                      }`}
                    >
                      {isCurrent && <Sparkles className="h-2.5 w-2.5 text-[#C88A2B]" />}
                      Beat {idx + 1}
                    </span>

                    {isCompleted && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        title="Completed"
                      >
                        <CheckCircle2 className="h-4 w-4 text-[#2D5A4C]" />
                      </motion.span>
                    )}
                  </div>

                  <h4
                    className={`mt-1.5 font-serif text-xs font-bold leading-tight sm:text-sm ${
                      isWhiteboard ? 'text-[#1F2933]' : 'text-white'
                    }`}
                  >
                    {cleanMathSymbols(beat.blockTitle)}
                  </h4>

                  <div
                    className={`mt-2 max-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border px-2 py-2 font-mono text-[10px] font-semibold leading-snug tabular-nums sm:px-2.5 sm:text-[11px] ${
                      isWhiteboard
                        ? isCurrent
                          ? 'border-[#EBD19B] bg-[#FDF6EA] text-[#1F2933]'
                          : 'border-[#DFDDD2] bg-[#FAF8F3] text-[#1F2933]'
                        : isCurrent
                          ? 'border-amber-500/35 bg-amber-500/10 text-amber-100'
                          : 'border-slate-700 bg-slate-950/70 text-slate-300'
                    }`}
                  >
                    {cleanMathSymbols(beat.blockDetail)}
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
      </div>

      {/* Subtle Bottom Board Footer */}
      <div className="flex shrink-0 items-center justify-between gap-2 text-[10px] font-medium text-slate-500">
        <span className="truncate">
          {scene.analogyHook
            ? scene.analogyHook
            : scene.diagramType
              ? `${String(scene.diagramType).replace(/_/g, ' ')} • Scene ${scene.sceneNumber}`
              : `Scene ${scene.sceneNumber} Sketch`}
        </span>
        <span className="shrink-0">
          Beat {activeBeatIndex + 1} of {beats.length || 3} active
        </span>
      </div>
    </div>
  );
}

function EurekaSparkleBurst() {
  const rays = [
    [16, 4, 16, 0],
    [28, 8, 32, 4],
    [32, 18, 36, 18],
    [4, 8, 0, 4],
    [0, 18, -4, 18],
  ];

  return (
    <motion.svg
      viewBox="-6 -4 44 30"
      className="pointer-events-none absolute -right-3 -top-3 z-20 h-9 w-11 overflow-visible"
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 280, damping: 18 }}
      aria-hidden="true"
    >
      {rays.map(([x1, y1, x2, y2], idx) => (
        <motion.line
          key={idx}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#C88A2B"
          strokeWidth="2.4"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.4, delay: idx * 0.04 }}
        />
      ))}
    </motion.svg>
  );
}
