import { GoogleGenAI } from "@google/genai";

const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
];
let cachedWorkingModel = null;

export function getLanguageRule(language) {
  if (language === "English") {
    return "Respond in clear, standard English only. Do not use Hindi or any other language, and do not use Roman-script Hindi (Hinglish). Use exam-standard terminology and simple sentences.";
  }
  return "";
}

export function getGeminiClient() {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
    ""
  ).trim();
  if (
    !apiKey ||
    apiKey === "your_key_here" ||
    apiKey === "your_gemini_api_key_here"
  ) {
    const err = new Error(
      "Missing GEMINI_API_KEY / NEXT_PUBLIC_GEMINI_API_KEY. Add a valid key to .env.local and restart the server."
    );
    err.statusCode = 400;
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

export function filePayloadToInlinePart(file) {
  if (!file || typeof file.data !== "string") return null;
  const mimeType = file.mimeType || "image/jpeg";
  const cleanBase64 = file.data.replace(/^data:[^;]+;base64,/, "");
  return {
    inlineData: {
      data: cleanBase64,
      mimeType,
    },
  };
}

function stripJsonFences(text) {
  return String(text || "")
    .replace(/^```(?:json)?/im, "")
    .replace(/```$/im, "")
    .trim();
}

function isRetryableModelError(err) {
  const status = err?.status || err?.statusCode || err?.code || err?.response?.status;
  if (status === 404 || status === 429 || status === 503) {
    return true;
  }
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg.includes("404") ||
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("not found") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota") ||
    msg.includes("overloaded") ||
    msg.includes("unavailable") ||
    msg.includes("high demand")
  );
}

function getOrderedCandidates(customCandidates) {
  if (Array.isArray(customCandidates) && customCandidates.length > 0) {
    return customCandidates;
  }
  return cachedWorkingModel && MODEL_CANDIDATES.includes(cachedWorkingModel)
    ? [
        cachedWorkingModel,
        ...MODEL_CANDIDATES.filter((m) => m !== cachedWorkingModel),
      ]
    : MODEL_CANDIDATES;
}

export async function generateWithModelFallback(
  ai,
  { parts, contents, config = {}, modelCandidates }
) {
  const candidates = getOrderedCandidates(modelCandidates);
  const payloadContents =
    Array.isArray(contents) && contents.length > 0
      ? contents
      : [{ role: "user", parts }];

  let lastError;
  for (const model of candidates) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: payloadContents,
        config,
      });
      cachedWorkingModel = model;
      return response;
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
      if (cachedWorkingModel === model) {
        cachedWorkingModel = null;
      }
    }
  }
  throw lastError;
}

export async function generateStreamWithModelFallback(
  ai,
  { parts, contents, config = {} }
) {
  const candidates = getOrderedCandidates();
  const payloadContents =
    Array.isArray(contents) && contents.length > 0
      ? contents
      : [{ role: "user", parts }];

  let lastError;
  for (const model of candidates) {
    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents: payloadContents,
        config,
      });
      cachedWorkingModel = model;
      return stream;
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
      if (cachedWorkingModel === model) {
        cachedWorkingModel = null;
      }
    }
  }
  throw lastError;
}

export async function generateStructuredJson(
  ai,
  { parts, responseSchema, temperature = 0.4, tries = 3, modelCandidates }
) {
  let lastError;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      const response = await generateWithModelFallback(ai, {
        parts,
        modelCandidates,
        config: {
          responseMimeType: "application/json",
          responseSchema,
          temperature,
        },
      });
      const rawText = response?.text;
      if (!rawText) {
        throw new Error("Empty response received from Gemini.");
      }
      return JSON.parse(stripJsonFences(rawText));
    } catch (err) {
      lastError = err;
      const isJsonError = err instanceof SyntaxError;
      if (!isJsonError && attempt === 0 && err?.status && err.status < 500) {
        throw err;
      }
    }
  }
  throw lastError || new Error("Failed to parse structured JSON from Gemini.");
}

export async function generatePlainText(
  ai,
  { parts, temperature = 0.5, modelCandidates }
) {
  const response = await generateWithModelFallback(ai, {
    parts,
    modelCandidates,
    config: { temperature },
  });
  return String(response?.text || "").trim();
}
