export const LANGUAGE_OPTIONS = [
  { value: "English", label: "English", nativeName: "English only", region: "India", speechPrefs: ["en-IN", "en-GB", "en-US"] },
  // Indian Hinglish / Mixes
  { value: "Hinglish", label: "Hinglish", nativeName: "Hindi + English (Roman)", region: "India", speechPrefs: ["en-IN", "hi-IN"] },
  { value: "Tanglish", label: "Tanglish", nativeName: "Tamil + English (Roman)", region: "India", speechPrefs: ["en-IN", "ta-IN"] },
  { value: "Kanglish", label: "Kanglish", nativeName: "Kannada + English (Roman)", region: "India", speechPrefs: ["en-IN", "kn-IN"] },
  { value: "Tenglish", label: "Tenglish", nativeName: "Telugu + English (Roman)", region: "India", speechPrefs: ["en-IN", "te-IN"] },
  { value: "Manglish", label: "Manglish", nativeName: "Malayalam + English (Roman)", region: "India", speechPrefs: ["en-IN", "ml-IN"] },
  { value: "Benglish", label: "Benglish", nativeName: "Bengali + English (Roman)", region: "India", speechPrefs: ["en-IN", "bn-IN"] },

  // Indian Official & Regional Languages
  { value: "Hindi", label: "Hindi", nativeName: "हिन्दी", region: "India", speechPrefs: ["hi-IN", "en-IN"] },
  { value: "Bengali", label: "Bengali", nativeName: "বাংলা", region: "India", speechPrefs: ["bn-IN", "bn-BD", "en-IN"] },
  { value: "Telugu", label: "Telugu", nativeName: "తెలుగు", region: "India", speechPrefs: ["te-IN", "en-IN"] },
  { value: "Marathi", label: "Marathi", nativeName: "मराठी", region: "India", speechPrefs: ["mr-IN", "hi-IN", "en-IN"] },
  { value: "Tamil", label: "Tamil", nativeName: "தமிழ்", region: "India", speechPrefs: ["ta-IN", "en-IN"] },
  { value: "Urdu", label: "Urdu", nativeName: "اردو", region: "India", speechPrefs: ["ur-IN", "ur-PK", "hi-IN", "en-IN"] },
  { value: "Gujarati", label: "Gujarati", nativeName: "ગુજરાતી", region: "India", speechPrefs: ["gu-IN", "hi-IN", "en-IN"] },
  { value: "Kannada", label: "Kannada", nativeName: "ಕನ್ನಡ", region: "India", speechPrefs: ["kn-IN", "en-IN"] },
  { value: "Malayalam", label: "Malayalam", nativeName: "മലയാളം", region: "India", speechPrefs: ["ml-IN", "en-IN"] },
  { value: "Odia", label: "Odia", nativeName: "ଓଡ଼ିଆ", region: "India", speechPrefs: ["or-IN", "hi-IN", "en-IN"] },
  { value: "Punjabi", label: "Punjabi", nativeName: "ਪੰਜਾਬੀ", region: "India", speechPrefs: ["pa-IN", "hi-IN", "en-IN"] },
  { value: "Assamese", label: "Assamese", nativeName: "অসমীয়া", region: "India", speechPrefs: ["as-IN", "bn-IN", "en-IN"] },
  { value: "Maithili", label: "Maithili", nativeName: "मैथिली", region: "India", speechPrefs: ["hi-IN", "en-IN"] },
  { value: "Sanskrit", label: "Sanskrit", nativeName: "संस्कृतम्", region: "India", speechPrefs: ["sa-IN", "hi-IN", "en-IN"] },
  { value: "Kashmiri", label: "Kashmiri", nativeName: "कॉशुर / کٲشُر", region: "India", speechPrefs: ["ks-IN", "ur-IN", "hi-IN", "en-IN"] },
  { value: "Konkani", label: "Konkani", nativeName: "कोंकणी", region: "India", speechPrefs: ["kok-IN", "mr-IN", "hi-IN", "en-IN"] },
  { value: "Nepali", label: "Nepali", nativeName: "नेपाली", region: "India", speechPrefs: ["ne-NP", "hi-IN", "en-IN"] },
  { value: "Sindhi", label: "Sindhi", nativeName: "سنڌي / सिन्धी", region: "India", speechPrefs: ["sd-IN", "hi-IN", "en-IN"] },
  { value: "Manipuri", label: "Manipuri (Meitei)", nativeName: "মৈতৈলোন্", region: "India", speechPrefs: ["mni-IN", "en-IN"] },
  { value: "Dogri", label: "Dogri", nativeName: "डोगरी", region: "India", speechPrefs: ["doi-IN", "hi-IN", "en-IN"] },
  { value: "Bodo", label: "Bodo", nativeName: "बड़ो", region: "India", speechPrefs: ["brx-IN", "hi-IN", "en-IN"] },
  { value: "Santali", label: "Santali", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ", region: "India", speechPrefs: ["sat-IN", "en-IN"] },

  // Global Languages
  { value: "English (US/UK)", label: "English (US/UK)", nativeName: "English", region: "Global", speechPrefs: ["en-US", "en-GB", "en-IN"] },
  { value: "Spanish", label: "Spanish", nativeName: "Español", region: "Global", speechPrefs: ["es-ES", "es-MX", "es-US"] },
  { value: "French", label: "French", nativeName: "Français", region: "Global", speechPrefs: ["fr-FR", "fr-CA"] },
  { value: "German", label: "German", nativeName: "Deutsch", region: "Global", speechPrefs: ["de-DE"] },
  { value: "Arabic", label: "Arabic", nativeName: "العربية", region: "Global", speechPrefs: ["ar-SA", "ar-AE", "ar-EG"] },
  { value: "Portuguese", label: "Portuguese", nativeName: "Português", region: "Global", speechPrefs: ["pt-BR", "pt-PT"] },
  { value: "Japanese", label: "Japanese", nativeName: "日本語", region: "Global", speechPrefs: ["ja-JP"] },
  { value: "Korean", label: "Korean", nativeName: "한국어", region: "Global", speechPrefs: ["ko-KR"] },
  { value: "Mandarin Chinese", label: "Mandarin Chinese", nativeName: "中文", region: "Global", speechPrefs: ["zh-CN", "zh-TW"] },
  { value: "Russian", label: "Russian", nativeName: "Русский", region: "Global", speechPrefs: ["ru-RU"] },
  { value: "Italian", label: "Italian", nativeName: "Italiano", region: "Global", speechPrefs: ["it-IT"] },
  { value: "Indonesian", label: "Indonesian", nativeName: "Bahasa Indonesia", region: "Global", speechPrefs: ["id-ID"] },
  { value: "Malay", label: "Malay", nativeName: "Bahasa Melayu", region: "Global", speechPrefs: ["ms-MY"] },
  { value: "Turkish", label: "Turkish", nativeName: "Türkçe", region: "Global", speechPrefs: ["tr-TR"] },
  { value: "Vietnamese", label: "Vietnamese", nativeName: "Tiếng Việt", region: "Global", speechPrefs: ["vi-VN"] },
  { value: "Thai", label: "Thai", nativeName: "ไทย", region: "Global", speechPrefs: ["th-TH"] },
  { value: "Dutch", label: "Dutch", nativeName: "Nederlands", region: "Global", speechPrefs: ["nl-NL"] },
  { value: "Polish", label: "Polish", nativeName: "Polski", region: "Global", speechPrefs: ["pl-PL"] },
  { value: "Ukrainian", label: "Ukrainian", nativeName: "Українська", region: "Global", speechPrefs: ["uk-UA"] },
  { value: "Persian", label: "Persian (Farsi)", nativeName: "فارسی", region: "Global", speechPrefs: ["fa-IR"] },
  { value: "Swahili", label: "Swahili", nativeName: "Kiswahili", region: "Global", speechPrefs: ["sw-KE", "sw-TZ"] },
  { value: "Greek", label: "Greek", nativeName: "Ελληνικά", region: "Global", speechPrefs: ["el-GR"] },
  { value: "Hebrew", label: "Hebrew", nativeName: "עברית", region: "Global", speechPrefs: ["he-IL"] },
  { value: "Swedish", label: "Swedish", nativeName: "Svenska", region: "Global", speechPrefs: ["sv-SE"] },
];

export const LANGUAGES = LANGUAGE_OPTIONS.map((l) => l.value);

export const INSTANT_DEMO_VIDEO = {
  title: "Operating System Deadlock",
  language: "Hinglish",
  scenes: [
    {
      step: 1,
      heading: "Do Autos, Ek Patli Galli",
      visual_emoji: "🛺🚧🛺",
      analogy_text:
        "Socho ek patli gali mein do auto-rickshaw aamne-saamne phans gaye. Dono peeche hatne ko taiyaar nahi, aur aage badhne ki jagah hi nahi hai!",
      concept_text:
        "A deadlock occurs when two or more processes are permanently blocked because each holds a resource needed by another.",
      voiceover:
        "Yaar socho ek patli gali mein do auto bilkul aamne-saamne aa gaye hain aur koi peeche hatne ko taiyaar nahi. Operating System mein jab processes aise hi ek doosre ko block karke atak jaayein, toh usse Deadlock kehte hain.",
    },
    {
      step: 2,
      heading: "Mutual Exclusion: Ek Seat, Ek Sawari",
      visual_emoji: "🪑🔒🙋",
      analogy_text:
        "Jaise Mumbai local ki window seat par ek time mein sirf ek banda baith sakta hai, waise hi ek resource ek waqt par ek hi process ke paas rehta hai.",
      concept_text:
        "Mutual exclusion requires that at least one resource be held in a non-shareable mode by a single process at a time.",
      voiceover:
        "Deadlock ki pehli condition hai Mutual Exclusion, bilkul train ki window seat ki tarah jahan ek waqt par ek hi passenger baith sakta hai. Jab tak woh resource free nahi karega, doosra process usse use nahi kar sakta.",
    },
    {
      step: 3,
      heading: "Hold & Wait: Chai Pakad Ke Samosa Wait",
      visual_emoji: "☕✋🥟",
      analogy_text:
        "Chai tapri par ek dost ne last cup pakad rakha hai aur samosa plate ka wait kar raha hai, jabki doosre ne plate pakdi hai aur cup chhod nahi raha!",
      concept_text:
        "Hold and wait happens when a process retains already allocated resources while waiting to acquire additional resources.",
      voiceover:
        "Doosri shart hai Hold and Wait, jaise tapri par ek banda chai ka cup pakad kar plate maang raha ho aur doosra plate pakad kar cup. Koi apna current resource chhodta hi nahi jab tak naya na mil jaaye.",
    },
    {
      step: 4,
      heading: "No Preemption & Circular Wait",
      visual_emoji: "🔄⏳🚦",
      analogy_text:
        "Na koi zabardasti kisi se plate chheen sakta hai, aur chaurahe par sab gaadiyan gol chakkar mein ek doosre ke aage badhne ka wait kar rahi hain!",
      concept_text:
        "Resources cannot be forcibly preempted, creating a closed circular chain where each process waits for the next.",
      voiceover:
        "Teesri aur chauthi shart hai No Preemption aur Circular Wait, jahan na koi zabardasti resource chheen sakta hai aur sab gol chakkar mein phans jaate hain. Process A ko B ka wait hai aur B ko A ka, bilkul bina traffic police wale chaurahe jaisa jam.",
    },
    {
      step: 5,
      heading: "Deadlock Todne Ka System Jugaad",
      visual_emoji: "👮‍♂️💨✅",
      analogy_text:
        "Jaise traffic police ek auto ko reverse karwa ke poora jam khol deti hai, waise hi OS ek process ko rollback karke deadlock tod deta hai!",
      concept_text:
        "Operating systems handle deadlocks through prevention, Banker's algorithm avoidance, or detection with process termination/rollback.",
      voiceover:
        "Exam mein yaad rakhna ki isse todne ke liye OS traffic police bankar kisi ek process ko terminate ya rollback karta hai. Jaise hi ek rasta khulta hai, baaki saare processes smoothly execute ho jaate hain!",
    },
  ],
};

export const INSTANT_DEMO_VIDEO_ENGLISH = {
  title: "Operating System Deadlock",
  language: "English",
  scenes: [
    {
      step: 1,
      heading: "Two Autos, One Narrow Lane",
      visual_emoji: "🛺🚧🛺",
      analogy_text:
        "Imagine two auto-rickshaws stuck face-to-face in a narrow lane. Neither can move forward, and neither is willing to reverse.",
      concept_text:
        "A deadlock occurs when two or more processes are permanently blocked because each holds a resource needed by another.",
      voiceover:
        "Imagine two auto-rickshaws stuck face-to-face in a narrow lane with no room to pass. In an Operating System, when processes block each other forever like this, it is called a Deadlock.",
    },
    {
      step: 2,
      heading: "Mutual Exclusion: One Seat, One Passenger",
      visual_emoji: "🪑🔒🙋",
      analogy_text:
        "Just like only one passenger can sit in a train window seat at a time, a non-shareable resource can be used by only one process at a time.",
      concept_text:
        "Mutual exclusion requires that at least one resource be held in a non-shareable mode by a single process at a time.",
      voiceover:
        "The first condition for deadlock is Mutual Exclusion, just like a single window seat on a train. Until the current process releases that resource, no other process can use it.",
    },
    {
      step: 3,
      heading: "Hold & Wait: Holding One, Waiting for Another",
      visual_emoji: "☕✋🥟",
      analogy_text:
        "One friend holds the last teacup while waiting for a plate, and another holds the plate while waiting for the cup.",
      concept_text:
        "Hold and wait happens when a process retains already allocated resources while waiting to acquire additional resources.",
      voiceover:
        "The second condition is Hold and Wait, where a process keeps what it already has while waiting for another resource. Neither process lets go until it gets what it needs next.",
    },
    {
      step: 4,
      heading: "No Preemption & Circular Wait",
      visual_emoji: "🔄⏳🚦",
      analogy_text:
        "Nobody can forcibly snatch a resource away, and everyone is stuck in a circular traffic jam waiting for the next person.",
      concept_text:
        "Resources cannot be forcibly preempted, creating a closed circular chain where each process waits for the next.",
      voiceover:
        "The third and fourth conditions are No Preemption and Circular Wait. Resources cannot be forcibly taken away, forming a closed loop where Process A waits for B and B waits for A.",
    },
    {
      step: 5,
      heading: "Breaking the Deadlock",
      visual_emoji: "👮‍♂️💨✅",
      analogy_text:
        "Just as a traffic officer asks one auto to reverse so traffic flows again, the OS rolls back or terminates one process to break the deadlock.",
      concept_text:
        "Operating systems handle deadlocks through prevention, Banker's algorithm avoidance, or detection with process termination/rollback.",
      voiceover:
        "To resolve a deadlock, the Operating System acts like a traffic officer and rolls back or terminates one process. Once one path clears, all remaining processes execute smoothly.",
    },
  ],
};

export function getInstantDemoVideo(language) {
  return language === "English"
    ? INSTANT_DEMO_VIDEO_ENGLISH
    : INSTANT_DEMO_VIDEO;
}

export const INSTANT_DEMO_EVALUATION = {
  subject: "Operating Systems",
  total_marks: 25,
  overall_feedback:
    "Good grasp of process basics, but marks were lost on Deadlock Coffman conditions, Banker's safety sequence calculation, and missing scheduling comparisons.",
  presentation_feedback:
    "Handwriting is mostly legible; Q3 steps are cramped without boxing final answers, and Q2 lacks a neat state diagram.",
  questions: [
    {
      q_no: "1",
      question_text:
        "Define Deadlock and list the four Coffman conditions necessary for a deadlock to occur.",
      topic: "Operating System Deadlock",
      max_marks: 6,
      awarded: 3.5,
      verdict: "partial",
      mistake_type: "incomplete",
      effort_to_fix: "easy",
      evidence:
        "Wrote 'Processes wait forever for each other' and listed 'Mutual Exclusion, Hold and Wait, Circular Wait'.",
      mistakes: ["Omitted the fourth necessary condition (No Preemption)."],
      missing_points: [
        "No Preemption condition definition",
        "Explicit note that all four conditions must hold simultaneously",
      ],
      calculation_errors: [],
      explanation:
        "You defined deadlock accurately and named 3 of the 4 Coffman conditions, losing 2.5 marks for missing No Preemption and explanation depth.",
      correct_answer:
        "Deadlock is a state where processes block permanently waiting for resources held by each other. The four simultaneous Coffman conditions are: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.",
      confidence: 91,
      marking_points: [
        { point: "Deadlock definition", available: 2, awarded: 2, status: "correct", reason: "Accurately stated permanent blocking." },
        { point: "3 Coffman conditions", available: 2, awarded: 1.5, status: "partial", reason: "Listed Mutual Exclusion, Hold & Wait, Circular Wait." },
        { point: "No Preemption & simultaneous rule", available: 2, awarded: 0, status: "missing", reason: "Omitted No Preemption." },
      ],
      errors: [
        {
          type: "incomplete",
          what_went_wrong: "Omitted 'No Preemption' from the 4 Coffman conditions.",
          correct_step: "State that resources cannot be forcibly taken away (No Preemption).",
          how_to_fix: ["Memorize all 4 Coffman conditions: MHNC.", "Explicitly write that all 4 must hold simultaneously."],
          marks_lost: 2.5,
        },
      ],
    },
    {
      q_no: "2",
      question_text:
        "Compare Preemptive and Non-Preemptive CPU scheduling with one example each.",
      topic: "CPU Scheduling",
      max_marks: 5,
      awarded: 4.5,
      verdict: "partial",
      mistake_type: "presentation",
      effort_to_fix: "easy",
      evidence:
        "Clearly contrasted Round Robin (preemptive) and FCFS (non-preemptive) in a paragraph.",
      mistakes: [],
      missing_points: [
        "Comparison table format with overhead and starvation criteria",
      ],
      calculation_errors: [],
      explanation:
        "Conceptually solid with valid examples; 0.5 marks deducted because key exam comparison criteria (context-switch overhead) were omitted.",
      correct_answer:
        "Preemptive scheduling (e.g., Round Robin, SRTF) can interrupt a running process, improving response time at higher context-switch cost. Non-preemptive scheduling (e.g., FCFS) lets a process run until completion or I/O wait.",
      confidence: 94,
    },
    {
      q_no: "3",
      question_text:
        "Calculate the Need matrix and determine whether the system is in a safe state using Banker's Algorithm (P0–P2, Resources A=10, B=5).",
      topic: "Banker's Algorithm",
      max_marks: 8,
      awarded: 4,
      verdict: "partial",
      mistake_type: "calculation",
      effort_to_fix: "medium",
      evidence:
        "Need = Max - Allocation computed correctly for P0 (2,1) and P1 (1,2), then added Available incorrectly.",
      mistakes: [
        "Used Work = Work - Allocation instead of Work = Work + Allocation after finishing P1.",
      ],
      missing_points: ["Final safe sequence <P1, P0, P2> verification step"],
      calculation_errors: [
        "After P1 finishes, Work should be (3,2) + (2,1) = (5,3), not (1,1).",
      ],
      explanation:
        "The Need matrix setup earned half credit, but subtracting Allocation instead of releasing it into Work broke the safety check.",
      correct_answer:
        "Compute Need = Max - Allocation. Check Need_i <= Work; when a process finishes, release its resources: Work = Work + Allocation_i. System is safe with sequence <P1, P0, P2>.",
      confidence: 55,
      marking_points: [
        { point: "Need Matrix = Max - Allocation", available: 3, awarded: 3, status: "correct", reason: "Correctly computed for P0 and P1." },
        { point: "Work vector update on completion", available: 3, awarded: 1, status: "partial", reason: "Subtracted Allocation instead of adding." },
        { point: "Final safe sequence", available: 2, awarded: 0, status: "missing", reason: "Did not reach <P1, P0, P2>." },
      ],
      errors: [
        {
          type: "calculation",
          what_went_wrong: "Used Work = Work - Allocation instead of Work = Work + Allocation after P1.",
          correct_step: "Work = (3,2) + (2,1) = (5,3).",
          how_to_fix: ["Remember a finished process RELEASES resources back to Work.", "Always add Allocation_i to Work."],
          marks_lost: 4,
        },
      ],
    },
    {
      q_no: "4",
      question_text:
        "Explain Virtual Memory Paging and how TLB reduces effective memory access time.",
      topic: "Virtual Memory & Paging",
      max_marks: 6,
      awarded: 2,
      verdict: "incorrect",
      mistake_type: "conceptual",
      effort_to_fix: "hard",
      evidence:
        "Stated 'Paging stores pages inside CPU registers and TLB is a secondary disk cache.'",
      mistakes: [
        "Confused RAM page frames with CPU registers.",
        "Described TLB as secondary storage instead of a fast associative hardware cache for page table entries.",
      ],
      missing_points: [
        "Logical-to-physical address translation via Page Table",
        "Effective Access Time (EMAT) formula with TLB hit ratio",
      ],
      calculation_errors: [],
      explanation:
        "You earned 2 marks for noting that paging avoids contiguous allocation, but core definitions of page frames and TLB were incorrect.",
      correct_answer:
        "Paging divides logical memory into pages and physical RAM into frames mapped by a page table. The TLB is a high-speed hardware cache storing recent page-table entries to avoid two RAM accesses on a hit.",
      confidence: 88,
    },
  ],
};

export const DEMO_TOPIC_LESSONS = {
  "Operating System Deadlock": {
    title: "Operating System Deadlock & Coffman Conditions",
    simple_explanation:
      "Deadlock happens when processes hold one resource while waiting forever for another held by a peer—like two autos stuck face-to-face in a narrow lane.",
    key_points: [
      "Deadlock is permanent blocking unless the OS intervenes.",
      "All 4 Coffman conditions must hold simultaneously for deadlock.",
      "Breaking even one Coffman condition prevents deadlock.",
    ],
    definitions: [
      {
        term: "Mutual Exclusion",
        definition: "Only one process can use a non-shareable resource at a time.",
      },
      {
        term: "No Preemption",
        definition:
          "Resources cannot be forcibly taken away; a process must release them voluntarily.",
      },
    ],
    formulas: [],
    worked_example: {
      problem:
        "Process P1 holds Printer and wants Scanner; P2 holds Scanner and wants Printer. Is this a deadlock?",
      steps: [
        "Check Mutual Exclusion: Printer and Scanner are non-shareable (True).",
        "Check Hold & Wait: Both hold one device and wait for the other (True).",
        "Check No Preemption: OS does not snatch devices mid-job (True).",
        "Check Circular Wait: P1 -> Scanner -> P2 -> Printer -> P1 forms a cycle (True).",
      ],
      answer: "Yes, all 4 conditions hold, so the system is in Deadlock.",
    },
    common_mistakes: [
      "Forgetting No Preemption when listing the 4 Coffman conditions.",
      "Confusing Deadlock with Starvation (where a low-priority process merely waits a long time).",
    ],
    exam_tips: [
      "Always write 'all four conditions must hold simultaneously' for full marks.",
      "Draw a quick 2-node Resource Allocation Graph cycle to impress the examiner.",
    ],
  },
};
