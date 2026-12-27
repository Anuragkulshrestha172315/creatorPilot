export const MAX_TRANSCRIPT_CHARACTERS = 200_000;

export type TranscriptFormat = 'text' | 'srt';

export function normalizeTranscriptText(text: string, format: TranscriptFormat): string {
  const lines = text.replace(/\r\n?/gu, '\n').split('\n');
  const cleanedLines: string[] = [];
  const cueNumberPattern = /^\s*\d+\s*$/u;
  const cueTimestampPattern =
    /^\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s+-->\s+\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}(?:\s+.*?)?\s*$/u;
  const timestampOnlyPattern =
    /^\s*(?:(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[,.]\d{1,3})?)(?:\s+-->\s+(?:(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[,.]\d{1,3})?))?\s*$/u;

  for (const line of lines) {
    if (format === 'srt' && (cueNumberPattern.test(line) || cueTimestampPattern.test(line))) {
      continue;
    }
    if (timestampOnlyPattern.test(line)) continue;
    cleanedLines.push(line);
  }

  return cleanedLines.join('\n').trim();
}

export function validateTranscriptText(text: string): string | null {
  if (!text.trim()) return 'Transcript text cannot be empty.';
  if (text.length > MAX_TRANSCRIPT_CHARACTERS) {
    return 'Transcript must be 200,000 characters or fewer.';
  }
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/u.test(text)) {
    return 'Transcript must be plain text. Choose a valid UTF-8 .txt or .srt file.';
  }
  return null;
}
