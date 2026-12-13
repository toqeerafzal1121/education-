"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  HeartHandshake,
  Sparkles,
  Send,
  Volume2,
  ShieldAlert,
  Lock,
  Mic,
  FileUp,
  X,
  Square,
  Copy,
  Check,
  RotateCcw,
  Plus,
  PhoneCall,
  PhoneOff,
} from "lucide-react";
import LanguageSearchSelect from "./LanguageSearchSelect";
import { LANGUAGE_OPTIONS } from "@/lib/demoData";
import { readFileAsDataUrl } from "@/lib/fileUtils";
import {
  fetchGeminiTtsAudio,
  fetchSarvamTtsAudio,
  getGeminiApiKey,
  getSarvamApiKey,
  sanitizeSpeechText,
  selectNaturalBrowserVoice,
  splitIntoNaturalSpeechChunks,
  waitForVoices,
} from "@/components/padh-ai/services/ttsService";

const DAILY_QUOTES = [
  "Consistency beats intensity. Even 25 focused minutes today moves your score forward.",
  "Every wrong answer you fix today is 4 marks saved on exam day.",
  "You don't need to finish the whole syllabus tonight—just master one weak topic.",
];

const MOOD_OPTIONS = [
  {
    id: "panic",
    label: "😅 Exam Panic",
    starter:
      "Okay I'm lowkey panicking—my exam is right around the corner and my brain feels completely blank!",
  },
  {
    id: "procrastinating",
    label: "🦥 Procrastinating",
    starter:
      "I'm procrastinating hard and still scrolling instead of studying. Snap me out of it!",
  },
  {
    id: "roast",
    label: "🔥 Roast Me Into Studying",
    starter:
      "Roast me into opening my textbook right now—I've been 'starting in 5 minutes' for two hours!",
  },
  {
    id: "fried",
    label: "🧠 Brain Fried",
    starter:
      "My brain is completely fried after staring at notes. Give me a witty reset!",
  },
];

const INITIAL_ASSISTANT_MESSAGE = {
  role: "assistant",
  content:
    "Hey! Opening the syllabus at the eleventh hour again, or actually ahead of schedule for once? Pick your current vibe above—or tell me what exam is haunting you and how many chapters are left.",
  quickReplies: [
    "Okay fine, give me a 20-min timer plan",
    "Roast me harder, I'm still scrolling",
    "Quiz me on 1 easy question to build confidence",
  ],
};

function stripLiveChipsTag(rawText) {
  // Hide partial or complete [CHIPS: ...] trailing tag while streaming
  return String(rawText || "").replace(/\n*\[CHIPS:[\s\S]*$/i, "").trimEnd();
}

function buildFallbackChips(userText, mood) {
  const lower = String(userText || "").toLowerCase();
  if (mood === "roast" || lower.includes("roast") || lower.includes("scroll")) {
    return [
      "Okay fine, give me a 20-min timer plan",
      "Roast me harder, I'm still scrolling",
      "Quiz me on 1 easy question to build confidence",
    ];
  }
  if (mood === "panic" || lower.includes("panic") || lower.includes("scared") || lower.includes("tomorrow")) {
    return [
      "Help me triage my top 3 scoring topics",
      "Quiz me on 1 easy question to build confidence",
      "Give me a 20-min calm sprint plan",
    ];
  }
  return [
    "Give me a 20-min timer plan",
    "Explain my weakest topic in 4 bullets",
    "Quiz me on 1 quick question",
  ];
}

function parseReplyAndChips(rawText, userText, mood) {
  const str = String(rawText || "");
  const match = str.match(/\[CHIPS:\s*([^\]]+)\]\s*$/i);
  const cleanContent = stripLiveChipsTag(str);

  if (match && match[1]) {
    const parsed = match[1]
      .split("|")
      .map((s) => s.trim().replace(/^["'“”]+|["'“”]+$/g, "").trim())
      .filter(Boolean)
      .slice(0, 3);
    if (parsed.length > 0) {
      return { cleanContent, quickReplies: parsed };
    }
  }

  return {
    cleanContent,
    quickReplies: buildFallbackChips(userText, mood),
  };
}

function looksLikeRawJsonError(text) {
  const t = String(text || "").trim();
  if (!t) return false;
  return (
    (t.startsWith("{") && t.includes('"error"')) ||
    t.includes('"status":"NOT_FOUND"') ||
    t.includes("models/gemini-")
  );
}

function getSpeechRecognitionLocale(language) {
  const lower = String(language || "").toLowerCase();
  if (lower.includes("kanglish") || lower.includes("kannada")) return "kn-IN";
  if (lower.includes("tanglish") || lower.includes("tamil")) return "ta-IN";
  if (lower.includes("hinglish") || lower.includes("hindi")) return "hi-IN";
  if (lower === "english" || lower === "simple english") return "en-IN";
  const opt = LANGUAGE_OPTIONS.find((l) => l.value === language);
  return opt?.speechPrefs?.[0] || "en-IN";
}

function buildWarmOfflineFallback(userText) {
  const lower = String(userText || "").toLowerCase();
  const isStressed =
    /\b(scared|anxious|panic|stress|worried|nervous|afraid|exam tomorrow|overwhelmed|blank)\b/.test(
      lower
    );

  if (isStressed) {
    return [
      "Hey, take a slow breath—it's completely normal to feel nervous right before an exam. You know more than your panic is letting you believe right now.",
      "",
      "**Here is a quick 3-step last-minute reset:**",
      "1. **60-Second Breathing Reset:** Step away from the screen for one minute—inhale 4s, hold 4s, exhale 6s so your brain can actually recall what you studied.",
      "2. **High-Yield Triage:** Don't try to read every page. Pick only the top 3–4 scoring formulas, definitions, or repeated past-paper topics.",
      "3. **Sleep + Recall Balance:** Do one crisp 25-minute active recall sweep, then protect your sleep—a rested brain catches tricky questions way better than a blurry all-nighter.",
      "",
      "_Live AI took a quick pause—tap **Retry** below anytime to reconnect._",
    ].join("\n");
  }

  return "Hey! I hit a quick connection hiccup reaching the AI server—take a breath and tap **Retry** below to get your full response.";
}

export default function MotivationBuddy({ activityContext = null }) {
  const [language, setLanguage] = useState("English");
  const [activeMood, setActiveMood] = useState("");
  const [messages, setMessages] = useState([INITIAL_ASSISTANT_MESSAGE]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [safetyAlert, setSafetyAlert] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [voiceMode, setVoiceMode] = useState("buddy");
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLiveVoiceChat, setIsLiveVoiceChat] = useState(false);
  const [showVoicePopup, setShowVoicePopup] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [attachedPdf, setAttachedPdf] = useState(null);
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef(null);
  const pdfInputRef = useRef(null);
  const activeAudioRef = useRef(null);
  const abortControllerRef = useRef(null);
  const liveVoiceActiveRef = useRef(false);
  const speechRunIdRef = useRef(0);
  const messagesRef = useRef(messages);
  const restartTimerRef = useRef(null);
  const [copiedIdx, setCopiedIdx] = useState(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    return () => {
      liveVoiceActiveRef.current = false;
      speechRunIdRef.current += 1;
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort?.();
        } catch {
          // ignore
        }
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    speechRunIdRef.current += 1;
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.src = "";
      } catch {
        // ignore audio cleanup
      }
      activeAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const playAudioDataUrl = (audioUrl, runId) =>
    new Promise((resolve, reject) => {
      if (runId !== speechRunIdRef.current) {
        resolve(false);
        return;
      }
      const audio = new Audio(audioUrl);
      activeAudioRef.current = audio;
      audio.onended = () => {
        if (activeAudioRef.current === audio) activeAudioRef.current = null;
        resolve(true);
      };
      audio.onerror = () => {
        if (activeAudioRef.current === audio) activeAudioRef.current = null;
        reject(new Error("Audio playback failed"));
      };
      audio.play().catch((err) => {
        if (activeAudioRef.current === audio) activeAudioRef.current = null;
        reject(err);
      });
    });

  const speakChunkedBrowserFallback = async (cleanSpeech, runId) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const voices = await waitForVoices(450);
    if (runId !== speechRunIdRef.current) return;

    const selected = selectNaturalBrowserVoice(language, voices);
    const chunks = splitIntoNaturalSpeechChunks(cleanSpeech);
    if (chunks.length === 0) return;

    for (let i = 0; i < chunks.length; i++) {
      if (runId !== speechRunIdRef.current) return;
      const chunkText = chunks[i];

      await new Promise((resolve) => {
        if (runId !== speechRunIdRef.current) {
          resolve();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(chunkText);
        utterance.lang = selected.lang;
        if (selected.voice) utterance.voice = selected.voice;
        utterance.rate = selected.rate; // 0.96
        utterance.pitch = selected.pitch; // 1.05
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.speak(utterance);
      });

      if (runId !== speechRunIdRef.current) return;
      // Natural 220ms breathing pause between phrases
      if (i < chunks.length - 1) {
        await new Promise((r) => setTimeout(r, 220));
      }
    }
  };

  const speakText = async (text, options = {}) => {
    const forceSpeak =
      typeof options === "boolean" ? options : Boolean(options?.forceSpeak);
    const cleanSpeech = sanitizeSpeechText(text);
    if ((!speakReplies && !forceSpeak) || !cleanSpeech || typeof window === "undefined") {
      return;
    }

    stopSpeaking();
    const runId = speechRunIdRef.current;
    setIsSpeaking(true);

    try {
      const sarvamKey = getSarvamApiKey();
      const geminiKey = getGeminiApiKey();

      // 1) Sarvam AI bulbul:v4-flash if NEXT_PUBLIC_SARVAM_API_KEY is set
      if (sarvamKey) {
        try {
          const sarvamUrl = await fetchSarvamTtsAudio({
            text: cleanSpeech,
            language,
            sarvamKey,
          });
          if (runId !== speechRunIdRef.current) return;
          await playAudioDataUrl(sarvamUrl, runId);
          return;
        } catch {
          // fall through to Gemini TTS
        }
      }

      // 2) Expressive Gemini 3.8 Flash TTS (warm, reassuring, conversational)
      if (geminiKey) {
        try {
          const geminiUrl = await fetchGeminiTtsAudio({
            text: cleanSpeech,
            language,
            style: voiceMode,
            geminiKey,
          });
          if (runId !== speechRunIdRef.current) return;
          await playAudioDataUrl(geminiUrl, runId);
          return;
        } catch {
          // fall through to /api/tts or natural browser voice
        }
      }

      // 3) Server /api/tts (ElevenLabs if configured)
      try {
        const ttsRes = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: cleanSpeech, voiceMode }),
        });
        const contentType = ttsRes.headers.get("content-type") || "";
        if (ttsRes.ok && contentType.includes("audio/mpeg")) {
          const blob = await ttsRes.blob();
          const url = URL.createObjectURL(blob);
          try {
            await playAudioDataUrl(url, runId);
          } finally {
            URL.revokeObjectURL(url);
          }
          return;
        }
      } catch {
        // fall through to chunked browser neural voice
      }

      // 4) Natural browser neural voice fallback with 220ms micro-pauses
      await speakChunkedBrowserFallback(cleanSpeech, runId);
    } finally {
      if (runId === speechRunIdRef.current) {
        setIsSpeaking(false);
      }
    }
  };

  const stopGenerating = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsSending(false);
  };

  const handleNewChat = () => {
    stopGenerating();
    stopSpeaking();
    setSafetyAlert(false);
    setActiveMood("");
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
  };

  const handleCopy = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const renderInline = (line) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-semibold text-stone-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code
            key={i}
            className="rounded bg-stone-200/80 px-1.5 py-0.5 font-mono text-xs text-indigo-800"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  const renderFormattedText = (text) => {
    if (!text) return null;
    const blocks = text.split(/(```[\s\S]*?```)/g);
    return (
      <div className="space-y-2 leading-relaxed">
        {blocks.map((block, bIdx) => {
          if (block.startsWith("```") && block.endsWith("```")) {
            const code = block.replace(/^```[^\n]*\n?/, "").replace(/```$/, "");
            return (
              <pre
                key={bIdx}
                className="overflow-x-auto rounded-xl bg-stone-900 p-3 font-mono text-xs text-stone-100"
              >
                <code>{code}</code>
              </pre>
            );
          }
          return block.split("\n").map((line, lIdx) => {
            const trimmed = line.trim();
            if (!trimmed) return <div key={`${bIdx}-${lIdx}`} className="h-1" />;
            if (trimmed.startsWith("### ")) {
              return (
                <h4 key={`${bIdx}-${lIdx}`} className="text-sm font-bold text-stone-900 pt-1">
                  {renderInline(trimmed.slice(4))}
                </h4>
              );
            }
            if (trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
              return (
                <h3 key={`${bIdx}-${lIdx}`} className="text-base font-bold text-stone-900 pt-1">
                  {renderInline(trimmed.replace(/^#+\s+/, ""))}
                </h3>
              );
            }
            if (/^[-*•]\s+/.test(trimmed)) {
              return (
                <div key={`${bIdx}-${lIdx}`} className="flex items-start gap-2 pl-1">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <span>{renderInline(trimmed.replace(/^[-*•]\s+/, ""))}</span>
                </div>
              );
            }
            if (/^\d+\.\s+/.test(trimmed)) {
              const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
              return (
                <div key={`${bIdx}-${lIdx}`} className="flex items-start gap-2 pl-1">
                  <span className="font-semibold text-indigo-700 shrink-0">{match[1]}</span>
                  <span>{renderInline(match[2])}</span>
                </div>
              );
            }
            return <p key={`${bIdx}-${lIdx}`}>{renderInline(line)}</p>;
          });
        })}
      </div>
    );
  };

  const beginRecognitionRef = useRef(null);

  const endLiveVoiceChat = useCallback(() => {
    liveVoiceActiveRef.current = false;
    setIsLiveVoiceChat(false);
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    setLiveTranscript("");
    setShowVoicePopup(false);
    stopSpeaking();
  }, [stopSpeaking]);

  const sendMessage = async (
    textToSend,
    baseMessages = null,
    moodOverride = null,
    modeOverride = null,
    isVoiceCall = false
  ) => {
    const trimmed = String(textToSend || "").trim();
    if (!trimmed || isSending) return;

    const effectiveMood = moodOverride !== null ? moodOverride : activeMood;
    const effectiveMode = modeOverride !== null ? modeOverride : voiceMode;
    const historySource = baseMessages || messagesRef.current || messages;
    const nextHistory = [...historySource, { role: "user", content: trimmed }];
    setMessages([...nextHistory, { role: "assistant", content: "" }]);
    setInput("");
    setIsSending(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let spokenResult = "";

    try {
      const res = await fetch("/api/buddy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          language,
          mode: effectiveMode,
          mood: effectiveMood,
          isVoiceCall,
          history: historySource.map((m) => ({
            role: m.role,
            content: m.content,
            isFallback: Boolean(m.isFallback),
          })),
          activityContext,
          attachedPdf,
          stream: true,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not reach buddy.");
        if (data.safetyTriggered) setSafetyAlert(true);
        if (looksLikeRawJsonError(data.reply)) {
          throw new Error("Raw JSON error");
        }
        const { cleanContent, quickReplies } = parseReplyAndChips(
          data.reply,
          trimmed,
          effectiveMood
        );
        setMessages([
          ...nextHistory,
          { role: "assistant", content: cleanContent, quickReplies },
        ]);
        spokenResult = cleanContent;
      } else {
        if (!res.ok || !res.body) {
          throw new Error("Could not reach buddy.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let fullReply = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          fullReply += decoder.decode(value, { stream: true });
          if (looksLikeRawJsonError(fullReply)) {
            throw new Error("Upstream AI error");
          }
          const liveClean = stripLiveChipsTag(fullReply);
          setMessages([...nextHistory, { role: "assistant", content: liveClean }]);
        }

        if (!fullReply.trim() || looksLikeRawJsonError(fullReply)) {
          throw new Error("Empty or invalid response");
        }

        const { cleanContent, quickReplies } = parseReplyAndChips(
          fullReply,
          trimmed,
          effectiveMood
        );
        setMessages([
          ...nextHistory,
          { role: "assistant", content: cleanContent, quickReplies },
        ]);
        spokenResult = cleanContent;
      }
    } catch (err) {
      if (err?.name === "AbortError") {
        return;
      }
      const fallbackReply = buildWarmOfflineFallback(trimmed);
      setMessages([
        ...nextHistory,
        {
          role: "assistant",
          content: fallbackReply,
          isFallback: true,
          quickReplies: buildFallbackChips(trimmed, effectiveMood),
        },
      ]);
      spokenResult = fallbackReply;
    } finally {
      abortControllerRef.current = null;
      setIsSending(false);
    }

    if (spokenResult) {
      await speakText(spokenResult, { forceSpeak: isVoiceCall });
      if (isVoiceCall && liveVoiceActiveRef.current) {
        restartTimerRef.current = setTimeout(() => {
          if (liveVoiceActiveRef.current) {
            beginRecognitionRef.current?.(true);
          }
        }, 250);
      }
    }
  };

  const handleSelectMood = (moodObj) => {
    if (isSending) return;
    setActiveMood(moodObj.id);
    const nextMode =
      moodObj.id === "roast"
        ? "roast"
        : voiceMode === "study" || voiceMode === "normal"
          ? "buddy"
          : voiceMode;
    if (nextMode !== voiceMode) {
      setVoiceMode(nextMode);
    }
    sendMessage(moodObj.starter, null, moodObj.id, nextMode);
  };

  const handleRegenerate = () => {
    if (isSending || messages.length < 2) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    const actualIdx = messages.length - 1 - lastUserIdx;
    const lastUserMsg = messages[actualIdx].content;
    const base = messages.slice(0, actualIdx);
    sendMessage(lastUserMsg, base);
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    await sendMessage(input);
  };

  const beginRecognitionTurn = (continuousCall = false) => {
    if (typeof window === "undefined") return;
    if (continuousCall && !liveVoiceActiveRef.current) return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError(
        "Voice input (SpeechRecognition) is not supported in this browser. Try Chrome or Edge on localhost."
      );
      if (continuousCall) endLiveVoiceChat();
      return;
    }

    stopSpeaking();
    setVoiceError("");

    const recognition = new SpeechRecognition();
    recognition.lang = getSpeechRecognitionLocale(language);
    recognition.interimResults = true;
    let finalTranscript = "";
    let fatalError = false;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript + " ";
        } else {
          interim += res[0].transcript;
        }
      }
      setLiveTranscript((finalTranscript + interim).trim());
    };

    recognition.onend = () => {
      setIsListening(false);
      const spoken = finalTranscript.trim();
      if (spoken) {
        setLiveTranscript("");
        sendMessage(spoken, messagesRef.current, null, null, continuousCall);
      } else if (continuousCall && liveVoiceActiveRef.current && !fatalError) {
        restartTimerRef.current = setTimeout(() => {
          if (liveVoiceActiveRef.current) {
            beginRecognitionRef.current?.(true);
          }
        }, 300);
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      const code = event?.error || "unknown";
      if (code === "no-speech" && continuousCall && liveVoiceActiveRef.current) {
        return;
      }
      if (code === "aborted") {
        fatalError = true;
        return;
      }
      fatalError = true;
      setVoiceError(
        code === "not-allowed"
          ? "Microphone permission denied. Allow mic access in your browser address bar."
          : `Voice recognition error: ${code}`
      );
      if (continuousCall) {
        endLiveVoiceChat();
      }
    };

    recognitionRef.current = recognition;
    setShowVoicePopup(true);
    setLiveTranscript("");
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  useEffect(() => {
    beginRecognitionRef.current = beginRecognitionTurn;
  });

  const handleVoiceInput = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    beginRecognitionTurn(false);
  };

  const handleToggleLiveVoiceChat = () => {
    if (isLiveVoiceChat) {
      endLiveVoiceChat();
      return;
    }
    setVoiceError("");
    setSpeakReplies(true);
    liveVoiceActiveRef.current = true;
    setIsLiveVoiceChat(true);
    beginRecognitionTurn(true);
  };

  return (
    <div className="space-y-6">
      {/* Daily Motivation Card */}
      <section className="rounded-2xl border border-indigo-200/70 bg-indigo-50/75 backdrop-blur-md shadow-sm dark:border-indigo-400/20 dark:bg-indigo-950/55 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Daily Motivation</span>
          </div>
          <p className="text-base sm:text-lg font-medium text-stone-900 dark:text-stone-100">
            &ldquo;{DAILY_QUOTES[quoteIdx]}&rdquo;
          </p>
        </div>
        <button
          type="button"
          onClick={() => setQuoteIdx((i) => (i + 1) % DAILY_QUOTES.length)}
          className="rounded-xl border border-indigo-200 bg-white/90 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-400/30 dark:bg-slate-900/80 dark:text-indigo-300 cursor-pointer"
        >
          New Quote
        </button>
      </section>

      {/* Safety & Privacy Banner */}
      {safetyAlert && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 flex items-start gap-3 text-sm text-red-900">
          <ShieldAlert className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              Need immediate support? Call Tele-MANAS: 14416
            </p>
            <p className="text-xs text-red-800">
              Free, 24/7, confidential mental health support across India. You
              can also reach out to a trusted friend, family member, or campus
              counselor.
            </p>
          </div>
        </div>
      )}

      {/* Friendly Chat & Voice Buddy */}
      <section className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 dark:border-white/10 pb-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <HeartHandshake className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Study Buddy Chat
              </h3>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
              <Lock className="h-3 w-3" />
              <span>
                Friendly AI study buddy, not a therapist. Chats stay private on
                your device.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={voiceMode}
              onChange={(e) => setVoiceMode(e.target.value)}
              aria-label="Voice mode"
              className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
            >
              <option value="buddy">Buddy Mode</option>
              <option value="roast">Roast / Hype Mode</option>
              <option value="study">Study Mode</option>
              <option value="normal">Normal Voice</option>
            </select>
            <div className="w-40">
              <LanguageSearchSelect
                value={language}
                onChange={setLanguage}
                align="right"
              />
            </div>
            <button
              type="button"
              onClick={handleNewChat}
              title="Start a new chat"
              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New Chat
            </button>
            <button
              type="button"
              onClick={() => setSpeakReplies((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                speakReplies
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-stone-200 bg-white text-stone-600"
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" />
              {speakReplies ? "Voice On" : "Voice Off"}
            </button>
          </div>
        </div>

        {/* Current Vibe / Mood Selector Bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-[#FAF9F6] dark:border-white/10 dark:bg-slate-800/75 px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Current Vibe:
          </span>
          {MOOD_OPTIONS.map((moodObj) => {
            const isActive = activeMood === moodObj.id;
            return (
              <button
                key={moodObj.id}
                type="button"
                disabled={isSending}
                onClick={() => handleSelectMood(moodObj)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50 ${
                  isActive
                    ? "border-indigo-500 bg-indigo-600 text-white shadow-2xs"
                    : "border-stone-200 bg-white text-stone-700 hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-white/10 dark:bg-slate-900/80 dark:text-stone-200 dark:hover:bg-indigo-950/60"
                }`}
              >
                {moodObj.label}
              </button>
            );
          })}
        </div>

        {/* Messages */}
        <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
          {messages.map((m, idx) => {
            const isLastAssistant =
              m.role === "assistant" && idx === messages.length - 1;
            return (
              <div
                key={idx}
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-indigo-600 text-white ml-10"
                    : "bg-[#FAF9F6]/90 border border-stone-200 text-stone-800 mr-6 dark:bg-slate-800/80 dark:border-white/10 dark:text-stone-100"
                }`}
              >
                {m.role === "user" ? (
                  <span className="whitespace-pre-wrap">{m.content}</span>
                ) : (
                  <div className="space-y-2">
                    {m.content ? (
                      renderFormattedText(m.content)
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-stone-400 py-1">
                        <span className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />
                        <span>Thinking...</span>
                      </div>
                    )}
                    {m.content && (
                      <div className="flex items-center gap-1 pt-1 border-t border-stone-200/70">
                        <button
                          type="button"
                          onClick={() => handleCopy(m.content, idx)}
                          title="Copy response"
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-stone-500 hover:bg-stone-200/70 hover:text-stone-800 cursor-pointer"
                        >
                          {copiedIdx === idx ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => speakText(m.content, true)}
                          title="Play voice"
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-stone-500 hover:bg-stone-200/70 hover:text-indigo-600 cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          Listen
                        </button>
                        {isLastAssistant && !isSending && idx > 0 && (
                          <button
                            type="button"
                            onClick={handleRegenerate}
                            title={m.isFallback ? "Retry request" : "Regenerate response"}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                              m.isFallback
                                ? "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                                : "font-medium text-stone-500 hover:bg-stone-200/70 hover:text-indigo-600"
                            }`}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {m.isFallback ? "Retry" : "Regenerate"}
                          </button>
                        )}
                      </div>
                    )}
                    {isLastAssistant &&
                      !isSending &&
                      Array.isArray(m.quickReplies) &&
                      m.quickReplies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1.5">
                          {m.quickReplies.map((replyChip) => (
                            <button
                              key={replyChip}
                              type="button"
                              onClick={() => sendMessage(replyChip)}
                              className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer"
                            >
                              {replyChip}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {voiceError && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {voiceError}
          </p>
        )}

        {/* Quick Chips & PDF Upload */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (
                file.type !== "application/pdf" &&
                !file.name.toLowerCase().endsWith(".pdf")
              ) {
                setVoiceError("Please attach a valid PDF document.");
                return;
              }
              setVoiceError("");
              try {
                const data = await readFileAsDataUrl(file);
                setAttachedPdf({ name: file.name, mimeType: "application/pdf", data });
              } catch {
                setVoiceError("Could not read the selected PDF file.");
              }
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => pdfInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-stone-700 hover:border-blue-400 cursor-pointer"
          >
            <FileUp className="h-3.5 w-3.5 text-blue-600" />
            {attachedPdf ? attachedPdf.name : "Attach PDF"}
          </button>
          {attachedPdf && (
            <button
              type="button"
              onClick={() => setAttachedPdf(null)}
              className="text-xs text-stone-400 hover:text-red-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {[
            "Give me short notes on my weak topic",
            "Give me a 5-question practice bank",
            "Build my study schedule for today",
          ].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => sendMessage(chip)}
              className="rounded-full border border-blue-200 bg-blue-50/60 px-3 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Input */}
        <form onSubmit={handleSend} className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={handleVoiceInput}
            title="Dictate one message"
            className={`inline-flex items-center justify-center rounded-xl border p-2.5 cursor-pointer ${
              isListening && !isLiveVoiceChat
                ? "border-red-300 bg-red-50 text-red-600"
                : "border-stone-200 bg-[#FAF9F6] text-stone-600 hover:border-indigo-300"
            }`}
          >
            <Mic className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleLiveVoiceChat}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              isLiveVoiceChat
                ? "border-rose-300 bg-rose-600 text-white hover:bg-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            {isLiveVoiceChat ? (
              <>
                <PhoneOff className="h-3.5 w-3.5" />
                <span>End Voice Chat</span>
              </>
            ) : (
              <>
                <PhoneCall className="h-3.5 w-3.5" />
                <span>🎙️ Start Live Voice Chat</span>
              </>
            )}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Talk to your buddy in ${language}...`}
            className="min-w-[180px] flex-1 rounded-xl border border-stone-200 bg-[#FAF9F6] px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-slate-800/80 dark:text-stone-100 dark:focus:bg-slate-800"
          />
          {isSending ? (
            <button
              type="button"
              onClick={stopGenerating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          )}
        </form>
      </section>

      {/* Visual Voice Pop-Up / Hands-Free Voice Call Modal */}
      {showVoicePopup && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-stone-950 text-white rounded-3xl max-w-sm w-full p-6 border border-stone-800 shadow-2xl flex flex-col items-center text-center space-y-5">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                {isLiveVoiceChat ? "Live Voice Call" : "PadhAI Voice Buddy"} • {language}
              </span>
              <button
                type="button"
                onClick={endLiveVoiceChat}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Calming Animated Breathing Wave Ring */}
            <div className="relative flex h-32 w-32 items-center justify-center">
              {(isListening || isSpeaking || isSending) && (
                <>
                  <motion.span
                    animate={{ scale: [1, 1.42, 1], opacity: [0.45, 0.08, 0.45] }}
                    transition={{ repeat: Infinity, duration: 2.8, ease: "easeInOut" }}
                    className={`absolute inset-0 rounded-full border-2 ${
                      isListening
                        ? "border-blue-400/70"
                        : isSending
                          ? "border-amber-400/70"
                          : "border-emerald-400/70"
                    }`}
                  />
                  <motion.span
                    animate={{ scale: [1, 1.24, 1], opacity: [0.6, 0.2, 0.6] }}
                    transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut", delay: 0.35 }}
                    className={`absolute inset-2 rounded-full border ${
                      isListening
                        ? "border-blue-300/60"
                        : isSending
                          ? "border-amber-300/60"
                          : "border-emerald-300/60"
                    }`}
                  />
                </>
              )}
              <motion.div
                animate={{
                  scale: isListening || isSpeaking ? [1, 1.09, 1] : 1,
                }}
                transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
                className={`relative z-10 h-22 w-22 rounded-full flex items-center justify-center shadow-lg ${
                  isListening
                    ? "bg-blue-600/35 border-2 border-blue-400"
                    : isSending
                      ? "bg-amber-500/25 border-2 border-amber-400"
                      : "bg-emerald-500/25 border-2 border-emerald-400"
                }`}
              >
                {isLiveVoiceChat ? (
                  <PhoneCall className="h-8 w-8 text-white" />
                ) : (
                  <Mic className="h-8 w-8 text-white" />
                )}
              </motion.div>
            </div>

            <div className="space-y-1.5 min-h-[56px]">
              <p className="text-sm font-semibold">
                {isListening
                  ? "Listening... speak naturally"
                  : isSending
                    ? "Buddy is thinking..."
                    : isSpeaking
                      ? "Buddy is speaking..."
                      : isLiveVoiceChat
                        ? "Preparing mic for your reply..."
                        : "Paused — tap mic to speak"}
              </p>
              <p className="text-xs text-stone-300 italic">
                {liveTranscript ||
                  (isLiveVoiceChat
                    ? "Hands-free call active — I will automatically listen again after speaking."
                    : "Auto-sends when you finish speaking—no Enter needed.")}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {isLiveVoiceChat ? (
                <button
                  type="button"
                  onClick={endLiveVoiceChat}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  End Voice Chat
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleVoiceInput}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5" />
                  {isListening ? "Stop & Send" : "Speak Again"}
                </button>
              )}
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-800 cursor-pointer"
                >
                  <Square className="h-3 w-3 fill-current" />
                  {isLiveVoiceChat ? "Skip Voice" : "Stop Voice"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
