const MAX_IMAGE_DIM = 1400;
const JPEG_QUALITY = 0.82;
const MAX_RAW_PDF_BYTES = 3.5 * 1024 * 1024;

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () =>
      reject(new Error(`Failed to read file: ${file?.name || "unknown"}`));
    reader.readAsDataURL(file);
  });
}

function resizeImageToJpeg(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode image file."));
      img.onload = () => {
        const scale = Math.min(
          1,
          MAX_IMAGE_DIM / Math.max(img.width || 1, img.height || 1)
        );
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({
            name: file.name,
            mimeType: file.type || "image/jpeg",
            data: String(reader.result || ""),
          });
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const jpegDataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
        resolve({
          name: file.name,
          mimeType: "image/jpeg",
          data: jpegDataUrl,
        });
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

async function renderLargePdfToCompressedImages(file, maxPages = 8) {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const url = URL.createObjectURL(file);
  try {
    const doc = await pdfjsLib.getDocument({
      url,
      disableAutoFetch: true,
      rangeChunkSize: 262144,
    }).promise;

    const count = Math.min(maxPages, doc.numPages || 0);
    const pages = [];
    for (let i = 1; i <= count; i += 1) {
      const page = await doc.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(
        2,
        MAX_IMAGE_DIM / Math.max(baseViewport.width || 1, baseViewport.height || 1)
      );
      const viewport = page.getViewport({ scale: Math.max(0.8, scale) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        pages.push({
          name: `${file.name} (p.${i})`,
          mimeType: "image/jpeg",
          data: canvas.toDataURL("image/jpeg", JPEG_QUALITY),
        });
      }
      page.cleanup?.();
    }
    return pages;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepareUploadedDocument(file) {
  if (!file) return null;
  const lowerName = String(file.name || "").toLowerCase();
  if (file.type === "application/pdf" || lowerName.endsWith(".pdf")) {
    if (file.size <= MAX_RAW_PDF_BYTES) {
      const data = await readFileAsDataUrl(file);
      return {
        name: file.name,
        mimeType: "application/pdf",
        data,
      };
    }
    const pages = await renderLargePdfToCompressedImages(file, 8);
    if (!pages.length) {
      throw new Error("Could not render pages from large PDF.");
    }
    return {
      name: file.name,
      mimeType: pages[0].mimeType,
      data: pages[0].data,
      extraPages: pages,
    };
  }
  if (
    file.type.startsWith("image/") ||
    /\.(png|jpe?g|webp)$/i.test(lowerName)
  ) {
    return resizeImageToJpeg(file);
  }
  throw new Error("Only PDF, PNG, JPG, JPEG, or WEBP files are supported.");
}

export function buildEvaluationHtmlReport(result, effectiveMarks, totalScore) {
  const escapeHtml = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const rows = (result.questions || [])
    .map((q, idx) => {
      const mark = effectiveMarks[idx] ?? q.awarded;
      const items = [
        ...(q.mistakes || []),
        ...(q.missing_points || []),
        ...(q.calculation_errors || []),
      ]
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("");

      return `
        <div style="margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid #e5e7eb;">
          <h3 style="margin:0 0 6px;">Q${escapeHtml(q.q_no)} — ${escapeHtml(
        q.topic
      )} (${mark}/${q.max_marks})</h3>
          <p style="margin:4px 0;"><strong>Why:</strong> ${escapeHtml(
            q.explanation
          )}</p>
          ${items ? `<ul style="margin:6px 0 8px 20px;">${items}</ul>` : ""}
          <p style="margin:4px 0;"><strong>Correct Answer:</strong> ${escapeHtml(
            q.correct_answer
          )}</p>
        </div>
      `;
    })
    .join("");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>PadhAI EvalAI Report - ${escapeHtml(result.subject)}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;max-width:820px;margin:32px auto;padding:0 20px;color:#1c1917;line-height:1.5;">
  <h1 style="margin-bottom:4px;">${escapeHtml(
    result.subject || "Evaluation Report"
  )} — ${totalScore}/${result.total_marks}</h1>
  <p style="color:#57534e;margin-top:0;">Generated by PadhAI × EvalAI (Estimated Marks)</p>
  <p>${escapeHtml(result.overall_feedback)}</p>
  <p><strong>Presentation &amp; Handwriting:</strong> ${escapeHtml(
    result.presentation_feedback
  )}</p>
  <hr style="margin:20px 0;border:none;border-top:1px solid #d6d3d1;" />
  ${rows}
</body>
</html>`;
}
