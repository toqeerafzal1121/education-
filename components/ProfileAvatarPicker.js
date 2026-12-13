"use client";

import { useRef, useState } from "react";
import { ImagePlus, Smile, Trash2 } from "lucide-react";

const QUICK_EMOJIS = ["🎓", "🚀", "🧠", "📚", "🔥", "⚡", "🦉", "💡", "🎯", "✨"];

const SIZE_CLASSES = {
  xs: "h-7 w-7 text-sm",
  sm: "h-9 w-9 text-base",
  md: "h-12 w-12 text-2xl",
  lg: "h-16 w-16 text-3xl",
  xl: "h-20 w-20 text-4xl",
};

function resizeAvatarToDataUrl(file, maxDim = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - size) / 2));
        const sy = Math.max(0, Math.floor((img.height - size) / 2));
        const canvas = document.createElement("canvas");
        canvas.width = maxDim;
        canvas.height = maxDim;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, sx, sy, size, size, 0, 0, maxDim, maxDim);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function StudentAvatar({ profile, size = "md", className = "" }) {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const hasImage =
    profile?.avatarType === "image" && Boolean(profile?.avatarImage);
  const emoji = (profile?.avatarEmoji || "🎓").trim() || "🎓";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-black/10 bg-gradient-to-br from-[#DCE6DC] via-[#EBF2E9] to-[#FDF0D5] shadow-xs dark:border-white/15 dark:from-emerald-950 dark:via-slate-800 dark:to-amber-950/60 select-none ${sizeCls} ${className}`}
    >
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profile.avatarImage}
          alt={profile?.name || "Student avatar"}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true" className="leading-none">
          {emoji}
        </span>
      )}
    </span>
  );
}

export default function ProfileAvatarPicker({
  profile,
  onUpdate,
  onSaved,
  compact = false,
}) {
  const inputRef = useRef(null);
  const [uploadError, setUploadError] = useState("");
  const [customEmojiInput, setCustomEmojiInput] = useState(
    profile?.avatarEmoji || "🎓"
  );

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose a valid image file (PNG, JPG, WebP).");
      return;
    }
    setUploadError("");
    try {
      const dataUrl = await resizeAvatarToDataUrl(file, 256);
      onUpdate?.({
        avatarType: "image",
        avatarImage: dataUrl,
      });
      onSaved?.();
    } catch {
      setUploadError("Could not process that image. Please try another.");
    }
  };

  const applyEmoji = (val) => {
    const cleaned = String(val || "").trim();
    setCustomEmojiInput(val);
    if (!cleaned) return;
    // Extract first grapheme / emoji cluster cleanly when possible
    let chosen = cleaned;
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      const segments = Array.from(
        new Intl.Segmenter("en", { granularity: "grapheme" }).segment(cleaned)
      );
      if (segments.length > 0) {
        chosen = segments[segments.length - 1].segment;
      }
    }
    setUploadError("");
    onUpdate?.({
      avatarType: "emoji",
      avatarEmoji: chosen,
    });
    onSaved?.();
  };

  return (
    <div
      className={`rounded-2xl border border-stone-200 bg-[#FAF9F6]/85 p-4 dark:border-white/10 dark:bg-slate-800/65 ${
        compact ? "space-y-3" : "space-y-4"
      }`}
    >
      <div className="flex flex-wrap items-center gap-4">
        <StudentAvatar profile={profile} size={compact ? "lg" : "xl"} />

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
              Profile Avatar (Photo or Any Emoji)
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Upload a profile picture or enter any emoji to personalize your badge.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D5A4C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer active:scale-95 transition"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Upload Photo</span>
            </button>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-1 dark:border-white/10 dark:bg-slate-900">
              <Smile className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              <input
                type="text"
                value={customEmojiInput}
                onChange={(e) => applyEmoji(e.target.value)}
                placeholder="Type emoji..."
                aria-label="Enter any emoji"
                className="w-24 bg-transparent text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-stone-100"
              />
            </div>

            {profile?.avatarType === "image" && profile?.avatarImage && (
              <button
                type="button"
                onClick={() => {
                  onUpdate?.({ avatarType: "emoji" });
                  onSaved?.();
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:border-red-300 hover:text-red-600 dark:border-white/10 dark:bg-slate-900 dark:text-stone-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Use Emoji</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quick Emoji Picker */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 mr-1">
          Quick pick:
        </span>
        {QUICK_EMOJIS.map((em) => {
          const isSelected =
            profile?.avatarType !== "image" &&
            (profile?.avatarEmoji || "🎓") === em;
          return (
            <button
              key={em}
              type="button"
              onClick={() => applyEmoji(em)}
              className={`flex h-8 w-8 items-center justify-center rounded-xl border text-base transition cursor-pointer active:scale-90 ${
                isSelected
                  ? "border-[#2D5A4C] bg-[#DCE6DC] shadow-2xs dark:border-emerald-400 dark:bg-emerald-900/60"
                  : "border-stone-200 bg-white hover:border-[#2D5A4C]/50 dark:border-white/10 dark:bg-slate-900"
              }`}
              aria-label={`Use emoji ${em}`}
            >
              {em}
            </button>
          );
        })}
      </div>

      {uploadError && (
        <p className="text-xs font-medium text-rose-600">{uploadError}</p>
      )}
    </div>
  );
}
