'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { chatWithStudyBuddy } from '../services/geminiService';
import { validateUploadFileSize } from '../config/uploadConfig';

const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const STARTER_DOUBTS = [
  'Solve: 2x² - 5x - 3 = 0 step by step',
  'Physics: u = 0, a = 5 m/s², s = 40 m → find v',
  'Explain why deadlock happens in OS',
];

function fileToImagePayload(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image selected.'));
      return;
    }
    const mimeType = file.type || 'image/png';
    if (!ACCEPTED_IMAGE_TYPES.includes(mimeType)) {
      reject(new Error('Please upload a .png, .jpg, .jpeg, or .webp image.'));
      return;
    }

    const sizeCheck = validateUploadFileSize(file);
    if (!sizeCheck.ok) {
      reject(new Error(sizeCheck.errorMessage));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64Data = dataUrl.split(',')[1] || '';
      if (!base64Data) {
        reject(new Error('Could not read the selected image.'));
        return;
      }
      resolve({
        base64Data,
        mimeType,
        previewUrl: dataUrl,
        fileName: file.name || 'pasted-image.png',
      });
    };
    reader.onerror = () => reject(new Error('Failed to load image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Cute scholarly robot-book avatar icon for Padh AI.
 */
function PadhAiAvatar() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFDDD2] bg-[#DCE6DC]">
      <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        {/* Graduation / Sparkle Antenna */}
        <path
          d="M14 2.5 V5.5"
          stroke="#2D5A4C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="14" cy="2.2" r="1.5" fill="#C88A2B" />
        {/* Bot Head */}
        <rect
          x="5.5"
          y="6.5"
          width="17"
          height="14"
          rx="4.5"
          fill="#FFFFFF"
          stroke="#2D5A4C"
          strokeWidth="1.6"
        />
        {/* Friendly Bot Eyes & Smile */}
        <circle cx="10.5" cy="12.5" r="1.4" fill="#1F2933" />
        <circle cx="17.5" cy="12.5" r="1.4" fill="#1F2933" />
        <path
          d="M11.2 16.2 Q14 18.2 16.8 16.2"
          stroke="#C88A2B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Open Book Base */}
        <path
          d="M6.5 23.2 Q10.5 21.5 14 23.2 Q17.5 21.5 21.5 23.2"
          stroke="#2D5A4C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function StudyBuddyChat({
  language,
  depthLevel = 'standard',
  pdfContext = '',
  isGeneratingVideo = false,
  onGenerateVideoFromDoubt,
  onUploadPdfClick,
}) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      transcribedQuestion: '',
      explanation:
        'Hi! I am Padh AI — your witty study companion. Ask any math, physics, or coding doubt, or upload/paste (Ctrl+V) a problem photo and I will break it down step-by-step!',
      steps: [],
      finalAnswer: '',
      videoTopicPrompt: '',
      question: '',
    },
  ]);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState(null);
  const [isSolving, setIsSolving] = useState(false);
  const [activeVideoMsgId, setActiveVideoMsgId] = useState(null);

  const imageInputRef = useRef(null);
  const listEndRef = useRef(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSolving]);

  const handleImageFile = async (file) => {
    if (!file) return;
    try {
      const payload = await fileToImagePayload(file);
      setAttachedImage(payload);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text: err?.message || 'Unsupported image file.',
        },
      ]);
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageFile(file);
    }
    e.target.value = '';
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          e.preventDefault();
          handleImageFile(blob);
          break;
        }
      }
    }
  };

  const handleSubmitQuestion = async (rawText) => {
    const questionText = (rawText ?? input).trim();
    const imageToSend = rawText ? null : attachedImage;

    if ((!questionText && !imageToSend) || isSolving) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: questionText || 'Solve the question in this photo step-by-step.',
      previewUrl: imageToSend?.previewUrl || '',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setAttachedImage(null);
    setIsSolving(true);

    try {
      const historyForPrompt = messages
        .filter((m) => m.id !== 'welcome' && m.role !== 'error')
        .map((m) => ({
          role: m.role,
          text:
            m.role === 'user'
              ? m.text
              : `${m.explanation} Final Answer: ${m.finalAnswer}`,
        }));

      const solved = await chatWithStudyBuddy({
        message: questionText,
        imagePayload: imageToSend
          ? {
              base64Data: imageToSend.base64Data,
              mimeType: imageToSend.mimeType,
            }
          : null,
        chatHistory: historyForPrompt,
        pdfContext,
        language,
        depthLevel,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          question: solved.transcribedQuestion || userMsg.text,
          transcribedQuestion: solved.transcribedQuestion,
          explanation: solved.explanation,
          steps: solved.steps,
          finalAnswer: solved.finalAnswer,
          videoTopicPrompt: solved.videoTopicPrompt,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text:
            err?.message ||
            'Could not solve that right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setIsSolving(false);
    }
  };

  const handleTriggerVideo = async (msg) => {
    if (!onGenerateVideoFromDoubt || isGeneratingVideo) return;
    setActiveVideoMsgId(msg.id);
    try {
      await onGenerateVideoFromDoubt(
        msg.videoTopicPrompt ||
          `${msg.question}\n${msg.explanation}\nAnswer: ${msg.finalAnswer}`,
        msg.question
      );
    } finally {
      setActiveVideoMsgId(null);
    }
  };

  return (
    <aside className="flex flex-1 min-h-[460px] lg:min-h-[500px] flex-col justify-between overflow-hidden rounded-2xl border border-black/5 bg-white/88 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-900/85">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-black/5 bg-[#F7F6F0]/80 px-3.5 py-2.5 dark:border-white/10 dark:bg-slate-800/75">
        <div className="flex items-center gap-2">
          <PadhAiAvatar />
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-[#1F2933] dark:text-stone-100">
              Padh AI Doubt &amp; Photo Solver
            </h2>
            <p className="truncate text-[10px] text-slate-500">
              Ask any question or upload a photo
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMessages((prev) => prev.slice(0, 1))}
          title="Reset chat"
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-[#DCE6DC] hover:text-[#1F3A2E]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Chat Area */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#F7F6F0]/40 p-3.5">
        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[88%] space-y-2 rounded-2xl rounded-br-sm border border-[#C6D6C6] bg-[#DCE6DC] px-3.5 py-2.5 text-xs font-medium text-[#1F3A2E]">
                  {msg.previewUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={msg.previewUrl}
                      alt="Uploaded question"
                      className="max-h-36 w-full rounded-lg border border-white bg-white object-contain"
                    />
                  )}
                  <p>{msg.text}</p>
                </div>
              </div>
            );
          }

          if (msg.role === 'error') {
            return (
              <div
                key={msg.id}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                {msg.text}
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              className="space-y-2.5 rounded-2xl rounded-bl-sm border border-[#DFDDD2] bg-white p-3.5 text-xs text-[#1F2933] shadow-2xs"
            >
              {msg.transcribedQuestion && (
                <div className="rounded-lg border border-[#DFDDD2] bg-[#FAF8F3] px-2.5 py-1.5 text-[11px] text-slate-700">
                  <span className="font-semibold text-[#C88A2B]">Transcribed: </span>
                  <span className="font-mono">{msg.transcribedQuestion}</span>
                </div>
              )}

              <p className="leading-relaxed text-[#1F2933]">{msg.explanation}</p>

              {Array.isArray(msg.steps) && msg.steps.length > 0 && (
                <div className="space-y-1.5 rounded-xl border border-[#DFDDD2] bg-[#FAF8F3] p-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#2D5A4C]">
                    Step-by-step Logic
                  </p>
                  <ol className="space-y-1.5">
                    {msg.steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-snug">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#DCE6DC] text-[10px] font-bold text-[#1F3A2E]">
                          {idx + 1}
                        </span>
                        <span className="font-mono text-[11px] text-[#1F2933]">
                          {step}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {msg.finalAnswer && (
                <div className="flex items-center gap-2 rounded-xl border border-[#C6D6C6] bg-[#DCE6DC]/60 px-3 py-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D5A4C]" />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1F3A2E]">
                      Final Answer
                    </span>
                    <span className="font-mono text-xs font-bold text-[#1F2933]">
                      {msg.finalAnswer}
                    </span>
                  </div>
                </div>
              )}

              {msg.id !== 'welcome' && (
                <button
                  type="button"
                  disabled={isGeneratingVideo}
                  onClick={() => handleTriggerVideo(msg)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2D5A4C] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#23473C] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isGeneratingVideo && activeVideoMsgId === msg.id ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Creating Video...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3 w-3 text-[#F6D38B]" />
                      <span>🎬 Explain in Video</span>
                    </>
                  )}
                </button>
              )}
            </div>
          );
        })}

        {isSolving && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#DFDDD2] bg-white px-3.5 py-2.5 text-xs text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-[#2D5A4C]" />
            <span>Working through the logic...</span>
          </div>
        )}

        {messages.length === 1 && !isSolving && (
          <div className="space-y-1.5 pt-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Try Asking
            </p>
            {STARTER_DOUBTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSubmitQuestion(chip)}
                className="block w-full rounded-xl border border-[#DFDDD2] bg-white px-3 py-2 text-left text-[11px] font-medium text-[#1F2933] transition hover:border-[#2D5A4C]/50 hover:bg-[#DCE6DC]/40"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        <div ref={listEndRef} />
      </div>

      {/* Bottom Input Bar: Image Upload, Paperclip, Text Input, Sage-Green Send */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmitQuestion();
        }}
        className="shrink-0 border-t border-[#DFDDD2] bg-white p-3"
      >
        {attachedImage && (
          <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#EBD19B] bg-[#FDF0D5]/60 p-2">
            <div className="flex min-w-0 items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={attachedImage.previewUrl}
                alt="Question preview"
                className="h-10 w-12 shrink-0 rounded-lg border border-[#DFDDD2] bg-white object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-[#1F2933]">
                  {attachedImage.fileName}
                </p>
                <p className="text-[10px] text-[#8A5A12]">Photo attached</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              aria-label="Remove attached image"
              className="rounded-lg p-1 text-slate-500 hover:bg-amber-100 hover:text-[#1F2933]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <input
          ref={imageInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          onChange={handleFileInputChange}
          className="hidden"
        />

        <div className="flex items-center gap-1.5 rounded-xl border border-[#DFDDD2] bg-[#FAF8F3] px-2 py-1.5 focus-within:border-[#2D5A4C] focus-within:bg-white">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={isSolving}
            title="Upload problem photo (.png, .jpg, .webp)"
            aria-label="Upload problem photo"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-[#DCE6DC] hover:text-[#1F3A2E] disabled:opacity-40"
          >
            <ImageIcon className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onUploadPdfClick?.()}
            disabled={isSolving}
            title="Upload PDF document"
            aria-label="Attach PDF document"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-[#DCE6DC] hover:text-[#1F3A2E] disabled:opacity-40"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={handlePaste}
            placeholder="Ask any question or upload a photo..."
            className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-xs text-[#1F2933] placeholder:text-slate-400 focus:outline-none sm:text-[13px]"
          />

          <button
            type="submit"
            disabled={(!input.trim() && !attachedImage) || isSolving}
            aria-label="Send question"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2D5A4C] text-white transition hover:bg-[#23473C] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
}
