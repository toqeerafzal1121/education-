'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Code2,
  FileText,
  Flame,
  Layers,
  ListVideo,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Sparkles,
  Star,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import AnimatedVideoPlayer from './AnimatedVideoPlayer';
import NavbarAndProfile from './NavbarAndProfile';
import StudyBuddyChat from './StudyBuddyChat';
import {
  normalizeTopicKey,
  recordStudioLessonStart,
  recordStudioQuizProgress,
  recordStudioStudySeconds,
  recordStudioVideoComplete,
  syncStudioSyllabus,
  toggleStudioTopicImportant,
  useStudioProgress,
} from '@/lib/studioProgress';
import {
  createVideoId,
  DEPTH_LEVELS,
  extractPdfTopics,
  generateCompleteLesson,
  generateTopicQuizAndFlashcards,
  isLessonCached,
  LANGUAGES,
  prefetchLesson,
  SAMPLE_STORYBOARD,
} from '../services/geminiService';
import {
  extractPagesForTopic,
  extractPdfIndex,
} from '../utils/pdfExtractor';
import {
  MAX_UPLOAD_LABEL,
  validateUploadFileSize,
} from '../config/uploadConfig';

const DEFAULT_SAMPLE_SYLLABUS = {
  documentTitle: 'Sample Physics & CS Foundations',
  isSample: true,
  topics: [
    {
      id: 'sample-1',
      topicNumber: 1,
      title: 'Kinematics: v² = u² + 2as',
      pageRange: 'Page 1',
      shortSummary: 'Time-independent velocity relation using Mumbai Local analogy.',
    },
    {
      id: 'sample-2',
      topicNumber: 2,
      title: 'Newton’s Second Law (F = ma)',
      pageRange: 'Page 2',
      shortSummary: 'Force, mass, and acceleration intuition in everyday motion.',
    },
    {
      id: 'sample-3',
      topicNumber: 3,
      title: 'Work-Energy Theorem',
      pageRange: 'Page 3',
      shortSummary: 'How net work transforms directly into kinetic energy.',
    },
    {
      id: 'sample-4',
      topicNumber: 4,
      title: 'Conservation of Momentum',
      pageRange: 'Page 4',
      shortSummary: 'Collisions and recoil explained with cricket examples.',
    },
    {
      id: 'sample-5',
      topicNumber: 5,
      title: 'Projectile Motion & Range',
      pageRange: 'Page 5',
      shortSummary: 'Horizontal & vertical components at launch angle θ.',
    },
    {
      id: 'sample-6',
      topicNumber: 6,
      title: 'Circular Motion & Centripetal Force',
      pageRange: 'Page 6',
      shortSummary: 'Why turning objects accelerate inward: a = v² ÷ r.',
    },
    {
      id: 'sample-7',
      topicNumber: 7,
      title: 'Friction & Jammed Trolley Force',
      pageRange: 'Page 7',
      shortSummary: 'Pushing a heavy DMart trolley or braking on a freshly mopped floor.',
    },
    {
      id: 'sample-8',
      topicNumber: 8,
      title: 'Recursion & Nesting Dolls',
      pageRange: 'Page 8',
      shortSummary: 'Base cases and call stacks like Russian nesting dolls or WhatsApp chains.',
    },
    {
      id: 'sample-9',
      topicNumber: 9,
      title: 'Cache Desk vs. Library Basement',
      pageRange: 'Page 9',
      shortSummary: 'Fast desktop cheat-sheet hits vs. slow basement disk walks.',
    },
    {
      id: 'sample-10',
      topicNumber: 10,
      title: 'Queues & Airport Boarding Gates',
      pageRange: 'Page 10',
      shortSummary: 'Token buckets and scheduling like airport gates and hostel doorways.',
    },
  ],
};

const PROMPT_SUGGESTIONS = [
  'Full Chapter Summary',
  'Solve All Numericals/Problems',
  'Key Formulas & Derivations',
];

function mapAppLanguageToStudioLanguage(lang) {
  if (!lang) return LANGUAGES[0].id;
  const direct = LANGUAGES.find((l) => l.id === lang);
  if (direct) return direct.id;
  if (String(lang).toLowerCase().includes('kannada')) return 'Kanglish';
  if (String(lang).toLowerCase().includes('tamil')) return 'Tanglish';
  if (String(lang).toLowerCase().includes('hindi')) return 'Hinglish';
  if (String(lang).toLowerCase().includes('english')) return 'Simple English';
  return LANGUAGES[0].id;
}

export default function PdfExplainerStudio({
  learnerName = 'Demo Student',
  onOpenProfile,
  embedded = false,
  initialLanguage,
  initialTopicPrompt = '',
  topicSignal = 0,
  xp: externalXp,
  streakDays = 7,
  onAddXp,
}) {
  const fileInputRef = useRef(null);

  const [customLanguage, setCustomLanguage] = useState(null);
  const [prevInitialLanguage, setPrevInitialLanguage] = useState(initialLanguage);
  if (initialLanguage !== prevInitialLanguage) {
    setPrevInitialLanguage(initialLanguage);
    setCustomLanguage(null);
  }
  const selectedLanguage =
    customLanguage || mapAppLanguageToStudioLanguage(initialLanguage);
  const setSelectedLanguage = setCustomLanguage;

  const [depthLevel, setDepthLevel] = useState('standard');
  const [localXp, setLocalXp] = useState(350);
  const xp = typeof externalXp === 'number' ? externalXp : localXp;
  const addXp = useCallback(
    (delta) => {
      if (typeof onAddXp === 'function') {
        onAddXp(delta);
      } else {
        setLocalXp((prev) => prev + delta);
      }
    },
    [onAddXp]
  );

  const [pdfInfo, setPdfInfo] = useState(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isDraggingPdf, setIsDraggingPdf] = useState(false);
  const [extractProgress, setExtractProgress] = useState({
    pct: 0,
    currentPage: 0,
    totalPages: 0,
  });

  const [syllabus, setSyllabus] = useState(DEFAULT_SAMPLE_SYLLABUS);
  const [isIndexingTopics, setIsIndexingTopics] = useState(false);
  const [activeTopicIndex, setActiveTopicIndex] = useState(0);
  const [completedTopicIds, setCompletedTopicIds] = useState([]);
  const [prefetchedTopicIds, setPrefetchedTopicIds] = useState([]);
  const [playAllSequence, setPlayAllSequence] = useState(false);

  const [customPrompt, setCustomPrompt] = useState(initialTopicPrompt || '');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genStage, setGenStage] = useState('');

  const [storyboard, setStoryboard] = useState(SAMPLE_STORYBOARD);
  const [videoId, setVideoId] = useState(
    SAMPLE_STORYBOARD.videoId || 'sample-kinematics-v2'
  );
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [retryAction, setRetryAction] = useState(null);

  const [bottomTab, setBottomTab] = useState('solution');
  const [showSceneBreakdown, setShowSceneBreakdown] = useState(false);

  // Interactive Auto-Quiz & Flashcards state
  const [studyTools, setStudyTools] = useState(null);
  const [isGeneratingStudyTools, setIsGeneratingStudyTools] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [mcqAnswers, setMcqAnswers] = useState({});
  const [awardedMcqKeys, setAwardedMcqKeys] = useState({});

  const recentAnalogiesRef = useRef([]);
  const lastHandledSignalRef = useRef(0);
  const studioProgress = useStudioProgress();

  // Sync loaded/active syllabus & PDF metadata into Studio Progress store
  useEffect(() => {
    syncStudioSyllabus({
      documentTitle: syllabus?.documentTitle || 'Sample Physics & CS Foundations',
      pdfName: pdfInfo?.fileName || '',
      totalPages: pdfInfo?.totalPages || 0,
      topics: syllabus?.topics || [],
    });
  }, [syllabus, pdfInfo]);

  // Track active study time in Studio every 5 seconds while tab is visible
  const activeTrackTopic = syllabus?.topics?.[activeTopicIndex] || null;
  const activeTrackId = activeTrackTopic?.id || storyboard?.videoId || 'studio-session';
  const activeTrackTitle =
    storyboard?.concept ||
    activeTrackTopic?.title ||
    customPrompt.trim() ||
    'Studio Session';
  const activeTrackDoc = syllabus?.documentTitle || 'Studio Curriculum';
  const activeTrackPage = activeTrackTopic?.pageRange || '';
  const activeTrackSummary = activeTrackTopic?.shortSummary || '';

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        recordStudioStudySeconds({
          deltaSeconds: 5,
          topicId: activeTrackId,
          topicTitle: activeTrackTitle,
          documentTitle: activeTrackDoc,
          pageRange: activeTrackPage,
          shortSummary: activeTrackSummary,
        });
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [
    activeTrackId,
    activeTrackTitle,
    activeTrackDoc,
    activeTrackPage,
    activeTrackSummary,
  ]);

  const buildTopicPrompt = useCallback(
    (topic) => {
      const base = `Topic ${topic.topicNumber}: ${topic.title} (${topic.pageRange}) — ${topic.shortSummary}`;
      return customPrompt.trim() ? `${base}. Focus: ${customPrompt.trim()}` : base;
    },
    [customPrompt]
  );

  const mountFreshLesson = useCallback((lesson, autoPlay = true) => {
    const freshId = lesson?.videoId || createVideoId();
    if (lesson?.analogyTheme) {
      recentAnalogiesRef.current = [
        ...recentAnalogiesRef.current.slice(-4),
        lesson.analogyTheme,
      ];
    }
    setStoryboard({ ...lesson, videoId: freshId });
    setVideoId(freshId);
    setShouldAutoPlay(autoPlay);
    setStudyTools(null);
    setCardIdx(0);
    setCardFlipped(false);
    setMcqAnswers({});
    setAwardedMcqKeys({});

    const currentTopic = syllabus?.topics?.[activeTopicIndex];
    recordStudioLessonStart({
      topicId: currentTopic?.id || freshId,
      title: lesson?.concept || currentTopic?.title || customPrompt.trim() || 'Studio Concept',
      documentTitle: syllabus?.documentTitle || 'Studio Curriculum',
      pageRange: currentTopic?.pageRange || (customPrompt.trim() ? 'Custom Prompt' : ''),
      shortSummary: currentTopic?.shortSummary || lesson?.writtenNotesSummary || '',
      analogyTheme: lesson?.analogyTheme || '',
      language: lesson?.language || selectedLanguage,
      depthLevel,
      isGenerated: Boolean(autoPlay),
    });
  }, [syllabus, activeTopicIndex, customPrompt, selectedLanguage, depthLevel]);

  const playTopicAtIndex = useCallback(
    async (topicIdx) => {
      const topic = syllabus?.topics?.[topicIdx];
      if (!topic) return;

      setActiveTopicIndex(topicIdx);
      setErrorBanner('');
      setRetryAction(null);

      // Sample topic 1 offline preview only when no PDF is uploaded and no custom prompt is set
      if (!pdfInfo && topicIdx === 0 && syllabus?.isSample && !customPrompt.trim()) {
        mountFreshLesson(
          { ...SAMPLE_STORYBOARD, language: selectedLanguage, videoId: createVideoId() },
          true
        );
        return;
      }

      setIsGenerating(true);
      setGenStage('Crafting Analogy');

      try {
        const topicFocus = buildTopicPrompt(topic);
        const sourceText = pdfInfo
          ? extractPagesForTopic(pdfInfo, {
              pageRange: topic.pageRange,
              topicTitle: topic.title,
              shortSummary: topic.shortSummary,
              customPrompt: customPrompt.trim(),
              maxChars: 35000,
            })
          : `Topic: ${topic.title}\nSummary: ${topic.shortSummary}\nExplain clearly using everyday Indian analogies and worked steps.`;

        const lesson = await generateCompleteLesson({
          pdfText: sourceText,
          pageImages: pdfInfo?.pageImages || [],
          language: selectedLanguage,
          userPrompt: topicFocus,
          depthLevel,
          previousAnalogies: recentAnalogiesRef.current.slice(-4),
          onStageChange: (stageText) => {
            setGenStage(
              stageText.toLowerCase().includes('rendering')
                ? 'Rendering Stage'
                : 'Crafting Analogy'
            );
          },
        });

        mountFreshLesson(lesson, true);
      } catch (err) {
        setRetryAction({ type: 'topic', topicIdx });
        setErrorBanner(
          err?.message || 'Failed to generate video for this topic. Check your Gemini API key.'
        );
      } finally {
        setIsGenerating(false);
        setGenStage('');
      }
    },
    [
      syllabus,
      pdfInfo,
      customPrompt,
      buildTopicPrompt,
      selectedLanguage,
      depthLevel,
      mountFreshLesson,
    ]
  );

  const runPromptGeneration = useCallback(
    async (promptOverride) => {
      const promptVal = (promptOverride ?? customPrompt).trim();
      if (!pdfInfo && !promptVal) {
        setErrorBanner(
          'Upload a PDF or type a topic/question in the prompt bar to generate a video.'
        );
        return;
      }

      if (pdfInfo && syllabus?.topics?.length > 0 && !promptVal) {
        await playTopicAtIndex(activeTopicIndex >= 0 ? activeTopicIndex : 0);
        return;
      }

      setErrorBanner('');
      setRetryAction(null);
      setIsGenerating(true);
      setGenStage(pdfInfo ? 'Reading PDF' : 'Crafting Analogy');

      try {
        const focusedSourceText = pdfInfo
          ? extractPagesForTopic(pdfInfo, {
              customPrompt: promptVal,
              maxChars: 35000,
            })
          : promptVal;

        const lesson = await generateCompleteLesson({
          pdfText: focusedSourceText,
          pageImages: pdfInfo?.pageImages || [],
          language: selectedLanguage,
          userPrompt: promptVal,
          depthLevel,
          bypassCache: true,
          previousAnalogies: recentAnalogiesRef.current.slice(-4),
          onStageChange: (stageText) => {
            setGenStage(
              stageText.toLowerCase().includes('rendering')
                ? 'Rendering Stage'
                : 'Crafting Analogy'
            );
          },
        });

        mountFreshLesson(lesson, true);
        addXp(15);
      } catch (err) {
        setRetryAction({ type: 'prompt', promptVal });
        setErrorBanner(
          err?.message ||
            'Could not generate explainer video. Please check NEXT_PUBLIC_GEMINI_API_KEY in .env.local.'
        );
      } finally {
        setIsGenerating(false);
        setGenStage('');
      }
    },
    [
      customPrompt,
      pdfInfo,
      syllabus?.topics?.length,
      playTopicAtIndex,
      activeTopicIndex,
      selectedLanguage,
      depthLevel,
      mountFreshLesson,
      addXp,
    ]
  );

  // Auto-generate when triggered from EvalWorkspace ('Fix Weak Topics' / 'Fix in Studio')
  useEffect(() => {
    const trimmed = String(initialTopicPrompt || '').trim();
    if (!trimmed || !topicSignal || topicSignal === lastHandledSignalRef.current) {
      return;
    }
    lastHandledSignalRef.current = topicSignal;
    setCustomPrompt(trimmed);
    runPromptGeneration(trimmed);
  }, [initialTopicPrompt, topicSignal, runPromptGeneration]);

  const processPdfFile = async (file) => {
    if (!file) return;
    const sizeCheck = validateUploadFileSize(file);
    if (!sizeCheck.ok) {
      setErrorBanner(sizeCheck.errorMessage);
      return;
    }

    setErrorBanner('');
    setExtractProgress({ pct: 0, currentPage: 0, totalPages: 0 });
    setIsExtracting(true);
    setActiveTopicIndex(0);
    setCompletedTopicIds([]);
    setPrefetchedTopicIds([]);
    setPlayAllSequence(false);

    try {
      const extracted = await extractPdfIndex(file, (prog) => {
        if (typeof prog === 'number') {
          setExtractProgress((prev) => ({ ...prev, pct: prog }));
        } else if (prog) {
          setExtractProgress({
            pct: prog.pct || 0,
            currentPage: prog.currentPage || 0,
            totalPages: prog.totalPages || 0,
          });
        }
      });
      setPdfInfo(extracted);
      setIsExtracting(false);

      setIsIndexingTopics(true);
      const indexed = await extractPdfTopics(extracted.text, {
        pageImages: extracted.pageImages,
        outline: extracted.outline,
        totalPages: extracted.totalPages,
      });
      setSyllabus(indexed);
    } catch (err) {
      setErrorBanner(err?.message || 'Could not extract text or topics from this PDF.');
    } finally {
      setIsExtracting(false);
      setIsIndexingTopics(false);
    }
  };

  const handleDropPdf = (event) => {
    event.preventDefault();
    setIsDraggingPdf(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      processPdfFile(file);
    }
  };

  const handleFileInput = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      processPdfFile(file);
    }
    event.target.value = '';
  };

  const handleClearPdf = () => {
    setPdfInfo(null);
    setSyllabus(DEFAULT_SAMPLE_SYLLABUS);
    setActiveTopicIndex(0);
    setCompletedTopicIds([]);
    setPrefetchedTopicIds([]);
    setPlayAllSequence(false);
    setCustomPrompt('');
    setErrorBanner('');
  };

  const handleGenerateFromPrompt = () => runPromptGeneration();

  const handleTogglePlayAllSequence = async () => {
    if (!syllabus?.topics?.length) return;

    if (playAllSequence) {
      setPlayAllSequence(false);
      return;
    }

    setPlayAllSequence(true);
    const nextIdx = activeTopicIndex >= 0 ? activeTopicIndex : 0;
    await playTopicAtIndex(nextIdx);
  };

  // Zero-Wait Background Prefetching for Topic N + 1
  const handlePlayerStart = useCallback(() => {
    if (!syllabus?.topics || activeTopicIndex < 0) return;
    const nextIdx = activeTopicIndex + 1;
    const nextTopic = syllabus.topics[nextIdx];
    if (!nextTopic) return;

    const sourceText = pdfInfo
      ? extractPagesForTopic(pdfInfo, {
          pageRange: nextTopic.pageRange,
          topicTitle: nextTopic.title,
          shortSummary: nextTopic.shortSummary,
          customPrompt: customPrompt.trim(),
          maxChars: 35000,
        })
      : `Topic: ${nextTopic.title}\nSummary: ${nextTopic.shortSummary}\nExplain clearly using everyday Indian analogies.`;

    const opts = {
      pdfText: sourceText,
      pageImages: pdfInfo?.pageImages || [],
      language: selectedLanguage,
      userPrompt: buildTopicPrompt(nextTopic),
      depthLevel,
      previousAnalogies: recentAnalogiesRef.current.slice(-4),
    };

    if (isLessonCached(opts)) {
      setPrefetchedTopicIds((prev) =>
        prev.includes(nextTopic.id) ? prev : [...prev, nextTopic.id]
      );
      return;
    }

    prefetchLesson(opts).then((res) => {
      if (res) {
        setPrefetchedTopicIds((prev) =>
          prev.includes(nextTopic.id) ? prev : [...prev, nextTopic.id]
        );
      }
    });
  }, [
    syllabus,
    pdfInfo,
    activeTopicIndex,
    selectedLanguage,
    customPrompt,
    buildTopicPrompt,
    depthLevel,
  ]);

  const handleVideoComplete = useCallback(() => {
    if (!syllabus?.topics || activeTopicIndex < 0) return;
    const finishedTopic = syllabus.topics[activeTopicIndex];
    if (finishedTopic) {
      setCompletedTopicIds((prev) =>
        prev.includes(finishedTopic.id) ? prev : [...prev, finishedTopic.id]
      );
      addXp(25);
      recordStudioVideoComplete({
        topicId: finishedTopic.id,
        title: finishedTopic.title,
        documentTitle: syllabus?.documentTitle || 'Studio Curriculum',
        pageRange: finishedTopic.pageRange || '',
        shortSummary: finishedTopic.shortSummary || '',
        analogyTheme: storyboard?.analogyTheme || '',
        language: selectedLanguage,
        depthLevel,
      });
    }

    if (playAllSequence && activeTopicIndex + 1 < syllabus.topics.length) {
      playTopicAtIndex(activeTopicIndex + 1);
    } else if (playAllSequence && activeTopicIndex + 1 >= syllabus.topics.length) {
      setPlayAllSequence(false);
    }
  }, [
    syllabus,
    activeTopicIndex,
    playAllSequence,
    playTopicAtIndex,
    addXp,
    storyboard?.analogyTheme,
    selectedLanguage,
    depthLevel,
  ]);

  const activePdfContext = useMemo(() => {
    if (!pdfInfo) return '';
    const activeTopic = syllabus?.topics?.[activeTopicIndex];
    return (
      extractPagesForTopic(pdfInfo, {
        pageRange: activeTopic?.pageRange || '',
        topicTitle: activeTopic?.title || '',
        shortSummary: activeTopic?.shortSummary || '',
        customPrompt: customPrompt.trim(),
        maxChars: 35000,
      }) ||
      pdfInfo.text ||
      ''
    );
  }, [pdfInfo, syllabus, activeTopicIndex, customPrompt]);

  // Padh AI Doubt & Photo Solver -> short 3-scene explainer video in main stage
  const handleGenerateFromDoubt = async (videoTopicPrompt, originalQuestion) => {
    setErrorBanner('');
    setRetryAction(null);
    setPlayAllSequence(false);
    setIsGenerating(true);
    setGenStage('Crafting Analogy');

    try {
      const lesson = await generateCompleteLesson({
        pdfText: `Student Question: ${originalQuestion}\n\n${videoTopicPrompt}${
          activePdfContext ? `\n\nReference PDF Context:\n${activePdfContext.slice(0, 12000)}` : ''
        }`,
        pageImages: pdfInfo?.pageImages || [],
        language: selectedLanguage,
        userPrompt: originalQuestion,
        depthLevel,
        sceneCount: 3,
        bypassCache: true,
        previousAnalogies: recentAnalogiesRef.current.slice(-4),
        onStageChange: (stageText) => {
          setGenStage(
            stageText.toLowerCase().includes('rendering')
              ? 'Rendering Stage'
              : 'Crafting Analogy'
          );
        },
      });

      mountFreshLesson(lesson, true);
      addXp(20);
    } catch (err) {
      setRetryAction({ type: 'doubt', videoTopicPrompt, originalQuestion });
      setErrorBanner(
        err?.message || 'Failed to create explainer video from Padh AI doubt.'
      );
    } finally {
      setIsGenerating(false);
      setGenStage('');
    }
  };

  const handleGenerateStudyTools = async () => {
    setErrorBanner('');
    setRetryAction(null);
    setIsGeneratingStudyTools(true);
    setBottomTab('study');

    try {
      const activeTopic = syllabus?.topics?.[activeTopicIndex];
      const result = await generateTopicQuizAndFlashcards({
        topicTitle: customPrompt.trim() || storyboard?.concept || activeTopic?.title || '',
        pdfContext: activePdfContext || customPrompt.trim() || storyboard?.concept || '',
        pageImages: pdfInfo?.pageImages || [],
        conceptSummary: `${storyboard?.concept || ''}\n${storyboard?.solverCard?.coreConceptAndFormula || ''}\n${(storyboard?.solverCard?.stepByStepExecution || []).join('\n')}`,
        language: selectedLanguage,
      });
      setStudyTools(result);
      setCardIdx(0);
      setCardFlipped(false);
      setMcqAnswers({});
      setAwardedMcqKeys({});
    } catch (err) {
      setRetryAction({ type: 'study' });
      setErrorBanner(
        err?.message || 'Could not generate Quick Quiz & Flashcards for this topic.'
      );
    } finally {
      setIsGeneratingStudyTools(false);
    }
  };

  const handleRetryAction = () => {
    if (!retryAction) return;
    if (retryAction.type === 'topic') {
      playTopicAtIndex(retryAction.topicIdx);
    } else if (retryAction.type === 'prompt') {
      runPromptGeneration(retryAction.promptVal);
    } else if (retryAction.type === 'doubt') {
      handleGenerateFromDoubt(
        retryAction.videoTopicPrompt,
        retryAction.originalQuestion
      );
    } else if (retryAction.type === 'study') {
      handleGenerateStudyTools();
    }
  };

  const handleAnswerMcq = (qIdx, optIdx, correctIdx) => {
    const alreadyAnswered = Object.prototype.hasOwnProperty.call(mcqAnswers, qIdx);
    setMcqAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    const isCorrect = optIdx === correctIdx;
    if (!alreadyAnswered) {
      recordStudioQuizProgress({
        solvedDelta: 1,
        correctDelta: isCorrect ? 1 : 0,
        topicTitle: storyboard?.concept || syllabus?.topics?.[activeTopicIndex]?.title || 'Studio Quiz',
      });
    }
    if (isCorrect && !awardedMcqKeys[qIdx]) {
      setAwardedMcqKeys((prev) => ({ ...prev, [qIdx]: true }));
      addXp(15);
    }
  };

  const writtenNotes = storyboard?.writtenNotes;
  const solverCard = storyboard?.solverCard || null;

  const pdfStatusBadge = pdfInfo
    ? pdfInfo.isScanned
      ? `Loaded ${pdfInfo.totalPages} pages • Scanned (${pdfInfo.pagesExtracted} PNG pages)`
      : `Loaded ${pdfInfo.totalPages} pages • ${(pdfInfo.totalChars || 0).toLocaleString()} chars`
    : 'Sample Curriculum';

  return (
    <div
      className={
        embedded
          ? 'w-full max-w-[1600px] mx-auto px-4 lg:px-6 py-3 bg-transparent text-[#1F2933]'
          : 'min-h-screen w-full max-w-[1600px] mx-auto px-4 lg:px-6 py-3 bg-transparent text-[#1F2933]'
      }
    >
      {/* Hidden PDF File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileInput}
        className="hidden"
      />

      {/* ZONE 1 — Top Header Bar (Full Width) */}
      {!embedded ? (
        <NavbarAndProfile
          selectedLanguage={selectedLanguage}
          onLanguageChange={setSelectedLanguage}
          depthLevel={depthLevel}
          onDepthChange={setDepthLevel}
          onUploadClick={() => fileInputRef.current?.click()}
          pdfInfo={pdfInfo}
          learnerName={learnerName}
          xp={xp}
          streakDays={streakDays}
          onOpenProfile={onOpenProfile}
        />
      ) : (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/5 bg-white/88 backdrop-blur-md px-4 py-2.5 shadow-sm dark:border-white/10 dark:bg-slate-900/85">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h2 className="text-sm font-bold text-[#1F2933] dark:text-stone-100 sm:text-base">
              PadhAI Visual Explainer Studio
            </h2>
            {pdfInfo ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9DDD3] bg-[#DCE6DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F3A2E]">
                <FileText className="h-3 w-3 shrink-0" />
                <span className="max-w-[140px] truncate">{pdfInfo.fileName}</span>
                <span>•</span>
                <span>{pdfStatusBadge}</span>
                <button
                  type="button"
                  onClick={handleClearPdf}
                  aria-label="Clear uploaded PDF"
                  className="ml-0.5 rounded-full p-0.5 hover:bg-white/70 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ) : (
              <span className="rounded-full bg-[#FDF0D5] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5A12]">
                {pdfStatusBadge}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={`Upload New PDF (Any Size — up to ${MAX_UPLOAD_LABEL})`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2D5A4C] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#23473C] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Upload New PDF (Any Size)</span>
            </button>

            <select
              aria-label="Select explainer language"
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="rounded-full border border-[#DFDDD2] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#1F2933] focus:border-[#2D5A4C] focus:outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>

            <div
              className="inline-flex flex-wrap items-center rounded-full border border-[#DFDDD2] bg-[#FAF9F6] p-0.5"
              role="group"
              aria-label="Select explanation depth level"
            >
              {DEPTH_LEVELS.map((lvl) => {
                const active = depthLevel === lvl.id;
                const displayLabel =
                  lvl.id === 'beginner'
                    ? 'Beginner'
                    : lvl.id === 'standard'
                      ? 'Standard Exam'
                      : 'Deep-Dive Mastery';

                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setDepthLevel(lvl.id)}
                    title={lvl.description}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-all duration-200 cursor-pointer ${
                      active
                        ? 'bg-[#DCE6DC] font-semibold text-[#1F3A2E]'
                        : 'text-slate-600 hover:text-[#1F2933]'
                    }`}
                  >
                    <span>{lvl.emoji}</span>
                    <span>{displayLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden xl:flex items-center gap-2 rounded-full border border-[#DFDDD2] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-0.5 text-[#2D5A4C]">
                <Sparkles className="h-3 w-3 text-[#C88A2B]" />
                {xp} XP
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-0.5 text-[#B45309]">
                <Flame className="h-3 w-3 fill-[#EA580C] text-[#EA580C]" />
                {streakDays}d
              </span>
            </div>
          </div>
        </header>
      )}

      {/* 4-Zone Studio Body: 12-Column Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* ZONE 2 — Left Navigation Sidebar (lg:col-span-4, min-w-[320px]) */}
        <aside className="flex flex-col gap-4 lg:col-span-4 lg:min-w-[320px]">
          {/* Top Half: Course Syllabus & Extracted Topics */}
          <section className="rounded-2xl border border-black/5 bg-white/88 p-3.5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-900/85">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <ListVideo className="h-4 w-4 shrink-0 text-[#2D5A4C] dark:text-emerald-400" />
                <h2 className="truncate text-xs font-bold text-[#1F2933] dark:text-stone-100">
                  Course Syllabus &amp; Topics
                </h2>
              </div>
              <span className="shrink-0 rounded-full border border-[#DFDDD2] bg-[#F7F6F0] px-2 py-0.5 text-[10px] font-semibold text-[#1F2933]">
                {syllabus?.topics?.length || 0}
              </span>
            </div>

            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="truncate text-[11px] font-medium text-slate-500">
                {syllabus?.documentTitle || 'Extracted Topics'}
              </p>
              <button
                type="button"
                onClick={handleTogglePlayAllSequence}
                disabled={isGenerating || isIndexingTopics}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                  playAllSequence
                    ? 'bg-[#C88A2B] text-white'
                    : 'bg-[#DCE6DC] text-[#1F3A2E] hover:bg-[#CEDBCE]'
                }`}
              >
                {playAllSequence ? (
                  <>
                    <Pause className="h-2.5 w-2.5 fill-white" />
                    <span>Playing All</span>
                  </>
                ) : (
                  <>
                    <Play className="h-2.5 w-2.5 fill-[#1F3A2E]" />
                    <span>Play All</span>
                  </>
                )}
              </button>
            </div>

            {isIndexingTopics ? (
              <div className="flex items-center gap-2 py-6 text-xs text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-[#2D5A4C]" />
                <span>Scanning PDF pages to extract topics...</span>
              </div>
            ) : (
              <div className="max-h-[270px] space-y-1.5 overflow-y-auto pr-1">
                {(syllabus?.topics || []).map((topic, idx) => {
                  const isActive = idx === activeTopicIndex;
                  const topicKey = normalizeTopicKey(topic.id, topic.title);
                  const savedTopic = studioProgress?.topics?.[topicKey];
                  const isCompleted =
                    completedTopicIds.includes(topic.id) ||
                    Boolean(savedTopic?.completed);
                  const isImportant = Boolean(savedTopic?.important);
                  const isReady = prefetchedTopicIds.includes(topic.id);

                  return (
                    <div
                      key={topic.id}
                      className={`group flex w-full items-stretch gap-1 rounded-xl border p-2 transition-all duration-150 ${
                        isActive
                          ? 'border-[#2D5A4C] bg-[#DCE6DC]/45 shadow-2xs'
                          : 'border-[#DFDDD2] bg-[#FAF8F3]/80 hover:border-[#2D5A4C]/50 hover:bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={() => playTopicAtIndex(idx)}
                        className="flex min-w-0 flex-1 flex-col text-left disabled:opacity-60 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isCompleted ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D5A4C]" />
                            ) : (
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                  isActive
                                    ? 'bg-[#2D5A4C] text-white'
                                    : 'bg-[#E3E7DF] text-[#1F2933] group-hover:bg-[#DCE6DC]'
                                }`}
                              >
                                {topic.topicNumber}
                              </span>
                            )}
                            <span className="truncate text-[11px] font-bold text-[#1F2933]">
                              {topic.title}
                            </span>
                          </div>

                          <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[9px] font-medium text-slate-500 ring-1 ring-[#DFDDD2]">
                            {isReady ? 'Ready' : topic.pageRange}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 pl-5 text-[10px] text-slate-500">
                          {topic.shortSummary}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          toggleStudioTopicImportant({
                            topicId: topic.id,
                            title: topic.title,
                            documentTitle: syllabus?.documentTitle || '',
                            pageRange: topic.pageRange || '',
                            shortSummary: topic.shortSummary || '',
                          })
                        }
                        title={isImportant ? 'Unmark important' : 'Mark as important for Progress'}
                        aria-label={isImportant ? 'Unmark important' : 'Mark important'}
                        className={`flex shrink-0 items-center justify-center rounded-lg px-1.5 transition cursor-pointer ${
                          isImportant
                            ? 'bg-amber-100 text-amber-600'
                            : 'text-slate-300 hover:bg-amber-50 hover:text-amber-500'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${isImportant ? 'fill-amber-500 text-amber-500' : ''}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bottom Half: Padh AI Doubt & Photo Solver */}
          <StudyBuddyChat
            language={selectedLanguage}
            depthLevel={depthLevel}
            pdfContext={activePdfContext}
            isGeneratingVideo={isGenerating}
            onGenerateVideoFromDoubt={handleGenerateFromDoubt}
            onUploadPdfClick={() => fileInputRef.current?.click()}
          />
        </aside>

        {/* ZONE 3 — Main Content Area (lg:col-span-8 Center/Right Primary Stage) */}
        <div className="min-w-0 lg:col-span-8 space-y-3.5">
          {errorBanner && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorBanner}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {retryAction && (
                  <button
                    type="button"
                    disabled={isGenerating || isGeneratingStudyTools}
                    onClick={handleRetryAction}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner('');
                    setRetryAction(null);
                  }}
                  className="rounded p-0.5 hover:bg-rose-200/60 cursor-pointer"
                  aria-label="Dismiss error"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Top sub-nav bar: Drag-and-Drop PDF strip + Custom Prompt Input Bar + Generate Video button */}
          <div className="space-y-2.5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPdf(true);
              }}
              onDragLeave={() => setIsDraggingPdf(false)}
              onDrop={handleDropPdf}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed px-4 py-2 text-xs transition ${
                isDraggingPdf
                  ? 'border-[#2D5A4C] bg-[#DCE6DC]/60 text-[#1F3A2E]'
                  : 'border-[#C9C6B8] bg-white/85 text-slate-600 hover:border-[#2D5A4C] hover:bg-white'
              }`}
            >
              <div className="flex items-center gap-2">
                <Upload className="h-3.5 w-3.5 shrink-0 text-[#2D5A4C]" />
                <span className="font-semibold text-[#1F2933]">
                  Drop PDF here or click to stream textbooks &amp; question papers (Up to{' '}
                  {MAX_UPLOAD_LABEL})
                </span>
              </div>
              {pdfInfo && (
                <span className="rounded-full bg-[#DCE6DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F3A2E]">
                  {pdfStatusBadge}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-black/5 bg-white/88 backdrop-blur-md px-4 py-2.5 shadow-sm focus-within:border-[#2D5A4C] dark:border-white/10 dark:bg-slate-900/85">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isGenerating) {
                    handleGenerateFromPrompt();
                  }
                }}
                placeholder="What should I explain or solve from this PDF? e.g., Solve Q3 or Explain Chapter 2"
                className="min-w-[200px] flex-1 bg-transparent text-xs text-[#1F2933] placeholder:text-slate-400 focus:outline-none sm:text-sm dark:text-stone-100"
              />

              <button
                type="button"
                onClick={handleGenerateFromPrompt}
                disabled={isGenerating || isExtracting || isIndexingTopics}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2D5A4C] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#23473C] disabled:opacity-55 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-[#F6D38B]" />
                    <span>Generate Video</span>
                  </>
                )}
              </button>
            </div>

            {isExtracting && (
              <div className="rounded-xl border border-[#C9DDD3] bg-white/95 px-4 py-2.5 shadow-2xs">
                <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#1F3A2E]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2D5A4C]" />
                    <span>
                      {extractProgress.totalPages > 0
                        ? `Streaming Page ${extractProgress.currentPage} of ${extractProgress.totalPages}...`
                        : 'Opening PDF stream...'}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] font-bold">
                    {extractProgress.pct}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E3E7DF]">
                  <div
                    className="h-full rounded-full bg-[#2D5A4C] transition-all duration-150"
                    style={{ width: `${extractProgress.pct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {PROMPT_SUGGESTIONS.map((pill) => (
                  <button
                    key={pill}
                    type="button"
                    onClick={() => setCustomPrompt(pill)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                      customPrompt === pill
                        ? 'border-[#2D5A4C] bg-[#DCE6DC] text-[#1F3A2E]'
                        : 'border-[#DFDDD2] bg-white/80 text-slate-600 hover:bg-white hover:text-[#1F2933]'
                    }`}
                  >
                    {pill}
                  </button>
                ))}
              </div>

              {(isIndexingTopics || isGenerating) && !isExtracting && (
                <div className="inline-flex items-center gap-2 rounded-full border border-[#C9DDD3] bg-[#DCE6DC]/80 px-3 py-1 text-[11px] font-medium text-[#1F3A2E]">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>
                    {isIndexingTopics
                      ? 'Building Course Syllabus from PDF...'
                      : `Reading PDF Context → Crafting Analogy → ${genStage || 'Rendering Stage'}...`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Center Stage (16:9 Whiteboard) + ZONE 4 (Synced Audio & Caption Footer) */}
          <AnimatedVideoPlayer
            key={videoId}
            storyboard={storyboard}
            autoPlay={shouldAutoPlay}
            onPlaybackStart={handlePlayerStart}
            onVideoComplete={handleVideoComplete}
          />

          {/* Below Stage: Tabbed Structured Step-by-Step Solver + Auto-Quiz & Flashcards */}
          <section className="overflow-hidden rounded-2xl border border-black/5 bg-white/88 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-900/85">
            {/* Tab Switcher Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 bg-[#F7F6F0]/80 px-4 py-2.5 sm:px-5 dark:border-white/10 dark:bg-slate-800/75">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBottomTab('solution')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    bottomTab === 'solution'
                      ? 'bg-[#2D5A4C] text-white shadow-2xs'
                      : 'border border-[#DFDDD2] bg-white text-[#1F2933] hover:border-[#2D5A4C]/50'
                  }`}
                >
                  <BookOpenText className="h-3.5 w-3.5" />
                  <span>Step-by-Step Solution</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBottomTab('study')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    bottomTab === 'study'
                      ? 'bg-[#C88A2B] text-white shadow-2xs'
                      : 'border border-[#EBD19B] bg-[#FDF0D5]/70 text-[#8A5A12] hover:bg-[#FDF0D5]'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>⚡ Quick Quiz &amp; Flashcards</span>
                </button>
              </div>

              {bottomTab === 'solution' ? (
                <button
                  type="button"
                  onClick={() => setShowSceneBreakdown((s) => !s)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DFDDD2] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-[#2D5A4C]/50 cursor-pointer"
                >
                  <span>{storyboard.scenes.length} Scenes Breakdown</span>
                  {showSceneBreakdown ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isGeneratingStudyTools}
                  onClick={handleGenerateStudyTools}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2D5A4C] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#23473C] disabled:opacity-55 cursor-pointer"
                >
                  {isGeneratingStudyTools ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-[#F6D38B]" />
                      <span>Auto-Quiz &amp; Flashcards from This Topic</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* TAB 1: Structured Step-by-Step Problem & Code Solver */}
            {bottomTab === 'solution' && (
              <div className="space-y-4 p-4 sm:p-5">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-[#EBD19B] bg-[#FDF6EA] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A5A12]">
                      Problem / Bug Identified
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#1F2933]">
                      {solverCard?.problemOrBugIdentified ||
                        writtenNotes?.summary ||
                        storyboard.concept}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#C9DDD3] bg-[#DCE6DC]/45 p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#1F3A2E]">
                      Core Concept &amp; Formula / Syntax
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold leading-relaxed text-[#1F2933]">
                      {solverCard?.coreConceptAndFormula ||
                        (writtenNotes?.formulas || []).join(' • ') ||
                        storyboard.concept}
                    </p>
                  </div>
                </div>

                {(solverCard?.stepByStepExecution?.length > 0 ||
                  writtenNotes?.keyConcepts?.length > 0) && (
                  <div className="rounded-xl border border-[#DFDDD2] bg-[#FAF8F3] p-4 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#2D5A4C]">
                      Step-by-Step Execution / Derivation
                    </p>
                    <ol className="space-y-2">
                      {(
                        solverCard?.stepByStepExecution ||
                        writtenNotes?.keyConcepts ||
                        []
                      ).map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs text-[#1F2933]">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DCE6DC] font-mono text-[10px] font-bold text-[#1F3A2E]">
                            {idx + 1}
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {solverCard?.codeSnippet && (
                  <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100">
                    <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-950/70 px-3.5 py-2 text-[11px] font-semibold text-slate-300">
                      <Code2 className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Code Trace / Corrected Implementation</span>
                    </div>
                    <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed">
                      <code>{solverCard.codeSnippet}</code>
                    </pre>
                  </div>
                )}

                {(solverCard?.finalAnswer ||
                  writtenNotes?.workedSolution ||
                  storyboard.writtenNotesSummary) && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-[#C6D6C6] bg-[#DCE6DC]/65 px-4 py-3">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D5A4C]" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1F3A2E]">
                        Final Output / Answer
                      </span>
                      <span className="font-mono text-xs font-bold text-[#1F2933]">
                        {solverCard?.finalAnswer ||
                          writtenNotes?.workedSolution ||
                          storyboard.writtenNotesSummary}
                      </span>
                    </div>
                  </div>
                )}

                {showSceneBreakdown && (
                  <div className="grid gap-3 border-t border-[#DFDDD2] pt-4 sm:grid-cols-2">
                    {storyboard.scenes.map((scene) => {
                      const sceneBeats =
                        scene.beat1 && scene.beat2 && scene.beat3
                          ? [scene.beat1, scene.beat2, scene.beat3]
                          : scene.beats || [];

                      return (
                        <div
                          key={scene.sceneNumber}
                          className="rounded-xl border border-[#DFDDD2] bg-[#FAF8F3]/70 p-3.5"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="rounded-md bg-[#DCE6DC] px-2 py-0.5 text-[11px] font-bold text-[#1F3A2E]">
                              Scene {scene.sceneNumber}
                            </span>
                            <span className="truncate text-[11px] text-slate-500">
                              {scene.title || scene.caption}
                            </span>
                          </div>

                          <div className="space-y-2">
                            {sceneBeats.map((beat, idx) => (
                              <div
                                key={idx}
                                className="rounded-lg border border-[#DFDDD2] bg-white p-2 text-[11px]"
                              >
                                <span className="font-bold text-[#1F2933]">
                                  {idx + 1}. {beat.blockTitle}
                                </span>
                                <p className="mt-0.5 font-mono text-[10px] font-semibold text-[#C88A2B]">
                                  {beat.blockDetail}
                                </p>
                                <p className="mt-1 leading-relaxed text-slate-600">
                                  {beat.displayCaption || beat.spokenLine}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: 1-Click Auto-Quiz & Flashcards */}
            {bottomTab === 'study' && (
              <div className="space-y-5 p-4 sm:p-5">
                {!studyTools && !isGeneratingStudyTools ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#C9C6B8] bg-[#FAF8F3] p-6 text-center">
                    <Layers className="h-7 w-7 text-[#2D5A4C]" />
                    <div>
                      <p className="text-sm font-bold text-[#1F2933]">
                        Auto-Quiz &amp; Flashcards from This Topic
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Generate 3 interactive flip-flashcards and 3 exam MCQs from{' '}
                        <strong>{storyboard.concept}</strong> with instant feedback &amp; +XP rewards.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleGenerateStudyTools}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#2D5A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer"
                    >
                      <Zap className="h-3.5 w-3.5 text-[#F6D38B]" />
                      <span>Generate 3 Flashcards + 3 MCQs</span>
                    </button>
                  </div>
                ) : isGeneratingStudyTools ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-xs font-medium text-[#1F3A2E]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#2D5A4C]" />
                    <span>Crafting 3 interactive flashcards and 3 exam MCQs...</span>
                  </div>
                ) : (
                  <div className="grid gap-5 lg:grid-cols-12">
                    {/* Left: 3 Interactive Flip-Flashcards */}
                    <div className="space-y-3 lg:col-span-5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F2933]">
                          <Layers className="h-3.5 w-3.5 text-[#2D5A4C]" />
                          Flip Flashcards
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          Card {cardIdx + 1} / {studyTools.flashcards.length}
                        </span>
                      </div>

                      {studyTools.flashcards.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setCardFlipped((f) => {
                                if (!f) {
                                  recordStudioQuizProgress({ flashcardDelta: 1 });
                                }
                                return !f;
                              });
                            }}
                            className={`flex min-h-[170px] w-full flex-col items-center justify-center rounded-2xl border-2 p-5 text-center transition cursor-pointer ${
                              cardFlipped
                                ? 'border-[#2D5A4C] bg-[#DCE6DC]/45'
                                : 'border-[#DFDDD2] bg-[#FAF8F3] hover:border-[#2D5A4C]/60'
                            }`}
                          >
                            <span className="mb-2 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2D5A4C] ring-1 ring-[#DFDDD2]">
                              {cardFlipped ? 'Answer (Click to flip)' : 'Question (Click to flip)'}
                            </span>
                            <p className="text-xs font-semibold leading-relaxed text-[#1F2933] sm:text-sm">
                              {
                                studyTools.flashcards[cardIdx][
                                  cardFlipped ? 'back' : 'front'
                                ]
                              }
                            </p>
                          </button>

                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCardIdx(
                                  (i) =>
                                    (i - 1 + studyTools.flashcards.length) %
                                    studyTools.flashcards.length
                                );
                                setCardFlipped(false);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DFDDD2] bg-white px-2.5 py-1 text-xs font-medium text-[#1F2933] hover:bg-[#F7F6F0] cursor-pointer"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                              Prev
                            </button>
                            <button
                              type="button"
                              onClick={() => setCardFlipped((f) => !f)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#DCE6DC] px-3 py-1 text-xs font-semibold text-[#1F3A2E] cursor-pointer"
                            >
                              <RotateCw className="h-3 w-3" />
                              Flip
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCardIdx(
                                  (i) => (i + 1) % studyTools.flashcards.length
                                );
                                setCardFlipped(false);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DFDDD2] bg-white px-2.5 py-1 text-xs font-medium text-[#1F2933] hover:bg-[#F7F6F0] cursor-pointer"
                            >
                              Next
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Right: 3 Exam MCQs with instant feedback & +XP */}
                    <div className="space-y-3 lg:col-span-7">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F2933]">
                          <Zap className="h-3.5 w-3.5 text-[#C88A2B]" />
                          Quick Exam Quiz (+15 XP each)
                        </span>
                        <span className="rounded-full bg-[#DCE6DC] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1F3A2E]">
                          Score:{' '}
                          {
                            studyTools.mcqs.filter(
                              (q, idx) => mcqAnswers[idx] === q.correctIndex
                            ).length
                          }{' '}
                          / {studyTools.mcqs.length}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {studyTools.mcqs.map((q, qIdx) => {
                          const chosen = mcqAnswers[qIdx];
                          const isAnswered = chosen !== undefined;
                          const isCorrect = chosen === q.correctIndex;

                          return (
                            <div
                              key={qIdx}
                              className="rounded-xl border border-[#DFDDD2] bg-[#FAF8F3] p-3.5 space-y-2"
                            >
                              <p className="text-xs font-bold text-[#1F2933]">
                                Q{qIdx + 1}. {q.question}
                              </p>
                              <div className="grid gap-1.5 sm:grid-cols-2">
                                {q.options.map((opt, oIdx) => {
                                  const isOptSelected = chosen === oIdx;
                                  const isRightOpt = oIdx === q.correctIndex;
                                  let cls =
                                    'border-[#DFDDD2] bg-white text-[#1F2933] hover:border-[#2D5A4C]';
                                  if (isAnswered) {
                                    if (isRightOpt) {
                                      cls =
                                        'border-[#2D5A4C] bg-[#DCE6DC] font-semibold text-[#1F3A2E]';
                                    } else if (isOptSelected) {
                                      cls =
                                        'border-rose-400 bg-rose-50 text-rose-800';
                                    } else {
                                      cls =
                                        'border-[#DFDDD2] bg-white/60 text-slate-400';
                                    }
                                  }

                                  return (
                                    <button
                                      key={oIdx}
                                      type="button"
                                      disabled={isAnswered}
                                      onClick={() =>
                                        handleAnswerMcq(qIdx, oIdx, q.correctIndex)
                                      }
                                      className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition cursor-pointer disabled:cursor-default ${cls}`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {isAnswered && (
                                <p
                                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                                    isCorrect
                                      ? 'bg-[#DCE6DC] text-[#1F3A2E]'
                                      : 'bg-rose-50 text-rose-800'
                                  }`}
                                >
                                  {isCorrect ? '+15 XP! ' : 'Review: '}
                                  {q.explanation}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
