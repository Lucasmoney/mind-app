import type { TranscriptSegment } from './ai-contracts';

export interface ParsedSubtitles {
  format: 'srt' | 'vtt';
  segments: TranscriptSegment[];
}

function parseTime(value: string): number | null {
  const clean = value.replace(',', '.').trim();
  const parts = clean.split(':').map(Number);
  if (parts.length === 0 || parts.some((part) => Number.isNaN(part))) return null;
  if (parts.length === 3) return (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0);
  if (parts.length === 2) return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
  return null;
}

/**
 * Parses a user-provided SRT or WebVTT file into transcript segments.
 * Used by the app and by the API's transcript upload endpoint. It never
 * fetches anything: the person brings the file.
 */
export function parseSubtitles(raw: string): ParsedSubtitles | null {
  if (!raw || typeof raw !== 'string') return null;
  const text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return null;
  const format: 'srt' | 'vtt' = text.toUpperCase().startsWith('WEBVTT') ? 'vtt' : 'srt';
  const blocks = text.split(/\n{2,}/);
  const segments: TranscriptSegment[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length === 0) continue;
    if ((lines[0] ?? '').toUpperCase().startsWith('WEBVTT')) lines.shift();
    if ((lines[0] ?? '').toUpperCase().startsWith('NOTE')) continue;
    if (/^\d+$/.test(lines[0] ?? '')) lines.shift();

    const timing = lines[0];
    if (!timing || !timing.includes('-->')) continue;
    const [startRaw = '', endRaw = ''] = timing.split('-->').map((part) => part.trim().split(/\s+/)[0] ?? '');
    const start = parseTime(startRaw);
    const end = parseTime(endRaw);
    if (start === null || end === null || end <= start) continue;

    const content = lines
      .slice(1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\{[^}]+\}/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .trim();
    if (!content) continue;
    segments.push({ startSeconds: start, endSeconds: end, text: content });
  }

  if (segments.length === 0) return null;
  return { format, segments: segments.sort((a, b) => a.startSeconds - b.startSeconds) };
}

/** Alias used by API integrations to parse SRT/VTT subtitle text into segments. */
export const parseSubtitleText = parseSubtitles;
