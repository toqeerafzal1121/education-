'use client';

import { motion } from 'framer-motion';

/**
 * Hand-Drawn Academic Margin Art + Soft Study Paper Background.
 * Warm sage-mist & sunlit cream base with ultra-faint drafting lines and
 * crisp thin-stroke (#2D5A4C @ 0.12) academic motifs along the outer corners/margins.
 */
export default function EducationalBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-[#F4F6F0] via-[#F7F6F0] to-[#EFECE3]"
    >
      {/* Ultra-faint architectural drafting grid lines (opacity-[0.04]) */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.04]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="drafting-lines"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#2D5A4C"
              strokeWidth="1"
            />
            <path
              d="M 0 40 L 40 0"
              fill="none"
              stroke="#2D5A4C"
              strokeWidth="0.5"
              strokeDasharray="2 6"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#drafting-lines)" />
      </svg>

      {/* Top-Right Corner: Tilted Globe on Stand, Atom Orbit Ring, Rising Trend Arrow */}
      <motion.div
        animate={{ y: [0, -7, 0], x: [0, 4, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute right-4 top-14 opacity-[0.12] sm:right-8 sm:top-16"
      >
        <svg width="210" height="170" viewBox="0 0 210 170" fill="none">
          {/* Tilted Globe on Stand */}
          <g transform="translate(115, 16)">
            <circle cx="40" cy="40" r="24" stroke="#2D5A4C" strokeWidth="1.3" />
            <ellipse
              cx="40"
              cy="40"
              rx="11"
              ry="24"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              transform="rotate(-18 40 40)"
            />
            <path
              d="M17 34 Q40 44 63 36 M18 48 Q40 54 61 46"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <path
              d="M20 14 A30 30 0 0 1 60 66"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <path
              d="M40 70 V84 M26 84 H54"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>

          {/* Atom Orbit Ring */}
          <g transform="translate(14, 18)">
            <circle cx="34" cy="34" r="3.5" stroke="#2D5A4C" strokeWidth="1.3" />
            <ellipse
              cx="34"
              cy="34"
              rx="28"
              ry="10"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              transform="rotate(28 34 34)"
            />
            <ellipse
              cx="34"
              cy="34"
              rx="28"
              ry="10"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              transform="rotate(-32 34 34)"
            />
            <ellipse
              cx="34"
              cy="34"
              rx="28"
              ry="10"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              transform="rotate(88 34 34)"
            />
          </g>

          {/* Rising Trend Arrow */}
          <path
            d="M42 138 L66 122 L84 130 L118 102 M106 102 H119 V114"
            stroke="#2D5A4C"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </motion.div>

      {/* Bottom-Left Corner: Open Textbook, Protractor/Compass, Subtle Math Formulas */}
      <motion.div
        animate={{ y: [0, 8, 0], x: [0, -4, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
        className="absolute bottom-4 left-4 opacity-[0.12] sm:bottom-6 sm:left-7"
      >
        <svg width="240" height="165" viewBox="0 0 240 165" fill="none">
          {/* Open Textbook with curved pages */}
          <g transform="translate(8, 70)">
            <path
              d="M54 18 C39 9 18 10 6 16 V68 C18 62 39 61 54 70 C69 61 90 62 102 68 V16 C90 10 69 9 54 18 Z"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M54 18 V70 M18 28 Q32 24 44 29 M18 39 Q32 35 44 40 M18 50 Q32 46 42 50 M64 29 Q76 24 90 28 M64 40 Q76 35 90 39 M64 50 Q76 46 88 50"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>

          {/* Protractor & Compass */}
          <g transform="translate(128, 74)">
            <path
              d="M10 64 A34 34 0 0 1 78 64 Z"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M24 64 A20 20 0 0 1 64 64 M44 30 V36 M27 36 L30 41 M61 36 L58 41"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <circle cx="88" cy="22" r="4.5" stroke="#2D5A4C" strokeWidth="1.3" />
            <path
              d="M88 12 V17 M85 26 L73 66 M91 26 L103 66"
              stroke="#2D5A4C"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>

          {/* Subtle Math Formulas: a = L, E = mc² */}
          <text
            x="22"
            y="42"
            fill="#2D5A4C"
            fontSize="16"
            fontFamily="Georgia, serif"
            fontStyle="italic"
          >
            a = L · Δv
          </text>
          <text
            x="118"
            y="36"
            fill="#2D5A4C"
            fontSize="18"
            fontFamily="Georgia, serif"
            fontWeight="600"
          >
            E = mc²
          </text>
        </svg>
      </motion.div>

      {/* Right Margin Edge: Faint Floating Geometry Symbols (x, 2=x, ∑, π) */}
      <motion.div
        animate={{ y: [0, -9, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 4 }}
        className="absolute right-4 top-[42%] hidden select-none flex-col items-end gap-5 font-serif text-[#2D5A4C] opacity-[0.12] md:flex"
      >
        <span className="text-xl italic">x</span>
        <span className="text-lg">2 = x</span>
        <span className="text-2xl">∑</span>
        <span className="text-2xl">π</span>
      </motion.div>
    </div>
  );
}
