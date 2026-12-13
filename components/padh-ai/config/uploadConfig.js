const DEFAULT_MAX_UPLOAD_MB = 1024; // 1 GB

function parseMaxUploadMb(rawValue) {
  const parsed = Number(rawValue);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return DEFAULT_MAX_UPLOAD_MB;
}

export const MAX_UPLOAD_MB = parseMaxUploadMb(
  process.env.NEXT_PUBLIC_MAX_UPLOAD_MB
);
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export function formatUploadLimitLabel(mb = MAX_UPLOAD_MB) {
  if (mb >= 1024 && mb % 1024 === 0) {
    return `${mb / 1024} GB / ${mb} MB`;
  }
  return `${mb} MB`;
}

export const MAX_UPLOAD_LABEL = formatUploadLimitLabel(MAX_UPLOAD_MB);

/**
 * Validates that a selected/dropped File does not exceed MAX_UPLOAD_BYTES.
 * Returns { ok, errorMessage } with a clear human-readable size comparison.
 */
export function validateUploadFileSize(file) {
  if (!file || typeof file.size !== 'number') {
    return { ok: true, errorMessage: '' };
  }
  if (file.size <= MAX_UPLOAD_BYTES) {
    return { ok: true, errorMessage: '' };
  }
  const actualMb = (file.size / (1024 * 1024)).toFixed(1);
  return {
    ok: false,
    errorMessage: `File "${file.name || 'selected file'}" is ${actualMb} MB, which exceeds the maximum allowed upload size of ${MAX_UPLOAD_LABEL}.`,
  };
}
