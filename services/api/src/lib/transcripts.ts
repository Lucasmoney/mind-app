import { parseSubtitles } from '@mind/core';
import type { TranscriptSegment } from '@mind/core';
import { badRequest } from './errors.js';

/**
 * API-level validation around the shared SRT/VTT parser in @mind/core.
 * The person brings the file: nothing is fetched from YouTube here.
 */

export const MAX_SUBTITLE_BYTES = 2 * 1024 * 1024;

export interface ParsedTranscript {
  format: 'srt' | 'vtt';
  segments: TranscriptSegment[];
  text: string;
}

/**
 * WebVTT allows an arbitrary cue identifier line before the timing line:
 *
 *   intro
 *   00:00:00.500 --> 00:00:03.000
 *
 * The shared parser expects the timing first, so drop identifier-only lines.
 */
export function stripCueIdentifiers(raw: string): string {
  return raw
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split(/\r?\n/);
      const first = (lines[0] ?? '').trim();
      const second = lines[1] ?? '';
      const isHeader = /^(WEBVTT|NOTE|STYLE|REGION)/i.test(first);
      if (lines.length > 1 && !first.includes('-->') && second.includes('-->') && !isHeader) {
        return lines.slice(1).join('\n');
      }
      return block;
    })
    .join('\n\n');
}

export function parseSubtitleFile(content: string): ParsedTranscript {
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw badRequest('Envie o conteúdo da legenda em SRT ou VTT.');
  }
  if (Buffer.byteLength(content, 'utf8') > MAX_SUBTITLE_BYTES) {
    throw badRequest('Arquivo de legenda grande demais (máximo 2 MB).');
  }
  const parsed = parseSubtitles(stripCueIdentifiers(content));
  if (!parsed) {
    throw badRequest('Nenhuma legenda válida encontrada. Verifique se o arquivo é SRT ou VTT.');
  }
  return {
    format: parsed.format,
    segments: parsed.segments,
    text: parsed.segments.map((segment) => segment.text).join(' '),
  };
}
