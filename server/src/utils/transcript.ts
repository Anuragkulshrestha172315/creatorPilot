import { AppError } from './AppError.js';

export const MAX_TRANSCRIPT_CHARACTERS = 200_000;

export type TranscriptFormat = 'text' | 'srt';

export function validateTranscriptText(text: unknown): asserts text is string {
  if (typeof text !== 'string') {
    throw new AppError(400, 'Transcript text is required.', [
      { field: 'text', message: 'Enter transcript text.' },
    ]);
  }
  if (text.length > MAX_TRANSCRIPT_CHARACTERS) {
    throw new AppError(400, 'Transcript must be 200,000 characters or fewer.', [
      { field: 'text', message: 'Transcript must be 200,000 characters or fewer.' },
    ]);
  }
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/u.test(text)) {
    throw new AppError(400, 'Transcript must contain plain text, not binary content.', [
      { field: 'text', message: 'Upload a plain-text .txt or .srt file.' },
    ]);
  }
  if (!text.trim()) {
    throw new AppError(400, 'Transcript text cannot be empty.', [
      { field: 'text', message: 'Enter transcript text.' },
    ]);
  }
}

const srtCueNumberPattern = /^\s*\d+\s*$/u;
const srtTimestampPattern =
  /^\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s+-->\s+\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}(?:\s+.*?)?\s*$/u;
const timestampOnlyPattern =
  /^\s*(?:(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[,.]\d{1,3})?)(?:\s+-->\s+(?:(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[,.]\d{1,3})?))?\s*$/u;

export const normalizeTranscriptText = (text: string, format: TranscriptFormat): string => {
  const lines = text.replace(/\r\n?/gu, '\n').split('\n');
  const cleanedLines: string[] = [];

  for (const line of lines) {
    if (format === 'srt' && (srtCueNumberPattern.test(line) || srtTimestampPattern.test(line))) {
      continue;
    }
    if (timestampOnlyPattern.test(line)) continue;
    cleanedLines.push(line);
  }

  return cleanedLines.join('\n').trim();
};

export function validateTranscriptFormat(format: unknown): asserts format is TranscriptFormat {
  if (format !== 'text' && format !== 'srt') {
    throw new AppError(400, 'Transcript format must be text or srt.', [
      { field: 'format', message: 'Use plain text or an .srt file.' },
    ]);
  }
}

export const prepareTranscriptText = (text: unknown, format: unknown): string => {
  validateTranscriptFormat(format);
  validateTranscriptText(text);
  const normalized = normalizeTranscriptText(text, format);
  validateTranscriptText(normalized);
  return normalized;
};
