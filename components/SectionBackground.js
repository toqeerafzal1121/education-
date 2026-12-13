'use client';

import { useEffect } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from 'framer-motion';

function resolveThemeKey(section) {
  switch (section) {
    case 'home':
    case 'profile':
    case 'auth':
      return 'home';
    case 'hub':
    case 'exam-hub':
      return 'exam-hub';
    case 'evaluate':
    case 'learn':
      return 'evaluate';
    case 'studio':
      return 'studio';
    case 'progress':
      return 'progress';
    case 'buddy':
    case 'motivational-buddy':
      return 'buddy';
    default:
      return 'home';
  }
}

const KNOWLEDGE_MOTES = [
  { left: '12%', top: '76%', size: 7, delay: 0, dur: 9, tone: 'bg-emerald-500/35' },
  { left: '24%', top: '82%', size: 5, delay: 1.4, dur: 11, tone: 'bg-amber-500/40' },
  { left: '38%', top: '70%', size: 6, delay: 2.2, dur: 10, tone: 'bg-teal-500/30' },
  { left: '58%', top: '78%', size: 8, delay: 0.7, dur: 12, tone: 'bg-amber-400/40' },
  { left: '74%', top: '74%', size: 5, delay: 3.1, dur: 9.5, tone: 'bg-emerald-500/35' },
  { left: '86%', top: '80%', size: 7, delay: 1.8, dur: 10.5, tone: 'bg-amber-500/35' },
  { left: '18%', top: '34%', size: 5, delay: 2.6, dur: 11.5, tone: 'bg-emerald-400/35' },
  { left: '82%', top: '28%', size: 6, delay: 0.9, dur: 10, tone: 'bg-amber-400/40' },
];

const WAVE_BARS = [16, 28, 42, 24, 48, 32, 20, 38, 26, 18];

function HomeSanctuaryLayer({ px, py }) {
  return (
    <motion.div
      key="home"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: 'easeInOut' }}
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-gradient-to-br from-[#EAF2E6] via-[#F6F7EE] to-[#E6EDE2] dark:from-slate-950 dark:via-[#0B1714] dark:to-slate-900"
    >
      {/* Rich Morning Aurora Washes */}
      <motion.div
        animate={{ x: [0, 42, 0], y: [0, 26, 0], scale: [1, 1.12, 1] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-24 right-[6%] h-80 w-80 sm:h-[28rem] sm:w-[28rem] rounded-full bg-[#BCE2C9] blur-3xl opacity-60 dark:bg-emerald-800 dark:opacity-30"
      />
      <motion.div
        animate={{ x: [0, -34, 0], y: [0, -24, 0], scale: [1, 1.1, 1] }}
        transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-24 left-[8%] h-80 w-80 sm:h-[26rem] sm:w-[26rem] rounded-full bg-[#F7DFAD] blur-3xl opacity-60 dark:bg-amber-700 dark:opacity-25"
      />
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute left-1/2 top-1/4 -translate-x-1/2 h-64 w-96 rounded-full bg-[#D8EBD9] blur-3xl dark:bg-teal-900/40"
      />

      {/* Rising Knowledge Motes */}
      {KNOWLEDGE_MOTES.map((mote, i) => (
        <motion.span
          key={i}
          animate={{ y: [0, -110, 0], opacity: [0.15, 0.75, 0.15] }}
          transition={{
            duration: mote.dur,
            delay: mote.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            left: mote.left,
            top: mote.top,
            width: mote.size,
            height: mote.size,
          }}
          className={`absolute rounded-full ${mote.tone} blur-[0.5px]`}
        />
      ))}

      {/* Parallax Editorial Spot Illustrations */}
      <motion.div style={{ x: px, y: py }} className="absolute inset-0">
        {/* Top-Right: Floating Graduation Cap & Twinkling Sparkle */}
        <motion.div
          animate={{ y: [0, -9, 0], rotate: [0, 2, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute right-3 top-14 sm:right-10 sm:top-16 text-[#2D5A4C] opacity-[0.17] dark:text-emerald-300 dark:opacity-[0.24]"
        >
          <svg width="180" height="150" viewBox="0 0 180 150" fill="none">
            <path
              d="M90 32 L34 58 L90 84 L146 58 Z"
              fill="currentColor"
              fillOpacity="0.16"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M54 68 V96 C54 108 70 116 90 116 C110 116 126 108 126 96 V68"
              fill="currentColor"
              fillOpacity="0.08"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path d="M138 62 V96" stroke="#C88A2B" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="138" cy="100" r="4" fill="#C88A2B" />
            <motion.path
              animate={{ scale: [0.85, 1.15, 0.85], opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
              d="M36 28 L40 38 L50 42 L40 46 L36 56 L32 46 L22 42 L32 38 Z"
              fill="#C88A2B"
            />
          </svg>
        </motion.div>

        {/* Bottom-Left: Open Book with Sunbeams */}
        <motion.div
          animate={{ y: [0, 6, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="hidden sm:block absolute bottom-20 lg:bottom-8 left-6 lg:left-72 text-[#2D5A4C] opacity-[0.16] dark:text-emerald-300 dark:opacity-[0.22]"
        >
          <svg width="190" height="130" viewBox="0 0 190 130" fill="none">
            <path
              d="M95 44 C76 34 46 36 26 44 V104 C46 96 76 94 95 104 C114 94 144 96 164 104 V44 C144 36 114 34 95 44 Z"
              fill="currentColor"
              fillOpacity="0.1"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M95 44 V104" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M42 60 H78 M42 74 H74 M112 60 H148 M112 74 H144"
              stroke="#C88A2B"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M95 12 V24 M64 18 L72 28 M126 18 L118 28"
              stroke="#C88A2B"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </motion.div>

        {/* Bottom-Right: Mastery Arc & Sparkles */}
        <div className="absolute bottom-22 lg:bottom-10 right-4 sm:right-12 text-[#2D5A4C] opacity-[0.16] dark:text-emerald-300 dark:opacity-[0.22]">
          <svg width="150" height="120" viewBox="0 0 150 120" fill="none">
            <path
              d="M22 96 A56 56 0 0 1 124 62"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
            <circle cx="124" cy="62" r="5" fill="#C88A2B" />
            <path
              d="M84 22 L89 35 L102 40 L89 45 L84 58 L79 45 L66 40 L79 35 Z"
              fill="#C88A2B"
              fillOpacity="0.35"
              stroke="#C88A2B"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </motion.div>
    </motion.div>
  );
}

function ExamHubLayer({ px, py }) {
  return (
    <motion.div
      key="exam-hub"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: 'easeInOut' }}
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-gradient-to-br from-[#E2ECF7] via-[#F2F6FC] to-[#E4EBF7] dark:from-slate-950 dark:via-[#0C172B] dark:to-slate-900"
    >
      {/* Ambient Blueprint Orbs */}
      <motion.div
        animate={{ x: [0, 32, 0], y: [0, 20, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-20 left-[18%] h-80 w-80 rounded-full bg-[#BDD4F4] blur-3xl opacity-55 dark:bg-indigo-900 dark:opacity-35"
      />
      <motion.div
        animate={{ x: [0, -28, 0], y: [0, -20, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-24 right-[12%] h-88 w-88 rounded-full bg-[#C7E0F6] blur-3xl opacity-55 dark:bg-sky-900 dark:opacity-25"
      />

      {/* 28px Architectural Drafting Grid */}
      <svg
        className="absolute inset-0 h-full w-full text-[#3B5998] opacity-[0.085] dark:text-indigo-300 dark:opacity-[0.13]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="exam-blueprint-grid"
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 28 0 L 0 0 0 28"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.95"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#exam-blueprint-grid)" />
      </svg>

      <motion.div style={{ x: px, y: py }} className="absolute inset-0">
        {/* Top-Left Margin: Rotating Precision Compass */}
        <motion.div
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="hidden sm:block absolute left-5 top-20 lg:left-72 text-[#3B5998] opacity-[0.17] dark:text-indigo-300 dark:opacity-[0.24]"
        >
          <svg width="150" height="150" viewBox="0 0 150 150" fill="none">
            <motion.circle
              cx="75"
              cy="75"
              r="58"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeDasharray="6 6"
              animate={{ rotate: 360 }}
              transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
              style={{ originX: '75px', originY: '75px' }}
            />
            <circle cx="75" cy="34" r="7" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
            <path d="M75 18 V27" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M70 40 L44 120" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M80 40 L106 120" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M52 86 H98" stroke="currentColor" strokeWidth="1.3" strokeDasharray="3 3" />
          </svg>
        </motion.div>

        {/* Top-Right Margin: Pulsing Target Bullseye Rings */}
        <div className="absolute right-3 top-14 sm:right-10 text-[#3B5998] opacity-[0.18] dark:text-indigo-300 dark:opacity-[0.25]">
          <svg width="180" height="180" viewBox="0 0 180 180" fill="none">
            <motion.circle
              cx="96"
              cy="84"
              r="54"
              stroke="currentColor"
              strokeWidth="1.3"
              animate={{ scale: [0.92, 1.08, 0.92], opacity: [0.4, 0.9, 0.4] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '96px', originY: '84px' }}
            />
            <circle cx="96" cy="84" r="38" stroke="currentColor" strokeWidth="1.4" strokeDasharray="5 4" />
            <circle cx="96" cy="84" r="22" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="96" cy="84" r="5" fill="currentColor" />
            <path d="M96 16 V32 M96 136 V152 M28 84 H44 M148 84 H164" stroke="currentColor" strokeWidth="1.3" />
          </svg>
        </div>

        {/* Bottom-Left Margin: Upward Milestone Steps */}
        <motion.div
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="hidden md:block absolute bottom-20 lg:bottom-8 left-8 lg:left-72 text-[#3B5998] opacity-[0.17] dark:text-indigo-300 dark:opacity-[0.24]"
        >
          <svg width="180" height="130" viewBox="0 0 180 130" fill="none">
            <path
              d="M18 108 H50 V82 H82 V58 H114 V34 H154"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M22 76 L56 50 L88 58 L142 16 M128 16 H144 V32"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>

        {/* Bottom-Right Margin: Exam-Prep Symbols */}
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-22 lg:bottom-8 right-5 sm:right-12 text-[#3B5998] opacity-[0.18] dark:text-indigo-300 dark:opacity-[0.25]"
        >
          <svg width="200" height="110" viewBox="0 0 200 110" fill="none">
            <text x="16" y="48" fill="currentColor" fontSize="30" fontFamily="ui-serif, Georgia, serif">
              ∑
            </text>
            <text x="76" y="70" fill="currentColor" fontSize="32" fontFamily="ui-serif, Georgia, serif">
              ∫
            </text>
            <text x="122" y="46" fill="currentColor" fontSize="24" fontFamily="ui-monospace, monospace">
              √x
            </text>
            <path d="M12 88 H180" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 5" />
          </svg>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

function EvaluateLayer({ px, py }) {
  return (
    <motion.div
      key="evaluate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: 'easeInOut' }}
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-gradient-to-br from-[#FAF3E2] via-[#F7F1E1] to-[#EFE5CE] dark:from-slate-950 dark:via-[#17151B] dark:to-slate-900"
    >
      {/* Warm Notebook Paper Glows */}
      <motion.div
        animate={{ x: [0, 28, 0], y: [0, 18, 0] }}
        transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-20 right-[10%] h-80 w-80 rounded-full bg-[#F5D9B5] blur-3xl opacity-55 dark:bg-amber-900 dark:opacity-25"
      />
      <motion.div
        animate={{ x: [0, -24, 0], y: [0, -18, 0] }}
        transition={{ duration: 21, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-24 left-[14%] h-80 w-80 rounded-full bg-[#CDE2D4] blur-3xl opacity-50 dark:bg-emerald-900 dark:opacity-25"
      />

      {/* 32px Horizontal Ruled Notebook Lines + Classic Margin Rule */}
      <svg
        className="absolute inset-0 h-full w-full text-[#2D5A4C] opacity-[0.09] dark:text-emerald-200 dark:opacity-[0.09]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="notebook-ruled-lines"
            width="64"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path d="M 0 31.5 H 64" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#notebook-ruled-lines)" />
      </svg>
      <div className="hidden lg:block absolute inset-y-0 left-76 w-[2px] bg-[#8C5A3C]/[0.16] dark:bg-amber-300/[0.14]" />
      <div className="lg:hidden absolute inset-y-0 left-9 w-[2px] bg-[#8C5A3C]/[0.14] dark:bg-amber-300/[0.14]" />

      <motion.div style={{ x: px, y: py }} className="absolute inset-0">
        {/* Top-Left Margin: Animated Grading Checkmark Seal */}
        <div className="hidden sm:block absolute left-6 top-22 lg:left-72 text-[#2D5A4C] opacity-[0.18] dark:text-emerald-300 dark:opacity-[0.24]">
          <svg width="130" height="130" viewBox="0 0 130 130" fill="none">
            <circle cx="48" cy="48" r="28" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth="1.6" />
            <motion.path
              d="M35 48 L44 57 L62 37"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={{ pathLength: [0.2, 1, 1] }}
              transition={{ duration: 3.6, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
            />
            <text x="72" y="98" fill="#8C5A3C" fontSize="22" fontWeight="700" fontFamily="ui-serif, Georgia, serif">
              A+
            </text>
          </svg>
        </div>

        {/* Top-Right Margin: Floating Fountain Pen Nib */}
        <motion.div
          animate={{ y: [0, -8, 0], rotate: [0, -4, 0] }}
          transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute right-4 top-16 sm:right-12 text-[#8C5A3C] opacity-[0.18] dark:text-amber-300 dark:opacity-[0.24]"
        >
          <svg width="140" height="150" viewBox="0 0 140 150" fill="none">
            <g transform="rotate(24 72 72)">
              <path
                d="M72 16 L96 64 L84 114 H60 L48 64 Z"
                fill="currentColor"
                fillOpacity="0.14"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path d="M72 16 V66" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="72" cy="70" r="4.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M56 114 H88 V126 H56 Z" stroke="currentColor" strokeWidth="1.5" />
            </g>
          </svg>
        </motion.div>

        {/* Bottom-Left Margin: Magnifying Glass Over Notes */}
        <div className="hidden md:block absolute bottom-20 lg:bottom-8 left-8 lg:left-72 text-[#2D5A4C] opacity-[0.17] dark:text-emerald-300 dark:opacity-[0.23]">
          <svg width="165" height="130" viewBox="0 0 165 130" fill="none">
            <rect x="18" y="22" width="76" height="88" rx="8" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="1.5" />
            <path d="M30 42 H74 M30 56 H68 M30 70 H62 M30 84 H56" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="104" cy="64" r="24" fill="#8C5A3C" fillOpacity="0.1" stroke="#8C5A3C" strokeWidth="1.8" />
            <path d="M121 81 L142 102" stroke="#8C5A3C" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </div>

        {/* Bottom-Right Margin: Glowing Lightbulb */}
        <div className="absolute bottom-22 lg:bottom-8 right-5 sm:right-14 text-[#8C5A3C] opacity-[0.18] dark:text-amber-300 dark:opacity-[0.25]">
          <svg width="136" height="140" viewBox="0 0 136 140" fill="none">
            <path
              d="M68 28 C49 28 36 42 36 59 C36 71 43 80 51 87 C54 90 56 95 56 100 H80 C80 95 82 90 85 87 C93 80 100 71 100 59 C100 42 87 28 68 28 Z"
              fill="currentColor"
              fillOpacity="0.14"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <path d="M58 108 H78 M61 115 H75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <motion.g
              animate={{ opacity: [0.45, 1, 0.45] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <path
                d="M68 10 V20 M26 32 L33 38 M110 32 L103 38 M18 62 H27 M109 62 H118"
                stroke="#C88A2B"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </motion.g>
          </svg>
        </div>
      </motion.div>
    </motion.div>
  );
}

function StudioLayer({ px, py }) {
  return (
    <motion.div
      key="studio"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: 'easeInOut' }}
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-gradient-to-br from-[#EBF1E5] via-[#F5F5EC] to-[#E5EBDF] dark:from-slate-950 dark:via-[#0D1915] dark:to-slate-900"
    >
      {/* Soft Botanical Studio Spotlights */}
      <motion.div
        animate={{ x: [0, 32, 0], y: [0, 22, 0] }}
        transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-24 left-[20%] h-84 w-84 rounded-full bg-[#C3DFCF] blur-3xl opacity-55 dark:bg-emerald-900 dark:opacity-30"
      />
      <motion.div
        animate={{ x: [0, -30, 0], y: [0, -18, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-24 right-[14%] h-84 w-84 rounded-full bg-[#EFE0BC] blur-3xl opacity-55 dark:bg-amber-900 dark:opacity-20"
      />

      {/* Crisp Radial Dot-Grid Texture */}
      <svg
        className="absolute inset-0 h-full w-full text-[#2D5A4C] opacity-[0.14] dark:text-emerald-300 dark:opacity-[0.15]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="studio-dot-grid"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="12" cy="12" r="1.25" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#studio-dot-grid)" />
      </svg>

      <motion.div style={{ x: px, y: py }} className="absolute inset-0">
        {/* Top-Left Margin: Spinning Atom Orbits */}
        <div className="hidden sm:block absolute left-6 top-20 lg:left-72 text-[#2D5A4C] opacity-[0.18] dark:text-emerald-300 dark:opacity-[0.25]">
          <svg width="140" height="140" viewBox="0 0 140 140" fill="none">
            <motion.circle
              cx="70"
              cy="70"
              r="7"
              fill="currentColor"
              animate={{ scale: [1, 1.25, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.g
              animate={{ rotate: 360 }}
              transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
              style={{ originX: '70px', originY: '70px' }}
            >
              <ellipse cx="70" cy="70" rx="48" ry="16" stroke="currentColor" strokeWidth="1.5" transform="rotate(28 70 70)" />
              <ellipse cx="70" cy="70" rx="48" ry="16" stroke="currentColor" strokeWidth="1.5" transform="rotate(-32 70 70)" />
              <ellipse cx="70" cy="70" rx="48" ry="16" stroke="currentColor" strokeWidth="1.5" transform="rotate(88 70 70)" />
              <circle cx="114" cy="70" r="3.5" fill="#C88A2B" />
            </motion.g>
          </svg>
        </div>

        {/* Top-Right Margin: Tilted Globe on a Stand */}
        <motion.div
          animate={{ y: [0, 7, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute right-4 top-14 sm:right-10 text-[#2D5A4C] opacity-[0.18] dark:text-emerald-300 dark:opacity-[0.25]"
        >
          <svg width="150" height="150" viewBox="0 0 150 150" fill="none">
            <circle cx="75" cy="64" r="34" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth="1.6" />
            <ellipse cx="75" cy="64" rx="14" ry="34" stroke="currentColor" strokeWidth="1.4" transform="rotate(-18 75 64)" />
            <path d="M42 56 Q75 68 108 58 M45 75 Q75 84 105 73" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M48 27 A42 42 0 0 1 102 101" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M75 106 V124 M52 124 H98" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </motion.div>

        {/* Bottom-Left Margin: Open Textbook */}
        <div className="hidden md:block absolute bottom-20 lg:bottom-8 left-8 lg:left-72 text-[#2D5A4C] opacity-[0.17] dark:text-emerald-300 dark:opacity-[0.23]">
          <svg width="165" height="115" viewBox="0 0 165 115" fill="none">
            <path
              d="M82 30 C66 22 38 24 20 30 V92 C38 86 66 84 82 92 C98 84 126 86 144 92 V30 C126 24 98 22 82 30 Z"
              fill="currentColor"
              fillOpacity="0.1"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M82 30 V92" stroke="currentColor" strokeWidth="1.5" />
            <path d="M34 46 H68 M34 60 H66 M96 46 H130 M96 60 H126" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </div>

        {/* Bottom-Right Margin: Physics & Math Formulas */}
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-22 lg:bottom-8 right-5 sm:right-12 text-[#2D5A4C] opacity-[0.18] dark:text-emerald-300 dark:opacity-[0.25]"
        >
          <svg width="215" height="96" viewBox="0 0 215 96" fill="none">
            <text x="20" y="34" fill="currentColor" fontSize="19" fontWeight="700" fontFamily="ui-monospace, monospace">
              E = mc²
            </text>
            <text x="20" y="70" fill="currentColor" fontSize="17" fontWeight="600" fontFamily="ui-monospace, monospace">
              v² = u² + 2as
            </text>
            <path d="M16 44 H174" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 4" />
          </svg>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

function BuddyLayer({ px, py }) {
  return (
    <motion.div
      key="buddy"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: 'easeInOut' }}
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-gradient-to-br from-[#ECE6FA] via-[#F9EFF6] to-[#FCEBDB] dark:from-slate-950 dark:via-[#1B1128] dark:to-slate-900"
    >
      {/* Three Slow-Drifting Sunset Aurora Orbs */}
      <motion.div
        animate={{ x: [0, 44, 0], y: [0, 28, 0], scale: [1, 1.12, 1] }}
        transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-24 right-[8%] h-84 w-84 sm:h-[26rem] sm:w-[26rem] rounded-full bg-[#CFC0F4] blur-3xl opacity-55 dark:bg-purple-800 dark:opacity-35"
      />
      <motion.div
        animate={{ x: [0, -38, 0], y: [0, -24, 0], scale: [1, 1.12, 1] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-24 left-[14%] h-88 w-88 sm:h-[28rem] sm:w-[28rem] rounded-full bg-[#FAD4B0] blur-3xl opacity-55 dark:bg-amber-700 dark:opacity-25"
      />
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute left-[45%] top-[32%] h-64 w-64 rounded-full bg-[#F5CFE1] blur-3xl dark:bg-rose-900/35"
      />

      <motion.div style={{ x: px, y: py }} className="absolute inset-0">
        {/* Top-Left Margin: Live Breathing Acoustic Equalizer */}
        <div className="hidden sm:flex items-center gap-1.5 absolute left-8 top-24 lg:left-76 opacity-[0.22] dark:opacity-[0.3]">
          {WAVE_BARS.map((h, i) => (
            <motion.span
              key={i}
              animate={{ height: [h * 0.45, h, h * 0.55] }}
              transition={{
                duration: 1.6 + (i % 4) * 0.35,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 0.12,
              }}
              style={{ height: h }}
              className="w-1.5 rounded-full bg-gradient-to-t from-[#6B5B95] to-[#C88A2B]"
            />
          ))}
        </div>

        {/* Top-Right Margin: Twinkling Stars & Crescent */}
        <div className="absolute right-6 top-16 sm:right-14 text-[#6B5B95] opacity-[0.18] dark:text-amber-300 dark:opacity-[0.26]">
          <svg width="140" height="125" viewBox="0 0 140 125" fill="none">
            <motion.path
              animate={{ scale: [0.9, 1.12, 0.9], opacity: [0.65, 1, 0.65] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '76px', originY: '42px' }}
              d="M76 20 L82 37 L99 42 L82 47 L76 64 L70 47 L53 42 L70 37 Z"
              fill="currentColor"
              fillOpacity="0.2"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <motion.path
              animate={{ scale: [1, 0.85, 1], opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 2.9, repeat: Infinity, ease: 'easeInOut', delay: 0.7 }}
              style={{ originX: '36px', originY: '80px' }}
              d="M36 68 L39 76 L47 79 L39 82 L36 90 L33 82 L25 79 L33 76 Z"
              fill="#C88A2B"
              fillOpacity="0.28"
              stroke="#C88A2B"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle cx="108" cy="86" r="3" fill="currentColor" />
            <circle cx="42" cy="30" r="2.5" fill="#C88A2B" />
          </svg>
        </div>

        {/* Bottom-Left Margin: Steaming Coffee Mug */}
        <div className="hidden md:block absolute bottom-20 lg:bottom-8 left-8 lg:left-72 text-[#6B5B95] opacity-[0.18] dark:text-amber-200 dark:opacity-[0.25]">
          <svg width="136" height="136" viewBox="0 0 136 136" fill="none">
            <motion.g
              animate={{ y: [2, -6, 2], opacity: [0.45, 0.95, 0.45] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <path d="M46 38 C42 30 50 24 46 14" stroke="#C88A2B" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M62 36 C58 28 66 22 62 12" stroke="#C88A2B" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M78 38 C74 30 82 24 78 14" stroke="#C88A2B" strokeWidth="1.6" strokeLinecap="round" />
            </motion.g>
            <path
              d="M34 48 H88 V84 C88 96 78 104 66 104 H56 C44 104 34 96 34 84 V48 Z"
              fill="currentColor"
              fillOpacity="0.12"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M88 56 H98 C105 56 110 61 110 68 C110 75 105 80 98 80 H88"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path d="M26 110 H96" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>

        {/* Bottom-Right Margin: Calm Breathing Heartbeat Wave */}
        <motion.div
          animate={{ scale: [0.98, 1.03, 0.98] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-22 lg:bottom-8 right-5 sm:right-12 text-[#6B5B95] opacity-[0.18] dark:text-purple-300 dark:opacity-[0.26]"
        >
          <svg width="200" height="92" viewBox="0 0 200 92" fill="none">
            <path
              d="M10 48 H48 L60 28 L72 68 L84 36 L94 56 L104 48 H128 Q144 28 160 48 T188 48"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M14 70 Q56 54 98 70 T184 70"
              stroke="#C88A2B"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

function ProgressAnalyticsLayer({ px, py }) {
  return (
    <motion.div
      key="progress"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: 'easeInOut' }}
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-gradient-to-br from-[#EAF5F1] via-[#F5F7EF] to-[#F7F1E2] dark:from-slate-950 dark:via-[#0D1A18] dark:to-slate-900"
    >
      <motion.div
        animate={{ x: [0, 34, 0], y: [0, 22, 0], scale: [1, 1.1, 1] }}
        transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-24 right-[10%] h-84 w-84 rounded-full bg-[#B9E2D0] blur-3xl opacity-55 dark:bg-emerald-800 dark:opacity-30"
      />
      <motion.div
        animate={{ x: [0, -30, 0], y: [0, -20, 0], scale: [1, 1.1, 1] }}
        transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-24 left-[12%] h-84 w-84 rounded-full bg-[#F6DEAE] blur-3xl opacity-55 dark:bg-amber-800 dark:opacity-25"
      />

      <motion.div style={{ x: px, y: py }} className="absolute inset-0">
        {/* Top-Right Radial Progress Gauge Art */}
        <div className="absolute right-4 top-16 sm:right-12 text-[#2D5A4C] opacity-[0.17] dark:text-emerald-300 dark:opacity-[0.24]">
          <svg width="160" height="160" viewBox="0 0 160 160" fill="none">
            <circle cx="80" cy="80" r="56" stroke="currentColor" strokeWidth="2" strokeDasharray="6 6" />
            <motion.circle
              cx="80"
              cy="80"
              r="40"
              stroke="#C88A2B"
              strokeWidth="4"
              strokeDasharray="190 260"
              strokeLinecap="round"
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
              style={{ originX: '80px', originY: '80px' }}
            />
            <circle cx="80" cy="80" r="22" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </div>

        {/* Bottom-Left Ascending Chart & Star */}
        <div className="hidden md:block absolute bottom-20 lg:bottom-8 left-8 lg:left-72 text-[#2D5A4C] opacity-[0.17] dark:text-emerald-300 dark:opacity-[0.24]">
          <svg width="170" height="120" viewBox="0 0 170 120" fill="none">
            <rect x="22" y="70" width="18" height="32" rx="4" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.4" />
            <rect x="52" y="52" width="18" height="50" rx="4" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.4" />
            <rect x="82" y="34" width="18" height="68" rx="4" fill="#C88A2B" fillOpacity="0.28" stroke="#C88A2B" strokeWidth="1.4" />
            <path d="M18 52 L58 34 L94 20 L138 14" stroke="#C88A2B" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function SectionBackground({ section }) {
  const themeKey = resolveThemeKey(section);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 45, damping: 18 });
  const smoothY = useSpring(pointerY, { stiffness: 45, damping: 18 });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) return undefined;

    const handlePointerMove = (e) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * -22;
      const ny = (e.clientY / window.innerHeight - 0.5) * -16;
      pointerX.set(nx);
      pointerY.set(ny);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [pointerX, pointerY]);

  return (
    <AnimatePresence mode="sync">
      {themeKey === 'home' && <HomeSanctuaryLayer px={smoothX} py={smoothY} />}
      {themeKey === 'exam-hub' && <ExamHubLayer px={smoothX} py={smoothY} />}
      {themeKey === 'evaluate' && <EvaluateLayer px={smoothX} py={smoothY} />}
      {themeKey === 'studio' && <StudioLayer px={smoothX} py={smoothY} />}
      {themeKey === 'progress' && <ProgressAnalyticsLayer px={smoothX} py={smoothY} />}
      {themeKey === 'buddy' && <BuddyLayer px={smoothX} py={smoothY} />}
    </AnimatePresence>
  );
}
