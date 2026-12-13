"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  Lightbulb,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { LANGUAGE_OPTIONS } from "@/lib/demoData";

function pickVoiceForLanguage(voices, language) {
  const matchedOption = LANGUAGE_OPTIONS.find(
    (opt) => opt.value.toLowerCase() === String(language || "").toLowerCase()
  );
  const prefs = matchedOption?.speechPrefs || ["en-IN", "hi-IN"];

  for (const tag of prefs) {
    const exact = voices.find(
      (v) => v.lang.toLowerCase() === tag.toLowerCase()
    );
    if (exact) return { voice: exact, lang: exact.lang };
  }
  for (const tag of prefs) {
    const prefix = tag.split("-")[0].toLowerCase();
    const partial = voices.find((v) =>
      v.lang.toLowerCase().startsWith(prefix)
    );
    if (partial) return { voice: partial, lang: partial.lang };
  }

  const langLower = String(language || "").toLowerCase();
  if (langLower) {
    const byName = voices.find((v) =>
      v.name.toLowerCase().includes(langLower)
    );
    if (byName) return { voice: byName, lang: byName.lang };
  }

  return { voice: null, lang: prefs[0] };
}

export default function CinemaPlayer({
  videoData,
  emptyTitle = "SaralStudy Cinema Ready",
  emptyHint = "Hit Try Instant Demo to play the Operating System Deadlock video offline, or generate your own explainer above.",
  autoPlay = true,
}) {
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(Boolean(videoData && autoPlay));
  const [playbackRate, setPlaybackRate] = useState(1);
  const [voices, setVoices] = useState([]);

  const utteranceRef = useRef(null);
  const activeAudioRef = useRef(null);
  const speechSessionRef = useRef(0);
  const fallbackTimerRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  const stopSpeech = useCallback(() => {
    speechSessionRef.current += 1;
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
  }, []);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  useEffect(() => {
    if (!videoData || !isPlaying) {
      stopSpeech();
      return;
    }

    const scenes = videoData.scenes || [];
    const scene = scenes[currentSceneIndex];
    if (!scene) return;

    stopSpeech();
    const sessionId = speechSessionRef.current;

    const advanceOrFinish = () => {
      if (speechSessionRef.current !== sessionId) return;
      if (currentSceneIndex < scenes.length - 1) {
        setCurrentSceneIndex((prev) => prev + 1);
      } else {
        setIsPlaying(false);
      }
    };

    const hasSpeech =
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined";

    if (!hasSpeech || !scene.voiceover) {
      fallbackTimerRef.current = setTimeout(advanceOrFinish, 5500);
      return () => stopSpeech();
    }

    const speakScene = async () => {
      try {
        const ttsRes = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: scene.voiceover, voiceMode: "study" }),
        });
        if (speechSessionRef.current !== sessionId) return;
        const contentType = ttsRes.headers.get("content-type") || "";
        if (ttsRes.ok && contentType.includes("audio/mpeg")) {
          const blob = await ttsRes.blob();
          if (speechSessionRef.current !== sessionId) return;
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.playbackRate = playbackRate;
          activeAudioRef.current = audio;
          audio.onended = () => {
            URL.revokeObjectURL(url);
            activeAudioRef.current = null;
            advanceOrFinish();
          };
          audio.onerror = () => {
            URL.revokeObjectURL(url);
            activeAudioRef.current = null;
            advanceOrFinish();
          };
          await audio.play();
          return;
        }
      } catch {
        // Fallback to browser speechSynthesis
      }

      if (speechSessionRef.current !== sessionId) return;
      if (!hasSpeech) {
        fallbackTimerRef.current = setTimeout(advanceOrFinish, 5500);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(scene.voiceover);
      const availableVoices =
        voices.length > 0 ? voices : window.speechSynthesis.getVoices();
      const { voice, lang } = pickVoiceForLanguage(
        availableVoices,
        videoData.language
      );

      utterance.lang = lang;
      utterance.rate = playbackRate;
      utterance.pitch = 1;
      if (voice) utterance.voice = voice;

      utterance.onend = () => advanceOrFinish();
      utterance.onerror = (event) => {
        if (speechSessionRef.current !== sessionId) return;
        if (event?.error === "canceled" || event?.error === "interrupted") return;
        fallbackTimerRef.current = setTimeout(advanceOrFinish, 4500);
      };

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    };

    speakScene();

    return () => stopSpeech();
  }, [videoData, currentSceneIndex, isPlaying, playbackRate, voices, stopSpeech]);

  const handleTogglePlay = () => {
    if (!videoData) return;
    if (isPlaying) {
      stopSpeech();
      setIsPlaying(false);
    } else {
      if (
        currentSceneIndex >= (videoData.scenes?.length || 1) - 1 &&
        typeof window !== "undefined" &&
        !window.speechSynthesis?.speaking
      ) {
        setCurrentSceneIndex(0);
      }
      setIsPlaying(true);
    }
  };

  const handleReplay = () => {
    if (!videoData) return;
    stopSpeech();
    setCurrentSceneIndex(0);
    setIsPlaying(true);
  };

  const handleSelectScene = (index) => {
    if (!videoData) return;
    stopSpeech();
    setCurrentSceneIndex(index);
    setIsPlaying(true);
  };

  const activeScene = videoData?.scenes?.[currentSceneIndex] || null;

  return (
    <section className="bg-stone-950 rounded-2xl p-4 sm:p-6 text-stone-100 shadow-xl border border-stone-800/80 md:aspect-video flex flex-col justify-between gap-4 overflow-hidden">
      {!videoData ? (
        <div className="flex-1 flex flex-col items-center justify-center py-14 text-center space-y-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-900 border border-stone-800 text-3xl">
            🎬
          </div>
          <div className="space-y-1.5 max-w-md px-4">
            <h2 className="text-lg font-semibold text-white">{emptyTitle}</h2>
            <p className="text-sm text-stone-400">{emptyHint}</p>
          </div>
        </div>
      ) : (
        <>
          {/* Top Bar & Clickable 5-Scene Progress Bars */}
          <div className="space-y-3 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-stone-400">
                  <span>
                    Scene {currentSceneIndex + 1} / {videoData.scenes.length}
                  </span>
                  <span>•</span>
                  <span className="text-indigo-400">{videoData.language}</span>
                </div>
                <h2 className="text-base sm:text-xl font-semibold text-white tracking-tight truncate">
                  {videoData.title}
                </h2>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${isPlaying
                    ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                    : "border-stone-700 bg-stone-900 text-stone-400"
                  }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                {isPlaying ? "Speaking" : "Paused"}
              </span>
            </div>

            <div
              className="grid grid-cols-5 gap-2"
              role="tablist"
              aria-label="Scene progress bars"
            >
              {videoData.scenes.map((scene, idx) => {
                const isActive = idx === currentSceneIndex;
                const isCompleted = idx < currentSceneIndex;
                return (
                  <button
                    key={scene.step ?? idx}
                    type="button"
                    onClick={() => handleSelectScene(idx)}
                    title={`Scene ${idx + 1}: ${scene.heading}`}
                    className="group relative h-2 w-full overflow-hidden rounded-full bg-stone-800 cursor-pointer focus:outline-none"
                  >
                    <motion.div
                      className={`h-full rounded-full ${isActive
                          ? "bg-indigo-500"
                          : isCompleted
                            ? "bg-indigo-400/75"
                            : "bg-transparent group-hover:bg-stone-700"
                        }`}
                      initial={false}
                      animate={{
                        width: isCompleted || isActive ? "100%" : "0%",
                      }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Animated Scene Stage */}
          <div className="flex-1 flex flex-col justify-center min-h-0">
            <AnimatePresence mode="wait">
              {activeScene && (
                <motion.div
                  key={`${videoData.title}-${currentSceneIndex}`}
                  initial={{ opacity: 0, y: 14, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.985 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-4"
                >
                  <div className="flex flex-col items-center text-center space-y-2">
                    <motion.div
                      initial={{ scale: 0.82, rotate: -4 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 18,
                      }}
                      className="inline-flex items-center justify-center rounded-2xl bg-stone-900 border border-stone-800 px-5 py-2.5 text-3xl sm:text-4xl tracking-widest shadow-inner"
                    >
                      {activeScene.visual_emoji}
                    </motion.div>

                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-widest text-amber-400">
                        Step 0{activeScene.step}
                      </span>
                      <h3 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
                        {activeScene.heading}
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.06, duration: 0.3 }}
                      className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                        <Lightbulb className="h-4 w-4" />
                        <span>Desi Analogy ({videoData.language})</span>
                      </div>
                      <p className="text-sm leading-relaxed text-stone-100">
                        {activeScene.analogy_text}
                      </p>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.12, duration: 0.3 }}
                      className="rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                        <BookOpenCheck className="h-4 w-4" />
                        <span>Exam Concept</span>
                      </div>
                      <p className="text-sm leading-relaxed text-stone-100 font-medium">
                        {activeScene.concept_text}
                      </p>
                    </motion.div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Live Subtitles & Transport Controls */}
          <div className="space-y-3 shrink-0">
            {activeScene?.voiceover && (
              <div className="rounded-xl bg-black/60 border border-stone-800 px-4 py-2.5 text-center">
                <p className="text-xs sm:text-sm text-stone-200 leading-relaxed">
                  {activeScene.voiceover}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-800/90 pt-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 active:scale-[0.98] cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-4 w-4 fill-white" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-white" />
                      Play
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReplay}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-sm font-medium text-stone-200 transition hover:bg-stone-800 hover:border-stone-600 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Replay
                </button>

                <select
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  aria-label="Playback speed"
                  className="rounded-xl border border-stone-700 bg-stone-900 px-2.5 py-2 text-xs font-mono text-stone-200 cursor-pointer"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1.0x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentSceneIndex === 0}
                  onClick={() => handleSelectScene(currentSceneIndex - 1)}
                  aria-label="Previous scene"
                  className="inline-flex items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-2 text-stone-300 transition hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={currentSceneIndex >= videoData.scenes.length - 1}
                  onClick={() => handleSelectScene(currentSceneIndex + 1)}
                  aria-label="Next scene"
                  className="inline-flex items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-2 text-stone-300 transition hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
