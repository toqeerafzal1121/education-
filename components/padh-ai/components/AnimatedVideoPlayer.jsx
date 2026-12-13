'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  HelpCircle,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Pencil,
  PenTool,
  Play,
  RotateCcw,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import Stickman from './Stickman';
import WhiteboardDiagram from './WhiteboardDiagram';
import {
  DEFAULT_BASE_RATE,
  fetchGeminiTtsAudio,
  fetchSarvamTtsAudio,
  getBestVoice,
  getGeminiApiKey,
  getSarvamApiKey,
  isKannadaVoice,
  KANNADA_BASE_RATE,
  resolveBeatTtsPayload,
  resolveBestVoice,
  VOICE_PITCH,
  waitForVoices,
} from '../services/ttsService';

const ACCENT_PALETTE = ['#2D5A4C', '#C88A2B', '#C25934', '#366473'];

function getThemeAccentHex(themeLabel = '') {
  const sum = String(themeLabel)
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return ACCENT_PALETTE[sum % ACCENT_PALETTE.length];
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];
const BASE_WPM = 148;
const BEAT_BREATH_PAUSE_MS = 250;
const SCENE_ABSORB_PAUSE_MS = 650;

function estimateSegmentMs(text, speed = 1) {
  const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
  const baseMs = Math.max(2000, (words / BASE_WPM) * 60 * 1000);
  return baseMs / Math.max(0.5, speed);
}

function tokenizeLine(text) {
  const tokens = [];
  const regex = /\S+/g;
  let match;
  while ((match = regex.exec(text || '')) !== null) {
    tokens.push({
      word: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

export default function AnimatedVideoPlayer({
  storyboard,
  autoPlay = false,
  onPlaybackStart,
  onVideoComplete,
}) {
  const scenes = useMemo(() => storyboard?.scenes || [], [storyboard?.scenes]);
  const totalScenes = scenes.length;
  const accentHex = getThemeAccentHex(storyboard?.analogyTheme);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeBeatIndex, setActiveBeatIndex] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(false);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [surfaceMode, setSurfaceMode] = useState('whiteboard');
  const [hasEnded, setHasEnded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [activeCharIndex, setActiveCharIndex] = useState(-1);
  const [replayNonce, setReplayNonce] = useState(0);
  const [voiceLabel, setVoiceLabel] = useState('Neural Voice');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [interactionPhase, setInteractionPhase] = useState('idle');
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(null);

  const containerRef = useRef(null);
  const speechRunIdRef = useRef(0);
  const startBeatRef = useRef(0);
  const playbackSpeedRef = useRef(playbackSpeed);
  const voicesRef = useRef([]);
  const activeAudioRef = useRef(null);
  const hasTriggeredPrefetchRef = useRef(false);
  const onVideoCompleteRef = useRef(onVideoComplete);
  const onPlaybackStartRef = useRef(onPlaybackStart);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    onVideoCompleteRef.current = onVideoComplete;
    onPlaybackStartRef.current = onPlaybackStart;
  }, [onVideoComplete, onPlaybackStart]);

  useEffect(() => {
    if (isPlaying && !hasTriggeredPrefetchRef.current) {
      hasTriggeredPrefetchRef.current = true;
      onPlaybackStartRef.current?.();
    }
  }, [isPlaying]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const currentScene = scenes[currentIndex] || scenes[0];
  const currentBeats = useMemo(() => {
    if (!currentScene) return [];
    if (currentScene.beat1 && currentScene.beat2 && currentScene.beat3) {
      return [currentScene.beat1, currentScene.beat2, currentScene.beat3];
    }
    return currentScene.beats || [];
  }, [currentScene]);

  const currentBeat = currentBeats[activeBeatIndex] || currentBeats[0];
  const currentDisplayLine =
    currentBeat?.displayCaption || currentBeat?.spokenLine || '';
  const beatTokens = useMemo(
    () => tokenizeLine(currentDisplayLine),
    [currentDisplayLine]
  );

  useEffect(() => {
    let cancelled = false;
    const syncVoices = async (preloaded) => {
      const available = preloaded || (await waitForVoices(500));
      if (cancelled) return;
      if (available.length > 0) {
        voicesRef.current = available;
      }
      const selection = getBestVoice(storyboard?.language, voicesRef.current);
      setVoiceLabel(selection.label);
    };

    syncVoices();

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return () => {
        cancelled = true;
      };
    }

    const onVoicesChanged = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        syncVoices(available);
      }
    };

    window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
    return () => {
      cancelled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
    };
  }, [storyboard?.language]);

  const stopAllAudio = useCallback(() => {
    speechRunIdRef.current += 1;
    setIsSpeaking(false);
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.src = '';
      } catch {
        // ignore audio cleanup errors
      }
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const advanceToScene = useCallback(
    (nextSceneIdx, nextBeatIdx = 0, continuePlaying = true) => {
      setInteractionPhase('idle');
      setSelectedOptionIndex(null);
      setActiveCharIndex(-1);

      if (nextSceneIdx < totalScenes) {
        startBeatRef.current = nextBeatIdx;
        setActiveBeatIndex(nextBeatIdx);
        setCurrentIndex(nextSceneIdx);
        setIsPlaying(continuePlaying);
      } else {
        setIsPlaying(false);
        setHasEnded(true);
        setIsSpeaking(false);
        onVideoCompleteRef.current?.();
      }
    },
    [totalScenes]
  );

  const speakUtteranceText = useCallback(
    (
      text,
      runId,
      {
        onProgressFraction,
        onStart,
        mutedFallbackMs,
        langOverride,
        baseRate,
        voiceSelection,
      } = {}
    ) =>
      new Promise((resolve) => {
        if (runId !== speechRunIdRef.current) {
          resolve();
          return;
        }

        const cleanText = (text || '').trim();
        if (!cleanText) {
          resolve();
          return;
        }

        const isKanglish = storyboard?.language === 'Kanglish';
        const speed = playbackSpeedRef.current || 1;
        const effectiveBaseRate =
          baseRate || (isKanglish ? KANNADA_BASE_RATE : DEFAULT_BASE_RATE);
        const estMs =
          mutedFallbackMs ||
          estimateSegmentMs(cleanText, speed * effectiveBaseRate);
        let startTime = performance.now();

        let rafId = null;
        let watchdogId = null;
        let settled = false;
        let boundarySeen = false;
        let lastBoundaryAt = 0;
        let speechActuallyStarted = false;
        let useTimerOnlyFallback = false;
        let waitingForNetworkAudio = false;

        const finish = () => {
          if (settled) return;
          settled = true;
          if (rafId !== null) window.cancelAnimationFrame(rafId);
          if (watchdogId !== null) window.clearTimeout(watchdogId);
          setIsSpeaking(false);
          resolve();
        };

        const canUseBrowserTts =
          !isMuted &&
          typeof window !== 'undefined' &&
          'speechSynthesis' in window;
        const sarvamKey = !isMuted ? getSarvamApiKey() : '';
        const geminiKey = !isMuted ? getGeminiApiKey() : '';

        const tick = (now) => {
          if (settled || runId !== speechRunIdRef.current) {
            finish();
            return;
          }

          const activeAudio = activeAudioRef.current;
          if (
            activeAudio &&
            Number.isFinite(activeAudio.duration) &&
            activeAudio.duration > 0 &&
            !activeAudio.paused
          ) {
            const audioFrac = Math.min(
              1,
              Math.max(0, activeAudio.currentTime / activeAudio.duration)
            );
            onProgressFraction?.(audioFrac);
            rafId = window.requestAnimationFrame(tick);
            return;
          }

          if (!waitingForNetworkAudio) {
            const elapsed = now - startTime;
            const isMutedMode =
              isMuted ||
              useTimerOnlyFallback ||
              (!canUseBrowserTts && !sarvamKey && !geminiKey);

            if (
              onProgressFraction &&
              (!boundarySeen || now - lastBoundaryAt > 900 || isMutedMode)
            ) {
              const frac = Math.min(isMutedMode ? 1 : 0.96, elapsed / estMs);
              onProgressFraction(frac);
            }

            if (isMutedMode && elapsed >= estMs) {
              onProgressFraction?.(1);
              finish();
              return;
            }
          }

          rafId = window.requestAnimationFrame(tick);
        };

        rafId = window.requestAnimationFrame(tick);

        if (isMuted) {
          onStart?.();
          return;
        }

        const startBrowserTts = (resolvedSelection) => {
          waitingForNetworkAudio = false;
          if (settled || runId !== speechRunIdRef.current) return;
          if (!canUseBrowserTts) {
            startTime = performance.now();
            useTimerOnlyFallback = true;
            onStart?.();
            return;
          }

          const selection =
            resolvedSelection ||
            voiceSelection ||
            getBestVoice(storyboard?.language, voicesRef.current);
          const utterance = new SpeechSynthesisUtterance(cleanText);

          if (isKanglish) {
            // Strict kn-IN lock: never assign en-US, en-GB, en-IN, or hi-IN for Kanglish
            utterance.lang = 'kn-IN';
            if (selection?.voice && isKannadaVoice(selection.voice)) {
              utterance.voice = selection.voice;
            }
          } else {
            utterance.lang =
              langOverride ||
              selection?.lang ||
              (storyboard?.language === 'Simple English' ? 'en-IN' : 'hi-IN');
            if (selection?.voice) {
              utterance.voice = selection.voice;
            }
          }

          utterance.rate = effectiveBaseRate * speed;
          utterance.pitch = VOICE_PITCH;

          utterance.onstart = () => {
            if (runId !== speechRunIdRef.current || settled) return;
            startTime = performance.now();
            speechActuallyStarted = true;
            setIsSpeaking(true);
            onStart?.();
          };

          utterance.onboundary = (event) => {
            if (runId !== speechRunIdRef.current || settled) return;
            if (typeof event.charIndex === 'number') {
              boundarySeen = true;
              lastBoundaryAt = performance.now();
              const frac = Math.min(
                1,
                Math.max(0, event.charIndex / Math.max(1, cleanText.length))
              );
              onProgressFraction?.(frac);
            }
          };

          utterance.onend = () => {
            if (runId === speechRunIdRef.current) {
              onProgressFraction?.(1);
            }
            finish();
          };

          utterance.onerror = () => {
            if (!speechActuallyStarted || performance.now() - startTime < 350) {
              startTime = performance.now();
              useTimerOnlyFallback = true;
              onStart?.();
            } else {
              finish();
            }
          };

          startTime = performance.now();
          onStart?.();
          window.speechSynthesis.speak(utterance);

          watchdogId = window.setTimeout(() => {
            if (runId === speechRunIdRef.current && !window.speechSynthesis.speaking) {
              finish();
            }
          }, estMs + 4500);
        };

        const playAudioDataUrl = (audioUrl, applyPlaybackRate, onPlaybackFailure) => {
          waitingForNetworkAudio = false;
          if (settled || runId !== speechRunIdRef.current) return;
          const audio = new Audio(audioUrl);
          if (applyPlaybackRate) {
            audio.playbackRate = Math.min(2, Math.max(0.5, effectiveBaseRate * speed));
          }
          activeAudioRef.current = audio;
          audio.onplay = () => {
            if (runId !== speechRunIdRef.current || settled) return;
            startTime = performance.now();
            speechActuallyStarted = true;
            setIsSpeaking(true);
            onStart?.();
          };
          audio.onended = () => {
            if (runId === speechRunIdRef.current) {
              onProgressFraction?.(1);
            }
            finish();
          };
          audio.onerror = () => {
            onPlaybackFailure();
          };
          audio.play().catch(() => {
            onPlaybackFailure();
          });
        };

        const startGeminiTts = (resolvedSelection) => {
          if (!geminiKey) {
            startBrowserTts(resolvedSelection);
            return;
          }
          waitingForNetworkAudio = true;
          fetchGeminiTtsAudio({
            text: cleanText,
            language: storyboard?.language,
            geminiKey,
          })
            .then((audioUrl) => {
              playAudioDataUrl(audioUrl, true, () =>
                startBrowserTts(resolvedSelection)
              );
            })
            .catch(() => {
              startBrowserTts(resolvedSelection);
            });
        };

        const startSpeechFlow = async () => {
          const resolvedSelection =
            voiceSelection || (await resolveBestVoice(storyboard?.language));
          if (settled || runId !== speechRunIdRef.current) {
            finish();
            return;
          }

          setVoiceLabel(resolvedSelection.label);

          if (resolvedSelection.provider === 'sarvam' && sarvamKey) {
            waitingForNetworkAudio = true;
            fetchSarvamTtsAudio({
              text: cleanText,
              language: storyboard?.language,
              speed,
              sarvamKey,
            })
              .then((audioUrl) => {
                playAudioDataUrl(audioUrl, false, () => {
                  if (isKanglish && geminiKey) {
                    startGeminiTts(resolvedSelection);
                  } else {
                    startBrowserTts(resolvedSelection);
                  }
                });
              })
              .catch(() => {
                if (isKanglish && geminiKey) {
                  startGeminiTts(resolvedSelection);
                } else {
                  startBrowserTts(resolvedSelection);
                }
              });
            return;
          }

          if (resolvedSelection.provider === 'gemini-tts' && geminiKey) {
            startGeminiTts(resolvedSelection);
            return;
          }

          window.setTimeout(() => startBrowserTts(resolvedSelection), 35);
        };

        startSpeechFlow();
      }),
    [isMuted, storyboard?.language]
  );

  // Beat-Locked Audio Engine with Dual-Script Kanglish kn-IN routing
  useEffect(() => {
    if (!currentScene || !isPlaying || interactionPhase !== 'idle') return;

    const beats =
      currentScene.beat1 && currentScene.beat2 && currentScene.beat3
        ? [currentScene.beat1, currentScene.beat2, currentScene.beat3]
        : currentScene.beats || [];

    const startBeat = Math.min(
      Math.max(0, startBeatRef.current),
      Math.max(0, beats.length - 1)
    );
    const runId = ++speechRunIdRef.current;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    let cancelled = false;

    const runBeatSequence = async () => {
      const voiceSelection = await resolveBestVoice(storyboard?.language);
      if (cancelled || runId !== speechRunIdRef.current) return;
      setVoiceLabel(voiceSelection.label);

      for (let b = startBeat; b < beats.length; b++) {
        if (cancelled || runId !== speechRunIdRef.current) return;

        const beat = beats[b];
        const payload = resolveBeatTtsPayload(
          beat,
          storyboard?.language,
          voiceSelection
        );

        setActiveBeatIndex(b);
        setActiveCharIndex(0);

        await speakUtteranceText(payload.textToSpeak, runId, {
          langOverride: payload.lang,
          baseRate: payload.baseRate,
          voiceSelection,
          onStart: () => {
            if (!cancelled && runId === speechRunIdRef.current) {
              setActiveBeatIndex(b);
            }
          },
          onProgressFraction: (frac) => {
            if (!cancelled && runId === speechRunIdRef.current) {
              setActiveCharIndex(
                Math.floor(frac * Math.max(1, payload.displayText.length))
              );
            }
          },
        });

        if (cancelled || runId !== speechRunIdRef.current) return;

        if (b < beats.length - 1) {
          await new Promise((r) => window.setTimeout(r, BEAT_BREATH_PAUSE_MS));
        }
      }

      if (cancelled || runId !== speechRunIdRef.current) return;
      startBeatRef.current = 0;

      if (currentScene.interaction) {
        setIsPlaying(false);
        setSelectedOptionIndex(null);
        setInteractionPhase('asking');
        return;
      }

      await new Promise((r) => window.setTimeout(r, SCENE_ABSORB_PAUSE_MS));
      if (!cancelled && runId === speechRunIdRef.current) {
        advanceToScene(currentIndex + 1, 0, true);
      }
    };

    runBeatSequence();

    return () => {
      cancelled = true;
      stopAllAudio();
    };
  }, [
    currentIndex,
    currentScene,
    storyboard?.language,
    isPlaying,
    interactionPhase,
    replayNonce,
    speakUtteranceText,
    advanceToScene,
    stopAllAudio,
  ]);

  useEffect(() => {
    if (interactionPhase !== 'asking' || !currentScene?.interaction?.question) return;

    const runId = ++speechRunIdRef.current;
    const isKanglish = storyboard?.language === 'Kanglish';
    const spokenQuizQuestion = isKanglish
      ? currentScene.interaction.spokenQuestion || currentScene.interaction.question
      : currentScene.interaction.question;
    speakUtteranceText(spokenQuizQuestion, runId, {
      mutedFallbackMs: 1200,
      langOverride: isKanglish ? 'kn-IN' : undefined,
      baseRate: isKanglish ? KANNADA_BASE_RATE : DEFAULT_BASE_RATE,
    });

    return () => {
      stopAllAudio();
    };
  }, [interactionPhase, currentScene, storyboard?.language, speakUtteranceText, stopAllAudio]);

  useEffect(() => {
    if (
      interactionPhase !== 'answered' ||
      !currentScene?.interaction ||
      selectedOptionIndex === null
    ) {
      return;
    }

    let cancelled = false;
    const runId = ++speechRunIdRef.current;
    const isKanglish = storyboard?.language === 'Kanglish';
    const isCorrect = selectedOptionIndex === currentScene.interaction.correctIndex;
    const reactionText = isKanglish
      ? isCorrect
        ? currentScene.interaction.spokenRightReaction ||
          currentScene.interaction.rightReaction
        : currentScene.interaction.spokenWrongReaction ||
          currentScene.interaction.wrongReaction
      : isCorrect
        ? currentScene.interaction.rightReaction
        : currentScene.interaction.wrongReaction;

    const runReaction = async () => {
      await speakUtteranceText(reactionText, runId, {
        mutedFallbackMs: 1800,
        langOverride: isKanglish ? 'kn-IN' : undefined,
        baseRate: isKanglish ? KANNADA_BASE_RATE : DEFAULT_BASE_RATE,
      });
      if (cancelled || runId !== speechRunIdRef.current) return;

      await new Promise((r) => window.setTimeout(r, 450));
      if (cancelled || runId !== speechRunIdRef.current) return;

      advanceToScene(currentIndex + 1, 0, true);
    };

    runReaction();

    return () => {
      cancelled = true;
      stopAllAudio();
    };
  }, [
    interactionPhase,
    selectedOptionIndex,
    currentScene,
    currentIndex,
    storyboard?.language,
    speakUtteranceText,
    advanceToScene,
    stopAllAudio,
  ]);

  const handleSelectQuizOption = (optionIdx) => {
    if (interactionPhase !== 'asking' || !currentScene?.interaction) return;
    setSelectedOptionIndex(optionIdx);
    setInteractionPhase('answered');
  };

  const handlePlayPause = () => {
    if (interactionPhase !== 'idle') return;

    if (isPlaying) {
      stopAllAudio();
      startBeatRef.current = activeBeatIndex;
      setIsPlaying(false);
      return;
    }

    if (hasEnded) {
      setHasEnded(false);
      startBeatRef.current = 0;
      setActiveBeatIndex(0);
      setActiveCharIndex(-1);
      setCurrentIndex(0);
      setReplayNonce((n) => n + 1);
    } else {
      startBeatRef.current = activeBeatIndex;
    }
    setIsPlaying(true);
  };

  const handleRestart = () => {
    stopAllAudio();
    setInteractionPhase('idle');
    setSelectedOptionIndex(null);
    setHasEnded(false);
    startBeatRef.current = 0;
    setActiveBeatIndex(0);
    setActiveCharIndex(-1);
    setCurrentIndex(0);
    setReplayNonce((n) => n + 1);
    setIsPlaying(true);
  };

  const handleNextScene = () => {
    if (currentIndex >= totalScenes - 1) return;
    stopAllAudio();
    setHasEnded(false);
    advanceToScene(currentIndex + 1, 0, isPlaying);
    setReplayNonce((n) => n + 1);
  };

  const handleSelectBeat = (sceneIdx, beatIdx) => {
    if (sceneIdx < 0 || sceneIdx >= totalScenes) return;
    stopAllAudio();
    setHasEnded(false);
    advanceToScene(sceneIdx, beatIdx, isPlaying);
    setReplayNonce((n) => n + 1);
  };

  const handleSpeedChange = (newSpeed) => {
    playbackSpeedRef.current = newSpeed;
    setPlaybackSpeed(newSpeed);
    if (isPlaying && interactionPhase === 'idle') {
      stopAllAudio();
      startBeatRef.current = activeBeatIndex;
      setReplayNonce((n) => n + 1);
    }
  };

  const handleToggleMute = () => {
    if (!isMuted) {
      stopAllAudio();
    }
    setIsMuted((prev) => !prev);
  };

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  if (!currentScene) return null;

  const isWhiteboard = surfaceMode === 'whiteboard';
  const stickmanStroke = isWhiteboard ? '#1F2933' : '#f8fafc';
  const emotion = currentScene.stickmanEmotion || 'explaining';
  const activePose = currentBeat?.stickmanPose || 'pointing_mid';
  const effectiveVoiceLabel = getSarvamApiKey()
    ? storyboard?.language === 'Kanglish'
      ? 'Sarvam kn-IN (bulbul:v4-flash)'
      : 'Sarvam bulbul:v4-flash'
    : voiceLabel;

  const beatCount = currentBeats.length || 3;
  const sceneSliderPct = Math.round(((activeBeatIndex + 1) / beatCount) * 100);

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden rounded-2xl border border-[#DFDDD2] bg-white/95 shadow-sm transition-all duration-300 ${
        isFullscreen ? 'flex h-full w-full flex-col' : 'w-full max-w-[880px] mx-auto'
      }`}
    >
      {/* Top Bar: Pencil icon + 'Main Animated Whiteboard Stage' */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFDDD2] bg-[#F7F6F0]/90 px-3.5 py-2 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DCE6DC] text-[#1F3A2E]">
            <Pencil className="h-3.5 w-3.5" />
          </span>
          <span className="text-sm font-semibold text-[#1F2933]">
            Main 16:9 Animated Whiteboard Stage
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="max-w-[200px] truncate font-medium text-slate-600 sm:max-w-[280px]">
            {storyboard.title}
          </span>
          <span className="rounded-full bg-[#DCE6DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F3A2E]">
            Scene {currentIndex + 1}/{totalScenes}
          </span>
        </div>
      </div>

      {/* Compact Landscape Dot-Grid Warm Cream Canvas (#FAF8F3) */}
      <div
        className={`relative flex w-full flex-col overflow-hidden select-none transition-colors duration-300 ${
          isFullscreen ? 'flex-1 min-h-0' : 'h-[280px] sm:h-[330px] lg:h-[350px]'
        } ${isWhiteboard ? 'bg-[#FAF8F3]' : 'bg-[#0f172a]'}`}
        style={
          isWhiteboard
            ? {
                backgroundImage:
                  'radial-gradient(rgba(31, 41, 51, 0.08) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }
            : undefined
        }
      >
        {/* Subtle Stage Status Pill Row */}
        <div className="z-20 flex shrink-0 items-center justify-between px-4 pt-2 sm:px-5 sm:pt-2.5">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                isWhiteboard
                  ? 'border-[#DFDDD2] bg-white/90 text-[#1F2933]'
                  : 'border-slate-700 bg-slate-900/90 text-white'
              }`}
            >
              {storyboard.concept}
            </span>
            {storyboard.analogyTheme && (
              <span
                className={`hidden rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-block ${
                  isWhiteboard
                    ? 'border-[#C9DDD3] bg-[#DCE6DC]/75 text-[#1F3A2E]'
                    : 'border-slate-700 bg-slate-900/90 text-amber-200'
                }`}
              >
                Analogy: {storyboard.analogyTheme}
              </span>
            )}
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              isWhiteboard
                ? 'border-[#DFDDD2] bg-white/90 text-[#1F2933]'
                : 'border-slate-700 bg-slate-900/90 text-slate-100'
            }`}
          >
            {isMuted ? (
              <>
                <VolumeX className="h-3 w-3 text-rose-500" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2
                  className={`h-3 w-3 ${
                    isSpeaking ? 'animate-pulse text-[#2D5A4C]' : 'text-slate-500'
                  }`}
                />
                <span>{effectiveVoiceLabel}</span>
              </>
            )}
          </span>
        </div>

        {/* Dedicated Stage Grid: 24% Left Stickman / 76% Right Animated SVG Diagram */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${currentIndex}-${replayNonce}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="relative grid min-h-0 flex-1 grid-cols-[24%_76%] gap-2.5 px-3 py-1.5 sm:gap-3 sm:px-4 sm:py-2"
          >
            {/* Single Left Stickman standing on floor shadow */}
            <div className="flex h-full min-h-0 items-end justify-center border-b-2 border-[#D4D1C4] pb-0.5">
              <Stickman
                emotion={
                  interactionPhase === 'asking'
                    ? 'confused'
                    : interactionPhase === 'answered'
                      ? 'eureka'
                      : emotion
                }
                pose={
                  interactionPhase === 'asking'
                    ? 'thinking'
                    : interactionPhase === 'answered'
                      ? 'eureka'
                      : activePose
                }
                activeBeatIndex={activeBeatIndex}
                isSpeaking={isSpeaking}
                isPlaying={isPlaying || isSpeaking}
                direction="right"
                strokeColor={stickmanStroke}
                accentColor={accentHex}
                className="h-[90%] w-full max-w-[140px]"
              />
            </div>

            {/* Right Animated SVG Diagram */}
            <div className="relative h-full min-h-0 min-w-0">
              <WhiteboardDiagram
                scene={currentScene}
                analogyTheme={storyboard?.analogyTheme}
                surfaceMode={surfaceMode}
                activeBeatIndex={activeBeatIndex}
                isPlaying={isPlaying}
                isSfxMuted={isSfxMuted}
              />

              {/* Quick Check-In Card */}
              <AnimatePresence>
                {interactionPhase !== 'idle' && currentScene.interaction && (
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.25 }}
                    className="absolute inset-x-3 bottom-3 z-30 flex justify-center sm:inset-x-6 sm:bottom-4"
                  >
                    <div className="w-full max-w-lg rounded-2xl border border-[#C88A2B]/60 bg-white/95 p-3.5 shadow-lg backdrop-blur-md sm:p-4">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C88A2B]">
                          <HelpCircle className="h-3.5 w-3.5" />
                          Quick Check-In
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Select an option to continue
                        </span>
                      </div>

                      <p className="font-serif text-xs font-bold leading-snug text-[#1F2933] sm:text-sm">
                        {currentScene.interaction.question}
                      </p>

                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        {currentScene.interaction.options.map((optText, idx) => {
                          const isAnswered = interactionPhase === 'answered';
                          const isSelected = selectedOptionIndex === idx;
                          const isCorrectOption =
                            idx === currentScene.interaction.correctIndex;

                          let btnClass =
                            'border-[#DFDDD2] bg-[#FAF8F3] text-[#1F2933] hover:border-[#2D5A4C] hover:bg-[#DCE6DC]/50';
                          if (isAnswered) {
                            if (isCorrectOption) {
                              btnClass =
                                'border-[#2D5A4C] bg-[#DCE6DC] text-[#1F3A2E]';
                            } else if (isSelected) {
                              btnClass = 'border-rose-400 bg-rose-50 text-rose-900';
                            } else {
                              btnClass =
                                'border-[#DFDDD2] bg-slate-50 text-slate-400';
                            }
                          }

                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={isAnswered}
                              onClick={() => handleSelectQuizOption(idx)}
                              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all duration-300 ${btnClass}`}
                            >
                              <span>{optText}</span>
                              {isAnswered && isCorrectOption && (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D5A4C]" />
                              )}
                              {isAnswered && isSelected && !isCorrectOption && (
                                <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {interactionPhase === 'answered' && (
                        <p className="mt-2.5 rounded-lg bg-[#DCE6DC] px-3 py-1.5 text-xs font-medium text-[#1F3A2E]">
                          {selectedOptionIndex === currentScene.interaction.correctIndex
                            ? currentScene.interaction.rightReaction
                            : currentScene.interaction.wrongReaction}
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Play / Replay Overlay CTA */}
        {!isPlaying && interactionPhase === 'idle' && (
          <button
            type="button"
            onClick={handlePlayPause}
            aria-label={hasEnded ? 'Replay storyboard' : 'Play storyboard'}
            className="group absolute left-1/2 top-[47%] z-30 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border border-[#DFDDD2] bg-white/95 px-5 py-2.5 text-sm font-semibold text-[#1F2933] shadow-md backdrop-blur-md transition-all duration-300 hover:scale-105 hover:bg-[#DCE6DC]"
          >
            {hasEnded ? (
              <>
                <RotateCcw className="h-4 w-4 text-[#2D5A4C] transition group-hover:-rotate-45" />
                <span>Replay Lesson</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-[#2D5A4C] text-[#2D5A4C]" />
                <span>
                  {currentIndex > 0 || activeBeatIndex > 0 ? 'Resume' : 'Play Lesson'}
                </span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Bottom Audio & Beat Timeline Bar */}
      <div className="flex flex-col gap-2 border-t border-[#DFDDD2] bg-white p-2.5 sm:px-3.5">
        <div className="space-y-1.5">
          <div className="relative flex items-center justify-between gap-2">
            <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-[#EFECE3]">
              <div
                className="h-full rounded-full bg-[#2D5A4C] transition-all duration-300"
                style={{ width: `${sceneSliderPct}%` }}
              />
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded-full border border-[#DFDDD2] bg-[#FAF8F3] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1F3A2E]">
                Step {activeBeatIndex + 1} / {beatCount}
              </span>
              {currentBeats.map((beat, bIdx) => {
                const isActive = bIdx === activeBeatIndex;
                const isDone = bIdx < activeBeatIndex;
                return (
                  <button
                    key={bIdx}
                    type="button"
                    onClick={() => handleSelectBeat(currentIndex, bIdx)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      isActive
                        ? 'bg-[#2D5A4C] text-white'
                        : isDone
                          ? 'bg-[#DCE6DC] text-[#1F3A2E]'
                          : 'bg-[#F4F6F0] text-slate-600 hover:bg-[#E3E7DF]'
                    }`}
                  >
                    Beat {bIdx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {scenes.map((scene, sIdx) => {
              const isCurrent = sIdx === currentIndex;
              const isPast = sIdx < currentIndex;
              return (
                <button
                  key={scene.sceneNumber}
                  type="button"
                  onClick={() => handleSelectBeat(sIdx, 0)}
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
                    isCurrent
                      ? 'border-[#2D5A4C] bg-[#DCE6DC] font-semibold text-[#1F3A2E]'
                      : isPast
                        ? 'border-[#DFDDD2] bg-[#F4F6F0] text-[#2D5A4C]'
                        : 'border-[#DFDDD2] bg-white text-slate-500 hover:bg-[#F7F6F0]'
                  }`}
                >
                  Scene {sIdx + 1}
                  {scene.interaction ? ' • Quiz' : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePlayPause}
              disabled={interactionPhase !== 'idle'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D5A4C] px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#23473C] active:scale-95 disabled:opacity-50 sm:text-sm"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-white" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-white" />
                  <span>{hasEnded ? 'Replay' : 'Play'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DFDDD2] bg-[#F7F6F0] px-2.5 py-1.5 text-xs font-medium text-[#1F2933] transition hover:bg-[#E3E7DF]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              onClick={handleNextScene}
              disabled={currentIndex >= totalScenes - 1}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DFDDD2] bg-[#F7F6F0] px-2.5 py-1.5 text-xs font-medium text-[#1F2933] transition hover:bg-[#E3E7DF] disabled:opacity-40"
            >
              <span>Next</span>
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <div className="inline-flex items-center gap-0.5 rounded-xl border border-[#DFDDD2] bg-[#F7F6F0] p-0.5">
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => handleSpeedChange(spd)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    playbackSpeed === spd
                      ? 'bg-[#2D5A4C] text-white'
                      : 'text-slate-600 hover:bg-white hover:text-[#1F2933]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setSurfaceMode((m) => (m === 'whiteboard' ? 'chalkboard' : 'whiteboard'))
              }
              title="Toggle Notebook / Chalkboard"
              className="inline-flex items-center gap-1 rounded-xl border border-[#DFDDD2] bg-[#F7F6F0] px-2.5 py-1.5 text-xs font-medium text-[#1F2933] hover:bg-[#E3E7DF]"
            >
              <PenTool className="h-3.5 w-3.5 text-[#2D5A4C]" />
              <span>{isWhiteboard ? 'Cream' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSubtitles((s) => !s)}
              title="Toggle Subtitles"
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                showSubtitles
                  ? 'border-[#C9DDD3] bg-[#DCE6DC] text-[#1F3A2E]'
                  : 'border-[#DFDDD2] bg-[#F7F6F0] text-slate-500'
              }`}
            >
              <Subtitles className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsSfxMuted((m) => !m)}
              title={isSfxMuted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                !isSfxMuted
                  ? 'border-[#EBD19B] bg-[#FDF0D5] text-[#8A5A12]'
                  : 'border-[#DFDDD2] bg-[#F7F6F0] text-slate-400'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              title={isMuted ? 'Unmute Voice' : 'Mute Voice'}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                !isMuted
                  ? 'border-[#C9DDD3] bg-[#DCE6DC] text-[#1F3A2E]'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {isMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="inline-flex items-center justify-center rounded-xl border border-[#DFDDD2] bg-[#F7F6F0] p-1.5 text-[#1F2933] transition hover:bg-[#E3E7DF]"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {showSubtitles && (
          <div className="rounded-xl border border-[#DFDDD2] bg-[#F7F6F0] px-3 py-2 text-center">
            <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full bg-[#DCE6DC] px-2.5 py-0.5 text-[10px] font-semibold text-[#1F3A2E]">
                {currentScene.caption}
              </span>
              {currentBeat && (
                <span className="rounded-full border border-[#DFDDD2] bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  Beat {activeBeatIndex + 1}: {currentBeat.blockTitle}
                </span>
              )}
            </div>
            <p className="text-xs font-medium leading-relaxed text-[#1F2933] sm:text-sm">
              {beatTokens.map((token, idx) => {
                const isCurrentWord =
                  activeCharIndex >= token.start && activeCharIndex < token.end;
                const isSpoken = activeCharIndex >= token.end;

                return (
                  <span
                    key={`${idx}-${token.start}`}
                    className={`inline-block rounded px-0.5 transition-colors duration-150 ${
                      isCurrentWord
                        ? 'bg-[#FDF0D5] font-bold text-[#1F2933]'
                        : isSpoken
                          ? 'text-[#1F2933]'
                          : 'text-slate-500'
                    }`}
                  >
                    {token.word}{' '}
                  </span>
                );
              })}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
