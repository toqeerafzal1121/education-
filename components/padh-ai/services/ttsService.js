'use client';

import { GoogleGenAI } from '@google/genai';

export const KANNADA_BASE_RATE = 0.96;
export const DEFAULT_BASE_RATE = 1.0;
export const VOICE_PITCH = 1.02;

const GEMINI_TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'];
const ttsAudioCache = new Map();

export function getSarvamApiKey() {
  const key = (process.env.NEXT_PUBLIC_SARVAM_API_KEY || '').trim();
  if (!key || key === 'your_sarvam_api_key_here') return '';
  return key;
}

export function getGeminiApiKey() {
  const key = (process.env.NEXT_PUBLIC_GEMINI_API_KEY || '').trim();
  if (!key || key === 'your_gemini_api_key_here') return '';
  return key;
}

export function isKannadaVoice(voice) {
  if (!voice) return false;
  const lang = String(voice.lang || '').toLowerCase();
  const name = String(voice.name || '').toLowerCase();
  return (
    lang.includes('kn') ||
    name.includes('kannada') ||
    String(voice.name || '').includes('ಕನ್ನಡ')
  );
}

function getAvailableVoices(provided) {
  if (Array.isArray(provided) && provided.length > 0) return provided;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return window.speechSynthesis.getVoices() || [];
  }
  return [];
}

/**
 * Waits for browser SpeechSynthesis voices to populate (Chrome/Edge return []
 * initially until the `voiceschanged` event fires). Resolves immediately if
 * voices are already loaded, or on `voiceschanged` / after `timeoutMs`.
 */
export function waitForVoices(timeoutMs = 500) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }

  const synth = window.speechSynthesis;
  const initial = synth.getVoices() || [];
  if (initial.length > 0) {
    return Promise.resolve(initial);
  }

  return new Promise((resolve) => {
    let settled = false;
    let timerId = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      synth.removeEventListener('voiceschanged', onVoicesChanged);
      resolve(synth.getVoices() || []);
    };

    const onVoicesChanged = () => {
      const loaded = synth.getVoices() || [];
      if (loaded.length > 0) {
        finish();
      }
    };

    synth.addEventListener('voiceschanged', onVoicesChanged);
    timerId = window.setTimeout(finish, timeoutMs);
  });
}

function findVoiceByNames(voices, names) {
  for (const target of names) {
    const match = voices.find((v) =>
      String(v.name || '').toLowerCase().includes(target.toLowerCase())
    );
    if (match) return match;
  }
  return null;
}

function formatVoiceLabel(voice, fallbackLabel) {
  if (!voice?.name) return fallbackLabel;
  return voice.name
    .replace(/^Microsoft\s+|^Google\s+/i, '')
    .replace(/\s*Online\s*\(Natural\)/i, ' Natural')
    .split(' ')
    .slice(0, 3)
    .join(' ');
}

/**
 * Selects the best voice for the selected mixed language.
 * For 'Kanglish': NEVER falls back to en-IN, en-US, en-GB, or hi-IN.
 * Priority:
 *   1) Sarvam AI neural TTS (kn-IN, speaker 'anushka') if NEXT_PUBLIC_SARVAM_API_KEY is set
 *   2) Browser Kannada voices ('Microsoft Sapna Online (Natural)', 'Microsoft Gagan Online (Natural)', 'Google ಕನ್ನಡ', or any voice matching `kn`)
 *   3) Gemini TTS (`gemini-3.8-flash-tts`) if NEXT_PUBLIC_GEMINI_API_KEY is set and no local `kn` voice exists
 *   4) Strict `kn-IN` browser utterance (voice unset) if no key/local voice is available
 */
export function getBestVoice(language, availableVoices) {
  const sarvamKey = getSarvamApiKey();
  const isKanglish = language === 'Kanglish';

  if (sarvamKey) {
    return {
      provider: 'sarvam',
      voice: null,
      lang: isKanglish ? 'kn-IN' : language === 'Simple English' ? 'en-IN' : 'hi-IN',
      speaker: isKanglish ? 'anushka' : undefined,
      hasNativeKannada: isKanglish,
      label: isKanglish
        ? 'Sarvam kn-IN (Anushka)'
        : 'Sarvam bulbul:v4-flash',
    };
  }

  const voices = getAvailableVoices(availableVoices);

  if (isKanglish) {
    const preferredKn = findVoiceByNames(voices, [
      'Microsoft Sapna Online (Natural)',
      'Microsoft Sapna',
      'Microsoft Gagan Online (Natural)',
      'Microsoft Gagan',
      'Google ಕನ್ನಡ',
      'Google Kannada',
    ]);

    const anyKn = preferredKn || voices.find((v) => isKannadaVoice(v)) || null;

    if (anyKn) {
      return {
        provider: 'browser',
        voice: anyKn,
        lang: 'kn-IN',
        hasNativeKannada: true,
        label: formatVoiceLabel(anyKn, 'kn-IN'),
      };
    }

    if (getGeminiApiKey()) {
      return {
        provider: 'gemini-tts',
        voice: null,
        lang: 'kn-IN',
        hasNativeKannada: true,
        label: 'Gemini TTS (kn-IN)',
      };
    }

    // Strict kn-IN lock: never assign en-US, en-GB, en-IN, or hi-IN
    return {
      provider: 'browser',
      voice: null,
      lang: 'kn-IN',
      hasNativeKannada: true,
      label: 'kn-IN Speech',
    };
  }

  // Non-Kanglish routing (Hinglish, Tanglish, Simple English)
  const preferredOther = findVoiceByNames(voices, [
    'Microsoft Neerja Online (Natural)',
    'Microsoft Neerja',
    'Microsoft Prabhat Online (Natural)',
    'Microsoft Prabhat',
    'Google हिन्दी',
    'Google Hindi',
    'Google UK English Female',
    'Google UK English Male',
  ]);

  if (preferredOther) {
    return {
      provider: 'browser',
      voice: preferredOther,
      lang:
        preferredOther.lang ||
        (language === 'Simple English' ? 'en-IN' : 'hi-IN'),
      hasNativeKannada: false,
      label: formatVoiceLabel(preferredOther, 'Neural'),
    };
  }

  const localeOrder =
    language === 'Simple English' ? ['en-in', 'hi-in'] : ['hi-in', 'en-in'];

  for (const loc of localeOrder) {
    const neural = voices.find((v) => {
      const name = String(v.name || '').toLowerCase();
      const lang = String(v.lang || '').toLowerCase();
      return (
        lang.includes(loc) &&
        (name.includes('natural') ||
          name.includes('online') ||
          name.includes('google'))
      );
    });
    if (neural) {
      return {
        provider: 'browser',
        voice: neural,
        lang: neural.lang,
        hasNativeKannada: false,
        label: formatVoiceLabel(neural, loc),
      };
    }
  }

  for (const loc of localeOrder) {
    const fallback = voices.find((v) =>
      String(v.lang || '').toLowerCase().includes(loc)
    );
    if (fallback) {
      return {
        provider: 'browser',
        voice: fallback,
        lang: fallback.lang,
        hasNativeKannada: false,
        label: formatVoiceLabel(fallback, loc),
      };
    }
  }

  return {
    provider: 'browser',
    voice: null,
    lang: language === 'Simple English' ? 'en-IN' : 'hi-IN',
    hasNativeKannada: false,
    label: language === 'Simple English' ? 'en-IN Voice' : 'hi-IN Voice',
  };
}

/**
 * Awaits browser voice loading first so Chrome/Edge OS Kannada voices are
 * accurately detected before deciding between browser kn-IN and Gemini TTS.
 */
export async function resolveBestVoice(language) {
  const voices = await waitForVoices(500);
  return getBestVoice(language, voices);
}

/**
 * Resolves exact text, locale, and speaking rate for a beat.
 * For Kanglish: ALWAYS speaks `spokenText` (native Kannada script + English technical terms)
 * and ALWAYS locks `lang` to `'kn-IN'` at rate `0.96`—never falls back to English.
 */
export function resolveBeatTtsPayload(beat, language, voiceSelection) {
  const displayCaption = (beat?.displayCaption || beat?.spokenLine || '').trim();
  const nativeSpoken = (beat?.spokenText || beat?.spokenLine || displayCaption).trim();

  if (language === 'Kanglish') {
    return {
      textToSpeak: nativeSpoken || displayCaption,
      displayText: displayCaption || nativeSpoken,
      lang: 'kn-IN',
      baseRate: KANNADA_BASE_RATE,
    };
  }

  return {
    textToSpeak: nativeSpoken || displayCaption,
    displayText: displayCaption,
    lang: voiceSelection?.lang || (language === 'Simple English' ? 'en-IN' : 'hi-IN'),
    baseRate: DEFAULT_BASE_RATE,
  };
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToUint8(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function wrapPcmBase64AsWavDataUrl(base64Pcm, mimeType = '') {
  const rateMatch = String(mimeType).match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
  const pcmBytes = base64ToUint8(base64Pcm);
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  const wavBytes = new Uint8Array(44 + pcmBytes.byteLength);
  const view = new DataView(wavBytes.buffer);

  const writeAscii = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      wavBytes[offset + i] = str.charCodeAt(i);
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.byteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, pcmBytes.byteLength, true);
  wavBytes.set(pcmBytes, 44);

  return `data:audio/wav;base64,${uint8ToBase64(wavBytes)}`;
}

function inlineAudioToPlayableUrl(data, mimeType = '') {
  const lower = String(mimeType).toLowerCase();
  if (
    lower.includes('wav') ||
    lower.includes('mp3') ||
    lower.includes('mpeg') ||
    lower.includes('ogg') ||
    lower.includes('webm')
  ) {
    return `data:${mimeType};base64,${data}`;
  }
  return wrapPcmBase64AsWavDataUrl(data, mimeType);
}

export function sanitizeSpeechText(text) {
  return String(text || '')
    .replace(/\[CHIPS:[\s\S]*$/i, '')
    .replace(/```[\s\S]*?```/g, ' code example ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/[#*_~>`]/g, ' ')
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitIntoNaturalSpeechChunks(text) {
  const clean = sanitizeSpeechText(text);
  if (!clean) return [];
  const rawChunks = clean
    .split(/(?<=[.!?—,])\s+|(?<=—)/)
    .map((c) => c.trim())
    .filter(Boolean);

  // Merge tiny trailing fragments (< 3 chars) so speech flows smoothly
  const merged = [];
  for (const chunk of rawChunks) {
    if (merged.length > 0 && chunk.length < 4) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${chunk}`;
    } else {
      merged.push(chunk);
    }
  }
  return merged;
}

export function selectNaturalBrowserVoice(language = 'English', availableVoices) {
  const voices = getAvailableVoices(availableVoices);
  const lowerLang = String(language || '').toLowerCase();
  const isKannada = lowerLang.includes('kannada') || lowerLang.includes('kanglish');
  const isTamil = lowerLang.includes('tamil') || lowerLang.includes('tanglish');
  const isHindiMix = lowerLang.includes('hinglish') || lowerLang.includes('hindi');

  if (isKannada) {
    const knMatch =
      findVoiceByNames(voices, [
        'Microsoft Sapna Online (Natural)',
        'Microsoft Sapna',
        'Microsoft Gagan Online (Natural)',
        'Microsoft Gagan',
        'Google ಕನ್ನಡ',
        'Google Kannada',
      ]) || voices.find((v) => isKannadaVoice(v)) || null;
    return {
      voice: knMatch,
      lang: knMatch?.lang || 'kn-IN',
      rate: 0.96,
      pitch: 1.05,
    };
  }

  const preferredNames = isHindiMix
    ? [
        'Microsoft Neerja Online (Natural)',
        'Microsoft Prabhat Online (Natural)',
        'Google हिन्दी',
        'Microsoft Neerja',
        'Microsoft Prabhat',
        'Google Hindi',
      ]
    : [
        'Microsoft Neerja Online (Natural)',
        'Microsoft Prabhat Online (Natural)',
        'Google हिन्दी',
        'Microsoft Neerja',
        'Microsoft Prabhat',
        'Google UK English Female',
      ];

  const preferred = findVoiceByNames(voices, preferredNames);
  if (preferred) {
    return {
      voice: preferred,
      lang: preferred.lang || (isHindiMix ? 'hi-IN' : 'en-IN'),
      rate: 0.96,
      pitch: 1.05,
    };
  }

  const targetLocales = isTamil
    ? ['ta-in', 'en-in']
    : isHindiMix
      ? ['hi-in', 'en-in']
      : ['en-in', 'hi-in', 'en-gb'];

  for (const loc of targetLocales) {
    const natural = voices.find((v) => {
      const n = String(v.name || '').toLowerCase();
      const l = String(v.lang || '').toLowerCase();
      return l.includes(loc) && (n.includes('natural') || n.includes('online') || n.includes('google'));
    });
    if (natural) {
      return { voice: natural, lang: natural.lang, rate: 0.96, pitch: 1.05 };
    }
  }

  for (const loc of targetLocales) {
    const basic = voices.find((v) => String(v.lang || '').toLowerCase().includes(loc));
    if (basic) {
      return { voice: basic, lang: basic.lang, rate: 0.96, pitch: 1.05 };
    }
  }

  return {
    voice: null,
    lang: isTamil ? 'ta-IN' : isHindiMix ? 'hi-IN' : 'en-IN',
    rate: 0.96,
    pitch: 1.05,
  };
}

/**
 * Fetches Sarvam AI bulbul:v4-flash TTS WAV audio (supporting conversational Indian speakers).
 */
export async function fetchSarvamTtsAudio({
  text,
  language = 'English',
  speed = 1,
  sarvamKey,
}) {
  const cleanText = sanitizeSpeechText(text);
  if (!cleanText) {
    throw new Error('EMPTY_SPEECH_TEXT');
  }

  const lowerLang = String(language || '').toLowerCase();
  const isKanglish = lowerLang.includes('kanglish') || lowerLang.includes('kannada');
  const isTamil = lowerLang.includes('tanglish') || lowerLang.includes('tamil');
  const isEnglish = lowerLang === 'english' || lowerLang === 'simple english';

  const targetLang = isKanglish
    ? 'kn-IN'
    : isTamil
      ? 'ta-IN'
      : isEnglish
        ? 'en-IN'
        : 'hi-IN';

  const body = {
    text: cleanText,
    target_language_code: targetLang,
    model: 'bulbul:v4-flash',
    pace: speed * (isKanglish ? KANNADA_BASE_RATE : DEFAULT_BASE_RATE),
    speaker: 'anushka',
  };

  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': sarvamKey,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`Sarvam TTS error: ${res.status}`);
  }

  const data = await res.json();
  const base64Audio = data?.audios?.[0];
  if (!base64Audio) {
    throw new Error('No audio returned by Sarvam TTS');
  }

  return `data:audio/wav;base64,${base64Audio}`;
}

/**
 * Synthesizes warm, expressive, conversational human audio using Gemini TTS
 * (`gemini-3.8-flash-tts`, falling back to `gemini-2.5-flash-preview-tts` if unavailable).
 */
export async function fetchGeminiTtsAudio({
  text,
  language = 'Kanglish',
  style = 'mentor',
  geminiKey,
}) {
  const key = geminiKey || getGeminiApiKey();
  if (!key) {
    throw new Error('NO_GEMINI_API_KEY');
  }

  const cleanText = sanitizeSpeechText(text);
  if (!cleanText) {
    throw new Error('EMPTY_SPEECH_TEXT');
  }

  const cacheKey = `gemini|${style}|${language}|${cleanText}`;
  if (ttsAudioCache.has(cacheKey)) {
    return ttsAudioCache.get(cacheKey);
  }

  const ai = new GoogleGenAI({ apiKey: key });
  const isBuddyStyle = style === 'buddy' || style === 'roast';
  const ttsPrompt = isBuddyStyle
    ? `Speak the following message aloud in a genuinely warm, reassuring, slightly playful, and conversational ${language} voice — like a caring college senior calming a stressed friend down. Pause gently at commas and dashes, keep an empathetic human rhythm, and never rush:\n\n${cleanText}`
    : language === 'Kanglish'
      ? `Speak the following text aloud in a warm, articulate Bengaluru Kannada and English (Kanglish) accent at a clear, natural teaching pace. Pronounce the Kannada script smoothly in everyday conversational Bengaluru Kannada and pronounce the English technical words clearly:\n\n${cleanText}`
      : `Speak the following explanation aloud clearly in a warm, friendly Indian professor voice:\n\n${cleanText}`;

  let lastError = null;
  for (const model of GEMINI_TTS_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: ttsPrompt,
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: 'Kore',
              },
            },
          },
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => p?.inlineData?.data);
      if (audioPart?.inlineData?.data) {
        const audioUrl = inlineAudioToPlayableUrl(
          audioPart.inlineData.data,
          audioPart.inlineData.mimeType || 'audio/L16;codec=pcm;rate=24000'
        );
        ttsAudioCache.set(cacheKey, audioUrl);
        return audioUrl;
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Gemini TTS returned no audio');
}
