'use client';

import * as pdfjsLib from 'pdfjs-dist';
import { validateUploadFileSize } from '../config/uploadConfig';

if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

const INTRO_PAGES_COUNT = 12;
const LARGE_PDF_THRESHOLD = 30;
const BATCH_SIZE = 10;
const MAX_TOPIC_CHARS = 35000;
const MAX_SCANNED_FALLBACK_PAGES = 3;
const MIN_TEXT_THRESHOLD_CHARS = 40;

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'what',
  'how',
  'why',
  'when',
  'where',
  'which',
  'explain',
  'solve',
  'chapter',
  'unit',
  'section',
  'topic',
  'page',
  'pages',
  'question',
  'problem',
  'all',
  'about',
  'into',
  'using',
  'analogy',
  'summary',
  'full',
  'key',
  'formulas',
  'derivations',
]);

function yieldToMainThread() {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

/**
 * Reconstructs page text while preserving line breaks and section headings
 * by inspecting PDF item Y-coordinates and end-of-line markers.
 */
function formatPageItems(items) {
  const lines = [];
  let currentLine = '';
  let lastY = null;

  for (const item of items) {
    if (!('str' in item)) continue;
    const str = item.str;
    const y = Array.isArray(item.transform) ? item.transform[5] : null;

    if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
      const trimmed = currentLine.trim();
      if (trimmed) lines.push(trimmed);
      currentLine = str;
    } else {
      currentLine +=
        (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')
          ? ' '
          : '') + str;
    }

    if (item.hasEOL) {
      const trimmed = currentLine.trim();
      if (trimmed) lines.push(trimmed);
      currentLine = '';
      lastY = null;
    } else if (y !== null) {
      lastY = y;
    }
  }

  const tail = currentLine.trim();
  if (tail) lines.push(tail);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Resolves native PDF bookmarks/outline into flat entries with page numbers.
 */
async function extractOutlineEntries(pdf) {
  let rawOutline = null;
  try {
    rawOutline = await pdf.getOutline();
  } catch {
    return [];
  }
  if (!Array.isArray(rawOutline) || rawOutline.length === 0) {
    return [];
  }

  const flattened = [];
  const walk = async (items, level = 0) => {
    for (const item of items) {
      if (flattened.length >= 120) return;
      let pageNum = null;
      try {
        let dest = item.dest;
        if (typeof dest === 'string') {
          dest = await pdf.getDestination(dest);
        }
        if (Array.isArray(dest) && dest[0]) {
          const pageIndex = await pdf.getPageIndex(dest[0]);
          if (Number.isInteger(pageIndex) && pageIndex >= 0) {
            pageNum = pageIndex + 1;
          }
        }
      } catch {
        pageNum = null;
      }

      const title = String(item.title || '').replace(/\s+/g, ' ').trim();
      if (title) {
        flattened.push({ title, pageNum, level });
      }
      if (Array.isArray(item.items) && item.items.length > 0) {
        await walk(item.items, level + 1);
      }
    }
  };

  await walk(rawOutline, 0);
  return flattened;
}

function buildIndexPreviewText(pagesMap, totalPages, outline) {
  const sections = [];
  let runningLen = 0;

  if (outline.length > 0) {
    const outlineLines = outline
      .slice(0, 80)
      .map((entry) => {
        const indent = entry.level > 0 ? '  '.repeat(Math.min(entry.level, 2)) : '';
        return `${indent}- ${entry.title}${entry.pageNum ? ` (Page ${entry.pageNum})` : ''}`;
      })
      .join('\n');
    const outlineBlock = `[Document Outline / Bookmarks — ${totalPages} Total Pages]\n${outlineLines}`;
    sections.push(outlineBlock);
    runningLen += outlineBlock.length + 2;
  }

  const introBudget = Math.min(22000, MAX_TOPIC_CHARS - runningLen);
  const introEnd = Math.min(totalPages, INTRO_PAGES_COUNT);
  for (let p = 1; p <= introEnd; p++) {
    const pageText = pagesMap[p];
    if (!pageText) continue;
    const remaining =
      introBudget - (runningLen - (outline.length > 0 ? sections[0].length + 2 : 0));
    if (remaining <= 160) break;
    const slice =
      pageText.length > remaining ? `${pageText.slice(0, remaining - 3)}...` : pageText;
    const block = `[Page ${p}]\n${slice}`;
    sections.push(block);
    runningLen += block.length + 2;
  }

  // For multi-chapter books > 12 pages, add compact section headings across remaining pages
  if (totalPages > introEnd && runningLen < MAX_TOPIC_CHARS - 400) {
    const remainingPages = totalPages - introEnd;
    const stride = remainingPages > 160 ? Math.ceil(remainingPages / 120) : 1;
    const headingSamples = [];

    for (let p = introEnd + 1; p <= totalPages; p += stride) {
      const pageText = pagesMap[p];
      if (!pageText) continue;
      const previewLines = pageText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 2)
        .join(' | ')
        .slice(0, 140);
      if (!previewLines) continue;
      const line = `[Page ${p}] ${previewLines}`;
      if (runningLen + line.length + 2 > MAX_TOPIC_CHARS) break;
      headingSamples.push(line);
      runningLen += line.length + 2;
    }

    if (headingSamples.length > 0) {
      sections.push(`[Later Page Headings Index]\n${headingSamples.join('\n')}`);
    }
  }

  return sections.join('\n\n').slice(0, MAX_TOPIC_CHARS);
}

/**
 * Streams a PDF of any file size using URL.createObjectURL + range chunking,
 * checks native PDF bookmarks/outline + first 12 intro pages, and indexes all
 * pages into a lightweight `pagesMap` in non-blocking 10-page batches.
 * Falls back to rendering the first 3 pages as PNGs when extracted text < 40 chars.
 */
export async function extractPdfIndex(file, onProgress) {
  if (!file) {
    throw new Error('Please select a PDF file first.');
  }

  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error('Invalid file type. Please upload a valid .pdf file.');
  }

  const sizeCheck = validateUploadFileSize(file);
  if (!sizeCheck.ok) {
    throw new Error(sizeCheck.errorMessage);
  }

  if (typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }

  const blobUrl = URL.createObjectURL(file);
  let pdf = null;

  try {
    const loadingTask = pdfjsLib.getDocument({
      url: blobUrl,
      disableAutoFetch: true,
      disableStream: false,
      rangeChunkSize: 262144,
    });
    pdf = await loadingTask.promise;

    const totalPages = pdf.numPages;
    const outline = await extractOutlineEntries(pdf);
    const pagesMap = {};
    let totalChars = 0;

    onProgress?.({
      pct: 0,
      currentPage: 0,
      totalPages,
      stage: 'indexing',
    });

    const processPage = async (pageNum) => {
      const page = await pdf.getPage(pageNum);
      try {
        const content = await page.getTextContent();
        const formattedText = formatPageItems(content.items);
        if (formattedText) {
          pagesMap[pageNum] = formattedText;
          totalChars += formattedText.length;
        }
      } finally {
        page.cleanup?.();
      }
    };

    // Pass 1: Read first 12 pages immediately (TOC / intro)
    const firstPassLimit = Math.min(totalPages, INTRO_PAGES_COUNT);
    for (let pageNum = 1; pageNum <= firstPassLimit; pageNum++) {
      await processPage(pageNum);
      onProgress?.({
        pct: Math.round((pageNum / totalPages) * 100),
        currentPage: pageNum,
        totalPages,
        stage: 'indexing',
      });
    }

    // Pass 2: Remaining pages — non-blocking 10-page batches when > 30 pages
    const useBatchYield = totalPages > LARGE_PDF_THRESHOLD;
    for (let start = firstPassLimit + 1; start <= totalPages; start += BATCH_SIZE) {
      const end = Math.min(totalPages, start + BATCH_SIZE - 1);
      for (let pageNum = start; pageNum <= end; pageNum++) {
        await processPage(pageNum);
        if (pageNum === end || pageNum % 5 === 0 || pageNum === totalPages) {
          onProgress?.({
            pct: Math.round((pageNum / totalPages) * 100),
            currentPage: pageNum,
            totalPages,
            stage: 'indexing',
          });
        }
      }
      if (useBatchYield && end < totalPages) {
        await yieldToMainThread();
      }
    }

    const combinedText = Object.values(pagesMap).join('\n').trim();

    // Scanned / image-based PDF fallback when extractedText.trim().length < 40
    if (combinedText.length < MIN_TEXT_THRESHOLD_CHARS) {
      const pagesToRender = Math.min(totalPages, MAX_SCANNED_FALLBACK_PAGES);
      const pageImages = [];

      for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
        const page = await pdf.getPage(pageNum);
        try {
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);

          const canvasContext = canvas.getContext('2d');
          if (!canvasContext) {
            throw new Error('Could not initialize offscreen canvas context for scanned PDF.');
          }

          await page.render({ canvasContext, viewport }).promise;
          const dataUrl = canvas.toDataURL('image/png');
          const base64Data = dataUrl.split(',')[1];
          if (base64Data) {
            pageImages.push({
              pageNum,
              base64Data,
              mimeType: 'image/png',
            });
          }
        } finally {
          page.cleanup?.();
        }
      }

      if (pageImages.length === 0) {
        throw new Error(
          'Could not extract text or render pages from this PDF. Please verify the file is not encrypted or corrupted.'
        );
      }

      return {
        fileName: file.name,
        fileSizeBytes: file.size,
        totalPages,
        totalChars,
        pagesExtracted: pageImages.length,
        pagesMap,
        outline,
        text:
          combinedText ||
          `[Scanned PDF: ${pageImages.length} of ${totalPages} pages rendered as PNGs for multimodal Gemini reading]`,
        pageImages,
        isScanned: true,
      };
    }

    const indexPreviewText = buildIndexPreviewText(pagesMap, totalPages, outline);

    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      totalPages,
      totalChars,
      pagesExtracted: totalPages,
      pagesMap,
      outline,
      text: indexPreviewText,
      pageImages: [],
      isScanned: false,
    };
  } catch (err) {
    throw new Error(
      err?.message
        ? `PDF extraction failed: ${err.message}`
        : 'Failed to read PDF file. Check worker loading or ensure the PDF is not password-protected.'
    );
  } finally {
    if (pdf && typeof pdf.destroy === 'function') {
      await pdf.destroy().catch(() => {});
    }
    URL.revokeObjectURL(blobUrl);
  }
}

/**
 * Backwards-compatible alias calling the stream-based `extractPdfIndex`.
 */
export async function extractTextFromPdf(file, onProgress) {
  return extractPdfIndex(file, onProgress);
}

function parseExplicitPageRange(text, totalPages) {
  const matches = [
    ...String(text || '').matchAll(
      /\b(?:pages?|pp\.?|pg\.?)\s*(\d+)(?:\s*(?:-|–|—|to)\s*(\d+))?/gi
    ),
  ];
  if (matches.length === 0) return null;

  const ranges = [];
  for (const m of matches) {
    const start = Math.max(1, Number(m[1]));
    const rawEnd = m[2] ? Number(m[2]) : start;
    const end = Math.min(totalPages || rawEnd, Math.max(start, rawEnd));
    if (start <= (totalPages || start)) {
      ranges.push([start, end]);
    }
  }
  return ranges.length > 0 ? ranges : null;
}

function tokenizeKeywords(text) {
  const rawTokens = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const tokens = [];
  for (const w of rawTokens) {
    if (STOP_WORDS.has(w)) continue;
    // Keep question numbers like q1, q2, q3 and 2+ char alphanumeric identifiers with digits
    if (w.length >= 3 || (/\d/.test(w) && w.length >= 2)) {
      tokens.push(w);
    }
    const qMatch = w.match(/^q(\d+)$/);
    if (qMatch) {
      tokens.push(`question ${qMatch[1]}`, `q.${qMatch[1]}`, `${qMatch[1]}.`);
    }
  }
  return [...new Set(tokens)];
}

function findOutlinePageWindow(outline, queryText, totalPages) {
  if (!Array.isArray(outline) || outline.length === 0 || !queryText) return null;

  const chapterMatch = String(queryText).match(/\b(?:chapter|unit|module|part)\s*(\d+)\b/i);
  const queryKeywords = tokenizeKeywords(queryText);

  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < outline.length; i++) {
    const entry = outline[i];
    if (!entry.pageNum) continue;
    const titleLower = entry.title.toLowerCase();
    let score = 0;

    if (chapterMatch) {
      const chRegex = new RegExp(`\\b(?:chapter|unit|module|part)?\\s*${chapterMatch[1]}\\b`, 'i');
      if (chRegex.test(entry.title)) {
        score += 10;
      }
    }

    for (const kw of queryKeywords) {
      if (titleLower.includes(kw)) score += 3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx === -1 || bestScore === 0) return null;

  const startPage = outline[bestIdx].pageNum;
  let endPage = Math.min(totalPages, startPage + 18);

  for (let j = bestIdx + 1; j < outline.length; j++) {
    if (outline[j].pageNum && outline[j].pageNum > startPage) {
      endPage = Math.min(endPage, outline[j].pageNum - 1);
      break;
    }
  }

  return [startPage, Math.max(startPage, endPage)];
}

/**
 * Slices only the relevant page range from `pagesMap` (capped at ~35,000 chars)
 * for a clicked syllabus topic or custom prompt (e.g., "Explain pages 140-155"
 * or "Solve Q3" or "Explain Chapter 2").
 */
export function extractPagesForTopic(pdfData, options = {}) {
  if (!pdfData) return '';

  const pagesMap =
    pdfData.pagesMap || (typeof pdfData === 'object' && !pdfData.text ? pdfData : {});
  const outline = Array.isArray(pdfData.outline) ? pdfData.outline : [];
  const pageNumbers = Object.keys(pagesMap)
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);

  if (pageNumbers.length === 0) {
    return String(pdfData.text || '').slice(0, options.maxChars || MAX_TOPIC_CHARS);
  }

  const totalPages = pdfData.totalPages || pageNumbers[pageNumbers.length - 1];
  const {
    pageRange = '',
    topicTitle = '',
    shortSummary = '',
    customPrompt = '',
    maxChars = MAX_TOPIC_CHARS,
  } = options;

  const selectedPages = new Set();

  // 1. Explicit page numbers in custom prompt (highest priority)
  const promptPageRanges = parseExplicitPageRange(customPrompt, totalPages);
  if (promptPageRanges) {
    for (const [start, end] of promptPageRanges) {
      for (let p = start; p <= end; p++) {
        if (pagesMap[p]) selectedPages.add(p);
      }
    }
  }

  // 2. Chapter / outline match from custom prompt
  if (selectedPages.size === 0 && customPrompt) {
    const outlineWindow = findOutlinePageWindow(outline, customPrompt, totalPages);
    if (outlineWindow) {
      for (let p = outlineWindow[0]; p <= outlineWindow[1]; p++) {
        if (pagesMap[p]) selectedPages.add(p);
      }
    }
  }

  // 3. Topic's syllabus `pageRange` (e.g. "Pages 140-155" or "Page 140")
  if (selectedPages.size === 0 && pageRange) {
    const topicRanges = parseExplicitPageRange(pageRange, totalPages);
    if (topicRanges) {
      for (const [start, end] of topicRanges) {
        const paddedEnd = start === end ? Math.min(totalPages, end + 2) : end;
        for (let p = start; p <= paddedEnd; p++) {
          if (pagesMap[p]) selectedPages.add(p);
        }
      }
    }
  }

  // 4. Outline match from topicTitle
  if (selectedPages.size === 0 && topicTitle) {
    const outlineWindow = findOutlinePageWindow(outline, topicTitle, totalPages);
    if (outlineWindow) {
      for (let p = outlineWindow[0]; p <= outlineWindow[1]; p++) {
        if (pagesMap[p]) selectedPages.add(p);
      }
    }
  }

  // 5. Keyword search across `pagesMap`
  if (selectedPages.size === 0) {
    const keywords = tokenizeKeywords(`${customPrompt} ${topicTitle} ${shortSummary}`);
    if (keywords.length > 0) {
      const scored = [];
      for (const p of pageNumbers) {
        const lower = pagesMap[p].toLowerCase();
        const headerSlice = lower.slice(0, 300);
        let score = 0;
        for (const kw of keywords) {
          if (headerSlice.includes(kw)) score += 3;
          else if (lower.includes(kw)) score += 1;
        }
        if (score > 0) scored.push({ pageNum: p, score });
      }
      scored.sort((a, b) => b.score - a.score || a.pageNum - b.pageNum);
      for (const item of scored.slice(0, 12)) {
        selectedPages.add(item.pageNum);
      }
    }
  }

  // 6. Default fallback: intro / sampled pages up to maxChars
  if (selectedPages.size === 0) {
    for (const p of pageNumbers.slice(0, INTRO_PAGES_COUNT)) {
      selectedPages.add(p);
    }
  }

  const orderedPages = [...selectedPages].sort((a, b) => a - b);
  const chunks = [];
  let runningLen = 0;

  for (const p of orderedPages) {
    const content = pagesMap[p];
    if (!content) continue;
    const header = `[Page ${p}]\n`;
    const remaining = maxChars - runningLen;
    if (remaining <= header.length + 80) break;

    const maxBodyLen = remaining - header.length - 2;
    const body =
      content.length > maxBodyLen
        ? `${content.slice(0, Math.max(0, maxBodyLen - 3))}...`
        : content;
    const block = `${header}${body}`;
    chunks.push(block);
    runningLen += block.length + 2;
  }

  return chunks.join('\n\n').slice(0, maxChars);
}
