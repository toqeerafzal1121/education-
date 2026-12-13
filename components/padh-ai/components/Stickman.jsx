'use client';

import { motion } from 'framer-motion';

/**
 * Articulated SVG Stickman Rig inside viewBox="0 0 200 260".
 * Limbs stay 100% locked at shoulder (100px 95px) and elbow (100px 125px) joints.
 * Angles pointing arm and eye gaze directly toward Block 1, Block 2, or Block 3
 * matching `activeBeatIndex` and `pose`.
 */
export default function Stickman({
  emotion = 'explaining',
  pose = 'pointing_mid',
  activeBeatIndex = 0,
  isSpeaking = false,
  isPlaying = true,
  direction = 'right',
  strokeColor = '#1e293b',
  accentColor = '#d97706',
  label = '',
  className = '',
}) {
  const effectiveEmotion =
    pose === 'eureka'
      ? 'eureka'
      : pose === 'thinking' || emotion === 'confused'
        ? 'confused'
        : emotion === 'eureka' && activeBeatIndex === 2
          ? 'eureka'
          : 'explaining';

  // Angle pointing arm directly toward Block 1 (0), Block 2 (1), or Block 3 (2)
  let shoulderTarget = -56;
  let elbowTarget = -36;
  let gazeY = 0;
  let headTilt = 0;

  if (effectiveEmotion === 'confused') {
    shoulderTarget = -96;
    elbowTarget = -108;
    gazeY = -1.5;
    headTilt = -5;
  } else if (effectiveEmotion === 'eureka') {
    shoulderTarget = -78;
    elbowTarget = -48;
    gazeY = -0.8;
    headTilt = -2;
  } else if (pose === 'pointing_top' || activeBeatIndex === 0) {
    shoulderTarget = -68;
    elbowTarget = -42;
    gazeY = -1.4;
    headTilt = -2.5;
  } else if (pose === 'pointing_mid' || activeBeatIndex === 1) {
    shoulderTarget = -54;
    elbowTarget = -34;
    gazeY = 0;
    headTilt = 0;
  } else {
    shoulderTarget = -42;
    elbowTarget = -26;
    gazeY = 1.2;
    headTilt = 2.5;
  }

  const gazeX = effectiveEmotion === 'confused' ? 0.5 : 2.2;

  const shoulderAnim = isPlaying
    ? [shoulderTarget - 2, shoulderTarget + 2, shoulderTarget - 2]
    : shoulderTarget;
  const elbowAnim = isPlaying
    ? [elbowTarget - 2, elbowTarget + 2, elbowTarget - 2]
    : elbowTarget;

  const mouthPaths = {
    explaining: 'M 92 59 Q 100 64 108 59',
    confused: 'M 93 61 Q 97 58 100 61 Q 103 64 107 60',
    eureka: 'M 90 57 Q 100 69 110 57',
  };

  return (
    <div className={`relative flex flex-col items-center justify-end select-none ${className}`}>
      {/* Overhead Emotion Prop kept upright regardless of facing direction */}
      {effectiveEmotion === 'eureka' && (
        <motion.div
          initial={{ scale: 0, opacity: 0, y: 6 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 18 }}
          className="pointer-events-none absolute top-0 z-10 flex items-center justify-center"
        >
          <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="14" fill={accentColor} fillOpacity="0.2" />
            <path
              d="M 12 21 C 9.5 17.5 10.5 10 18 10 C 25.5 10 26.5 17.5 24 21 L 21.5 25 L 14.5 25 Z"
              fill="#fde047"
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line x1="15" y1="27.5" x2="21" y2="27.5" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
            <line x1="18" y1="3" x2="18" y2="6.5" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
            <line x1="6" y1="12" x2="9" y2="13.5" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="12" x2="27" y2="13.5" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
          </svg>
        </motion.div>
      )}

      {effectiveEmotion === 'confused' && (
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 18 }}
          className="pointer-events-none absolute top-0 z-10 flex h-7 w-7 items-center justify-center rounded-full border text-sm font-extrabold"
          style={{
            borderColor: accentColor,
            color: accentColor,
            backgroundColor: `${accentColor}1f`,
          }}
        >
          ?
        </motion.div>
      )}

      <svg
        viewBox="0 0 200 260"
        className={`h-full w-full overflow-visible ${direction === 'left' ? '-scale-x-100' : ''}`}
        aria-label={`Stickman ${effectiveEmotion}`}
      >
        {/* Floor Shadow */}
        <ellipse cx="100" cy="244" rx="38" ry="5" fill={strokeColor} fillOpacity="0.12" />

        {/* Legs planted cleanly on floor (Hip 100,164 -> Knees -> Feet at y=240) */}
        <line x1="100" y1="164" x2="84" y2="202" stroke={strokeColor} strokeWidth="3.8" strokeLinecap="round" />
        <line x1="84" y1="202" x2="76" y2="240" stroke={strokeColor} strokeWidth="3.8" strokeLinecap="round" />
        <line x1="76" y1="240" x2="66" y2="240" stroke={strokeColor} strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="84" cy="202" r="2.6" fill={strokeColor} />

        <line x1="100" y1="164" x2="116" y2="202" stroke={strokeColor} strokeWidth="3.8" strokeLinecap="round" />
        <line x1="116" y1="202" x2="124" y2="240" stroke={strokeColor} strokeWidth="3.8" strokeLinecap="round" />
        <line x1="124" y1="240" x2="135" y2="240" stroke={strokeColor} strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="116" cy="202" r="2.6" fill={strokeColor} />

        {/* Hip & Torso Spine */}
        <circle cx="100" cy="164" r="3" fill={strokeColor} />
        <line x1="100" y1="164" x2="100" y2="82" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />

        {/* Back Arm (Shoulder 100,95 -> Elbow 100,125 -> Hand 100,153) */}
        <motion.g
          animate={{ rotate: isPlaying ? [20, 23, 20] : 20 }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '100px 95px', transformBox: 'view-box' }}
        >
          <line x1="100" y1="95" x2="100" y2="125" stroke={strokeColor} strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="100" cy="125" r="2.5" fill={strokeColor} />
          <motion.g
            animate={{ rotate: isPlaying ? [-14, -18, -14] : -14 }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '100px 125px', transformBox: 'view-box' }}
          >
            <line x1="100" y1="125" x2="100" y2="153" stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="100" cy="153" r="3" fill={strokeColor} />
          </motion.g>
        </motion.g>

        {/* Shoulder Joint Anchor */}
        <circle cx="100" cy="95" r="3.2" fill={strokeColor} />

        {/* Front Pointing Arm: Shoulder (100px 95px) -> Elbow (100px 125px) -> Hand */}
        <motion.g
          animate={{ rotate: shoulderAnim }}
          transition={
            isPlaying
              ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
              : { type: 'spring', stiffness: 200, damping: 20 }
          }
          style={{ transformOrigin: '100px 95px', transformBox: 'view-box' }}
        >
          <line
            x1="100"
            y1="95"
            x2="100"
            y2="125"
            stroke={strokeColor}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <circle cx="100" cy="125" r="2.8" fill={strokeColor} />

          <motion.g
            animate={{ rotate: elbowAnim }}
            transition={
              isPlaying
                ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
                : { type: 'spring', stiffness: 200, damping: 20 }
            }
            style={{ transformOrigin: '100px 125px', transformBox: 'view-box' }}
          >
            <line
              x1="100"
              y1="125"
              x2="100"
              y2="154"
              stroke={strokeColor}
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <circle
              cx="100"
              cy="154"
              r="4"
              fill={accentColor}
              stroke={strokeColor}
              strokeWidth="1.6"
            />
          </motion.g>
        </motion.g>

        {/* Head with subtle gaze tilt toward active block */}
        <motion.g
          animate={{ rotate: headTilt }}
          transition={{ type: 'spring', stiffness: 180, damping: 20 }}
          style={{ transformOrigin: '100px 76px', transformBox: 'view-box' }}
        >
          <circle
            cx="100"
            cy="52"
            r="22"
            fill="#ffffff"
            fillOpacity="0.06"
            stroke={strokeColor}
            strokeWidth="3.6"
          />

          {/* Blinking Eyes + Gaze tracking toward active block */}
          <motion.g
            animate={{ scaleY: [1, 1, 0.08, 1] }}
            transition={{
              duration: 3.5,
              times: [0, 0.93, 0.965, 1],
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            style={{ transformOrigin: '100px 47px', transformBox: 'view-box' }}
          >
            <motion.circle
              animate={{ cx: 93 + gazeX, cy: 47 + gazeY }}
              transition={{ duration: 0.25 }}
              r="2.4"
              fill={strokeColor}
            />
            <motion.circle
              animate={{ cx: 108 + gazeX, cy: 47 + gazeY }}
              transition={{ duration: 0.25 }}
              r="2.4"
              fill={strokeColor}
            />
          </motion.g>

          {/* Emotion Eyebrows */}
          {effectiveEmotion === 'confused' ? (
            <g>
              <line x1="89" y1="41" x2="96" y2="43" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
              <line x1="104" y1="41" x2="112" y2="38" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
            </g>
          ) : effectiveEmotion === 'eureka' ? (
            <g>
              <path d="M 89 41 Q 93 37 97 41" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
              <path d="M 104 41 Q 108 37 112 41" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
            </g>
          ) : (
            <g>
              <line x1="89" y1="41" x2="96" y2="40" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
              <line x1="104" y1="40" x2="111" y2="41" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            </g>
          )}

          {/* Smooth Lip-Sync strictly while audio is speaking */}
          {isSpeaking ? (
            <motion.ellipse
              cx="100"
              cy="60"
              rx="4.8"
              ry="1.8"
              fill={accentColor}
              fillOpacity="0.85"
              stroke={strokeColor}
              strokeWidth="2"
              animate={{
                ry: [1.4, 5.0, 2.0, 5.4, 1.4],
                rx: [5.0, 4.2, 5.2, 4.0, 5.0],
              }}
              transition={{ duration: 0.4, repeat: Infinity, ease: 'easeInOut' }}
            />
          ) : (
            <path
              d={mouthPaths[effectiveEmotion] || mouthPaths.explaining}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          )}
        </motion.g>
      </svg>

      {label && (
        <span
          className="mt-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide"
          style={{
            color: strokeColor,
            borderColor: `${strokeColor}33`,
            backgroundColor: `${accentColor}1f`,
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}
