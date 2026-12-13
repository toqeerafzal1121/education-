"use client";

import { useState, useSyncExternalStore } from "react";
import {
  User,
  Download,
  Trash2,
  Eye,
  Shield,
  CheckCircle2,
} from "lucide-react";
import LanguageSearchSelect from "./LanguageSearchSelect";
import ProfileAvatarPicker from "./ProfileAvatarPicker";
import { EXAM_CATALOG, EXAM_STATES } from "@/lib/examData";

const PROFILE_STORAGE_KEY = "padhai_student_profile_v1";

export const DEFAULT_PROFILE = {
  name: "Student",
  avatarType: "emoji",
  avatarEmoji: "🎓",
  avatarImage: "",
  age: "",
  gender: "Prefer not to say",
  examId: "gpat",
  state: "All India",
  targetDate: "2027-05-15",
  dailyHours: 3,
  level: "Normal",
  language: "English",
  answerLanguage: "English",
  learningStyle: "Visual",
  personalizeAI: true,
  shareWithMentor: false,
  shareEmotional: false,
};

function subscribeProfile(cb) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener("padhai-profile", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("padhai-profile", cb);
  };
}

function readProfileRaw() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(PROFILE_STORAGE_KEY) || "";
}

export function useStudentProfile() {
  const raw = useSyncExternalStore(subscribeProfile, readProfileRaw, () => "");
  let profile = DEFAULT_PROFILE;
  if (raw) {
    try {
      profile = { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
    } catch {
      profile = DEFAULT_PROFILE;
    }
  }

  const updateProfile = (patch) => {
    const next = { ...profile, ...patch };
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("padhai-profile"));
    } catch {
      // Ignore quota errors
    }
  };

  const resetProfile = () => {
    try {
      localStorage.removeItem(PROFILE_STORAGE_KEY);
      window.dispatchEvent(new Event("padhai-profile"));
    } catch {
      // Ignore
    }
  };

  return { profile, updateProfile, resetProfile };
}

export default function StudentProfileView({ profile, onUpdate, onReset }) {
  const [showAiMemory, setShowAiMemory] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedExam =
    EXAM_CATALOG.find((e) => e.id === profile.examId) || EXAM_CATALOG[0];

  const handleDownloadData = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "padhai_student_data.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const triggerSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white/88 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 dark:border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                My Learning Profile
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                All fields optional. Shared as compact StudentContext across
                Evaluate, Studio, and Buddy.
              </p>
            </div>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Autosaved
            </span>
          )}
        </div>

        <ProfileAvatarPicker
          profile={profile}
          onUpdate={onUpdate}
          onSaved={triggerSaved}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Student Name
            </label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => {
                onUpdate({ name: e.target.value });
                triggerSaved();
              }}
              placeholder="Enter your name"
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                Age
              </label>
              <input
                type="number"
                min={10}
                max={80}
                value={profile.age}
                onChange={(e) => {
                  onUpdate({ age: e.target.value });
                  triggerSaved();
                }}
                placeholder="e.g. 20"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                Gender
              </label>
              <select
                value={profile.gender}
                onChange={(e) => {
                  onUpdate({ gender: e.target.value });
                  triggerSaved();
                }}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2.5 text-sm"
              >
                <option value="Prefer not to say">Prefer not to say</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Non-binary">Non-binary</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Target Exam
            </label>
            <select
              value={profile.examId}
              onChange={(e) => {
                onUpdate({ examId: e.target.value });
                triggerSaved();
              }}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            >
              {EXAM_CATALOG.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.short_name} — {ex.category}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              State
            </label>
            <select
              value={profile.state}
              onChange={(e) => {
                onUpdate({ state: e.target.value });
                triggerSaved();
              }}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            >
              {EXAM_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Preferred Language
            </label>
            <LanguageSearchSelect
              value={profile.language}
              onChange={(val) => {
                onUpdate({ language: val });
                triggerSaved();
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Explanation Level
            </label>
            <select
              value={profile.level}
              onChange={(e) => {
                onUpdate({ level: e.target.value });
                triggerSaved();
              }}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            >
              {["Simple", "Normal", "Exam-focused"].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Daily Study Hours
            </label>
            <input
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={profile.dailyHours}
              onChange={(e) => {
                onUpdate({ dailyHours: Number(e.target.value || 2) });
                triggerSaved();
              }}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Target Exam Date
            </label>
            <input
              type="date"
              value={profile.targetDate}
              onChange={(e) => {
                onUpdate({ targetDate: e.target.value });
                triggerSaved();
              }}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {/* Privacy Controls */}
        <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-600">
            <Shield className="h-4 w-4 text-blue-600" />
            <span>Privacy &amp; Data Controls</span>
          </div>

          <label className="flex items-center justify-between text-sm text-stone-700 cursor-pointer">
            <span>Use my data to personalize AI</span>
            <input
              type="checkbox"
              checked={profile.personalizeAI}
              onChange={(e) => onUpdate({ personalizeAI: e.target.checked })}
              className="accent-blue-600"
            />
          </label>
          <label className="flex items-center justify-between text-sm text-stone-700 cursor-pointer">
            <span>Share weak topics with mentor</span>
            <input
              type="checkbox"
              checked={profile.shareWithMentor}
              onChange={(e) => onUpdate({ shareWithMentor: e.target.checked })}
              className="accent-blue-600"
            />
          </label>
          <label className="flex items-center justify-between text-sm text-stone-700 cursor-pointer">
            <span>Share emotional chat summaries</span>
            <input
              type="checkbox"
              checked={profile.shareEmotional}
              onChange={(e) => onUpdate({ shareEmotional: e.target.checked })}
              className="accent-blue-600"
            />
          </label>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAiMemory((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-blue-300 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-blue-600" />
              What AI knows about me
            </button>
            <button
              type="button"
              onClick={handleDownloadData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-blue-300 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" />
              Download my data
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:border-red-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete my data
            </button>
          </div>

          {showAiMemory && (
            <pre className="rounded-xl bg-stone-900 text-stone-100 p-3 text-xs overflow-x-auto">
              {JSON.stringify(
                {
                  exam: selectedExam.short_name,
                  state: profile.state,
                  level: profile.level,
                  language: profile.language,
                  daily_hours: profile.dailyHours,
                  target_date: profile.targetDate,
                },
                null,
                2
              )}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
