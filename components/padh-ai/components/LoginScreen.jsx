'use client';

import { useState } from 'react';
import { ArrowRight, Feather, Play } from 'lucide-react';
import EducationalBackground from './EducationalBackground';

/**
 * Peaceful academic sign-in / profile card sharing the EducationalBackground.
 */
export default function LoginScreen({ initialName = 'Student', onContinue }) {
  const [name, setName] = useState(initialName);

  const handleSubmit = (e) => {
    e.preventDefault();
    onContinue?.(name.trim() || 'Student');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10 text-[#1F2933]">
      <EducationalBackground />

      <div className="w-full max-w-md rounded-2xl border border-[#E2E6DF] bg-white/90 p-7 shadow-sm backdrop-blur-md transition-all duration-300">
        <div className="mb-6 flex items-center gap-3">
          <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-[#2D5A4C] text-white shadow-xs">
            <Feather className="h-5 w-5" />
            <Play className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-white p-0.5 text-[#C88A2B] fill-[#C88A2B]" />
          </div>
          <div>
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#1F2933]">
              AnalogyMotion
            </h1>
            <p className="text-xs text-slate-500">
              Your Peaceful Visual Study Studio
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="learner-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Learner Name
            </label>
            <input
              id="learner-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name..."
              className="w-full rounded-xl border border-[#E2E6DF] bg-[#F4F6F3] px-3.5 py-2.5 text-sm text-[#1F2933] placeholder:text-slate-400 focus:border-[#2D5A4C] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2D5A4C] px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition-all duration-300 hover:bg-[#23473C]"
          >
            <span>Enter Study Studio</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
