# PadhAI — Exam Prep Studio

> **"Padho smarter. Score better."**  
> An AI-powered exam preparation, handwritten answer sheet evaluation, code-animated explainer studio, and student buddy platform built for Indian students.

**Team PadhAI:** **TOQEER AFZAL** · **SARAH FATHIMA SHAIK** · **SHREYA KARANVI** · **SHLOK G**

---

## Overview

PadhAI connects the entire exam-preparation loop into one unified Next.js application:

```text
Choose Exam (Exam Hub)
  → Upload & Evaluate Answer Sheet (Evaluate)
    → Inspect Marking Points, Error Pins & Quick Wins (Feedback)
      → Watch Targeted Explainer Video (Studio) & Drill Weak Topics (Learn Hub)
        → Track Mastery & Stay Motivated (Progress & Buddy)
```

---

## Key Modules & Features

### 1. App Shell, Top Bar & Student Profile (`app/page.js`, `components/StudentProfile.js`)
- **Top Bar**: Active exam switcher, searchable language switcher, notification bell popover, and dark mode toggle.
- **Home Dashboard**: Readiness progress ring, Today's Focus card, and quick navigation.
- **My Learning Profile**: Progressive, autosaved profile (`localStorage`) for target exam, state, preferred language, explanation level (`Simple`, `Normal`, `Exam-focused`), daily study hours, and target exam date.
- **Privacy Controls**: Toggles for AI personalization, mentor sharing, and emotional chat sharing, plus **What AI knows about me**, **Download my data** (`.json`), and **Delete my data**.

### 2. Exam Hub (`components/ExamHub.js`, `lib/examData.js`)
- **31+ Curated Indian Exams across 13 Categories**:
  - **Engineering**: JEE Main, JEE Advanced, BITSAT, VITEEE, SRMJEEE, GATE, KCET, MHT-CET, WBJEE, AP EAPCET, TG EAPCET, KEAM, GUJCET, OJEE
  - **Medical**: NEET UG, NEET PG, INI-CET, FMGE
  - **Pharmacy**: GPAT, NIPER JEE, B.Pharm & D.Pharm University / State Exams
  - **Management**: CAT, XAT, CMAT
  - **Law**: CLAT, AILET
  - **Civil Services**: UPSC CSE, State PSCs (KPSC, MPSC, TNPSC, UPPSC, BPSC)
  - **SSC & Banking**: SSC CGL/CHSL/MTS, IBPS/SBI PO & Clerk, RBI Grade B
  - **Railways**: RRB NTPC / Group D / ALP
  - **Defence**: NDA, CDS & AFCAT
  - **Teaching**: UGC NET, CSIR NET, CTET / State TETs
  - **Design & CUET**: CUET UG/PG, NATA, NID DAT
  - **School Boards**: CBSE, ICSE & State Boards (Class 10 & 12)
  - **University**: VTU, Anna University, JNTU Semester Exams
- **Smart Search & Filters**: Category pills, state dropdown, keyword/synonym search (`"pharmacy"`, `"banking"`, `"iit"`, `"vtu"`), official site links, `Last verified` badges, and **Select This Exam**.

### 3. Evaluate & Feedback (`components/EvalWorkspace.js`, `app/api/eval/*`)
- **Upload & In-App Viewer**: Upload Question Paper (PDF/image), optional Marking Scheme, and multi-page Answer Sheets (auto-resized to max `1800px` JPEG on client). Open any uploaded document in an in-app viewer with **Zoom**, **Rotate**, and **Page Navigation**.
- **Color-Coded Question Navigator**: `Q1`, `Q2`, ... badges colour-coded by score ratio (green = full, amber = partial, red = low/zero).
- **Per-Question Marking Scheme Table**: `Marking Point | Avail | Awarded | Status | Reason`, plus editable marks override and `< 60%` low-confidence warnings.
- **Error Pins & Inline Video Rectification**: Structured error cards (`what_went_wrong`, `correct_step`, `marks_lost`) with a **Watch Explanation** button that generates and plays a targeted explainer video in a modal right inside Evaluate.
- **Responsible AI Actions**: **Show Full-Mark Answer**, **Re-evaluate Question**, **Ask AI Tutor**, **Download HTML Report** (printable to PDF), and optional **n8n Webhook** trigger.
- **Insights, Quick Wins & History**: Mistake-type & topic loss charts, Easy/Medium recovery projections, Target Percentage slider, and `localStorage` attempt history.

### 4. Learn Hub & PadhAI Studio (`components/LearnHub.js`, `components/CinemaPlayer.js`, `components/LanguageSearchSelect.js`)
- **PadhAI Studio**: Upload a PDF or paste a topic, pick any language (Indian regional, Hinglish/Tanglish/Kanglish/Tenglish/Manglish/Benglish, global, or custom typed) and level (`Simple`, `Normal`, `Exam-focused`) to generate a 5-scene animated explainer with **Desi Analogy** + **Exam Concept** cards, live subtitles, and Web Speech API (`speechSynthesis`) narration.
- **Learn Hub**: Weak-topic **Desi Cinema**, **Lesson** (`.md` export), **8 Flashcards**, **5 Practice Questions** (3 MCQs + 2 AI-graded short answers), **Study Plan**, and **Mastery Tracker** (`Needs work` → `Improving` → `Mastered`).

### 5. Motivation & Buddy (`components/MotivationBuddy.js`, `app/api/buddy/route.js`)
- Daily motivation quotes, private-by-default Indian-language chat & voice buddy (`SpeechRecognition` + `speechSynthesis`), *"not a therapist"* disclaimer, and a **Tele-MANAS (`14416`)** safety layer for distress/self-harm keywords.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js `16.5.1` (App Router, Turbopack), React `19.3.1` |
| Styling & Motion | Tailwind CSS `4.3.3`, Framer Motion `^15.0.2`, Lucide React `^1.89.0` |
| AI SDK | `@google/genai` `^3.9.0` (`gemini-2.5-flash` with `gemini-3.5-flash-lite` fallback, structured JSON `responseSchema`, `inlineData` PDF/image vision) |
| Browser APIs | Web Speech API (`speechSynthesis`, `SpeechRecognition`), HTML5 `<canvas>`, `FileReader`, `localStorage`, `Blob` |

---

## Project Structure

```text
education/
├── app/
│   ├── layout.js                 # Root layout & PadhAI metadata
│   ├── globals.css               # Tailwind v4 theme & #FAF9F6 tokens
│   ├── page.js                   # App shell (Sidebar, Top Bar, Home, Studio)
│   └── api/
│       ├── eval/route.js         # Multimodal answer sheet grading
│       ├── eval/action/route.js  # Ideal answer, AI tutor, Re-evaluate
│       ├── learn/route.js        # Lesson, Flashcards, Practice, Check, Plan
│       ├── video/route.js        # 5-scene Studio script generation
│       ├── buddy/route.js        # Study buddy + Tele-MANAS safety layer
│       └── n8n/route.js          # Optional n8n webhook forwarder
├── components/
│   ├── ExamHub.js                # 13-category searchable Indian exam hub
│   ├── EvalWorkspace.js          # Evaluation, marking table, viewer & video modal
│   ├── LearnHub.js               # Weak-topic lessons, flashcards, practice, mastery
│   ├── CinemaPlayer.js           # 16:9 dark cinema player + speechSynthesis
│   ├── LanguageSearchSelect.js   # Searchable Indian + global language selector
│   ├── MotivationBuddy.js        # Daily motivation + voice/text buddy
│   └── StudentProfile.js         # Progressive profile & privacy controls
└── lib/
    ├── gemini.js                 # Shared Gemini client, fallback & JSON retry
    ├── examData.js               # Curated catalog of 31+ Indian exams
    ├── demoData.js               # Offline demos & language catalog
    └── fileUtils.js              # 1800px JPEG resizer & HTML report builder
```

---

## Setup & Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment** in `.env.local`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
3. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
4. **Lint & production build**:
   ```bash
   npm run lint
   npm run build
   ```

### Offline / Stage Demo Mode
No API key is required to demo the core flows:
- In **Evaluate & Learn**, click **Try Instant Demo Paper** to load a complete 4-question Operating Systems evaluation with marking tables, error pins, and interactive tabs.
- In **Studio**, click **Try Instant Demo** to play the 5-scene **Operating System Deadlock** animated explainer with Hinglish voiceover.

---

*Made with love by Team PadhAI*
