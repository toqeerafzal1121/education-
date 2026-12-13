import { NextResponse } from "next/server";
import {
  getGeminiClient,
  getLanguageRule,
  filePayloadToInlinePart,
  generateWithModelFallback,
  generateStreamWithModelFallback,
} from "@/lib/gemini";

const DISTRESS_PATTERN =
  /\b(suicide|kill myself|end my life|self[- ]?harm|want to die|don't want to live|hurt myself|give up on life)\b/i;

function buildMultiTurnContents(history, latestMessage, attachedPdf) {
  const rawTurns = Array.isArray(history) ? history.slice(-20) : [];
  const normalized = [];

  for (const item of rawTurns) {
    if (!item || item.isFallback) continue;
    const text = String(item.content ?? item.text ?? "").trim();
    if (!text) continue;
    const role =
      item.role === "assistant" || item.role === "model" ? "model" : "user";

    // Gemini multi-turn history must begin with a user turn
    if (normalized.length === 0 && role === "model") {
      continue;
    }

    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text += `\n\n${text}`;
    } else {
      normalized.push({ role, parts: [{ text }] });
    }
  }

  const latestParts = [];
  if (attachedPdf) {
    const pdfPart = filePayloadToInlinePart(attachedPdf);
    if (pdfPart) latestParts.push(pdfPart);
  }
  latestParts.push({ text: latestMessage });

  const lastTurn = normalized[normalized.length - 1];
  const lastText = lastTurn?.parts?.[0]?.text?.trim();
  if (lastTurn && lastTurn.role === "user" && lastText === latestMessage) {
    // Replace duplicate trailing user turn with full latestParts (including PDF if any)
    lastTurn.parts = latestParts;
  } else if (lastTurn && lastTurn.role === "user") {
    lastTurn.parts.push(...latestParts);
  } else {
    normalized.push({ role: "user", parts: latestParts });
  }

  return normalized;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      message = "",
      language = "English",
      mode = "buddy",
      mood = "",
      isVoiceCall = false,
      history = [],
      activityContext = null,
      attachedPdf = null,
      stream = true,
    } = body || {};
    const trimmed = String(message || "").trim();

    if (!trimmed) {
      return NextResponse.json(
        { error: "Please enter a message." },
        { status: 400 }
      );
    }

    if (DISTRESS_PATTERN.test(trimmed)) {
      return NextResponse.json({
        safetyTriggered: true,
        reply:
          "I'm really glad you reached out, and I care about your safety. Please know you don't have to carry this alone—please talk to someone who can truly help right now. You can call Tele-MANAS at 14416 (free, 24/7, confidential across India) or reach out to a trusted family member, friend, or campus counselor.",
      });
    }

    const ai = getGeminiClient();
    const englishRule = getLanguageRule(language);
    const contextBlock = activityContext
      ? `\nSTUDENT ACTIVITY SNAPSHOT:\n${JSON.stringify(activityContext)}\nUse their real name, exam, scores, or weak topics naturally when helpful.`
      : "";

    const studentName = activityContext?.studentName || "the student";
    const isRoastMode = mode === "roast" || mood === "roast";
    const moodNote = mood
      ? `\nCURRENT STUDENT VIBE: "${mood}". Tailor your humor and energy directly to this mood.`
      : "";
    const voiceCallNote = isVoiceCall
      ? `\nLIVE VOICE CALL ACTIVE: Speak in natural, warm, rhythmic spoken sentences (use commas and em-dashes for gentle pauses, NO markdown bullets, NO hashtags, NO emojis). Keep this spoken reply strictly 45–70 words so the conversation feels personal, soothing, and effortless.`
      : "";

    const modeInstruction =
      mode === "study"
        ? `You are PadhAI Study Tutor — an expert, witty academic mentor helping ${studentName} master their exam. Give clear, accurate, step-by-step explanations, formulas, short notes, or practice questions. End with a short 1-line check-in question to keep them engaged.`
        : mode === "normal"
        ? `You are PadhAI Assistant — a sharp, helpful, friendly AI assistant helping ${studentName}. Keep answers clear, conversational, and end with a quick helpful follow-up question.`
        : `You are ${
            activityContext?.studentName
              ? `${activityContext.studentName}'s`
              : "the student's"
          } warm, calming, playfully cheesy, witty college senior & study buddy (NOT a therapist, NOT robotic, and NEVER preachy).
${isRoastMode ? "ROAST / HYPE MODE ACTIVE: Turn up the playful sibling-level roast lovingly to snap them out of scrolling, while keeping it warm and encouraging." : ""}
BUDDY MODE 3-STEP RHYTHM (CRITICAL):
1. STEP 1 — EMPATHY & GROUNDING: If the student shares exam fear, burnout, family pressure, or self-doubt, acknowledge their feelings warmly and calmly first—never dismiss their stress or jump straight into a lecture.
2. STEP 2 — LIGHT, CHEESY & WITTY CHEER-UP: Drop a warm, lighthearted, slightly cheesy encouragement or relatable college joke (e.g., textbook starring contests, cold coffee survival, or brain buffering like slow hostel Wi-Fi) to break the tension and make them smile.
3. STEP 3 — ONE TINY ACTION + CARING QUESTION: Suggest just ONE tiny, doable 5-minute step (e.g., a 30-second breathing reset or picking one easy topic) and end with a gentle, caring follow-up question so they feel heard and keep talking.
LENGTH: Keep replies concise (45–70 words for voice/emotional check-ins, under ~90 words for banter) unless explicitly asked for full notes, schedules, or practice banks.`;

    const languageInstruction =
      englishRule ||
      `Respond in natural, conversational ${language} with witty senior energy while keeping technical terms clear.`;

    const chipsInstruction = `
DYNAMIC QUICK-REPLY CHIPS (REQUIRED):
At the very end of your response, on its own final line, output 2–3 short, witty, conversation-specific quick-reply options the student might click next, formatted EXACTLY like:
[CHIPS: "option 1" | "option 2" | "option 3"]
Make each chip under 9 words and directly tailored to your follow-up question or topic.`;

    const systemInstruction = `${modeInstruction}
${languageInstruction}
Remember the entire conversation history (inside jokes, previous numbers/chapters mentioned, attached PDFs, and exam context) across turns.${moodNote}${voiceCallNote}${contextBlock}
Format the body cleanly in Markdown when helpful (bold key terms, crisp numbered steps) — unless LIVE VOICE CALL ACTIVE, in which case output pure natural spoken prose.${chipsInstruction}`;

    const contents = buildMultiTurnContents(history, trimmed, attachedPdf);

    if (!stream) {
      const response = await generateWithModelFallback(ai, {
        contents,
        config: { systemInstruction, temperature: 0.8 },
      });
      return NextResponse.json({
        safetyTriggered: false,
        reply: response.text || "",
      });
    }

    const streamResult = await generateStreamWithModelFallback(ai, {
      contents,
      config: { systemInstruction, temperature: 0.8 },
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamResult) {
            const text = chunk?.text || "";
            if (text) {
              controller.enqueue(encoder.encode(text));
            }
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    console.error("Error in /api/buddy:", error);
    return NextResponse.json(
      { error: "Buddy is taking a quick breather right now. Please try again." },
      { status: error?.statusCode || 500 }
    );
  }
}
