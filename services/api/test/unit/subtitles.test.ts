import { describe, expect, it } from 'vitest';
import { MAX_SUBTITLE_BYTES, parseSubtitleFile } from '../../src/lib/transcripts.js';

const SRT = `1
00:00:01,000 --> 00:00:04,000
Primeira fala.

2
00:00:05,500 --> 00:00:09,000
Segunda fala
em duas linhas.`;

const VTT = `WEBVTT

NOTE isto é um comentário

intro
00:00:00.500 --> 00:00:03.000 align:start position:0%
<c>Olá</c> mundo

00:03.500 --> 00:06.000
Segunda legenda &amp; mais.`;

describe('parseSubtitleFile', () => {
  it('parses SRT', () => {
    const parsed = parseSubtitleFile(SRT);
    expect(parsed.format).toBe('srt');
    expect(parsed.segments).toHaveLength(2);
    expect(parsed.segments[1]?.text).toBe('Segunda fala em duas linhas.');
    expect(parsed.text).toContain('Primeira fala.');
  });

  it('parses VTT, skipping the header and notes, stripping tags', () => {
    const parsed = parseSubtitleFile(VTT);
    expect(parsed.format).toBe('vtt');
    expect(parsed.segments).toHaveLength(2);
    expect(parsed.segments[0]?.text).toBe('Olá mundo');
    expect(parsed.segments[1]?.text).toBe('Segunda legenda & mais.');
    expect(parsed.segments[0]?.startSeconds).toBe(0.5);
  });

  it('rejects empty content with a 400', () => {
    expect(() => parseSubtitleFile('   ')).toThrowError(expect.objectContaining({ statusCode: 400 }));
  });

  it('rejects files without valid cues', () => {
    expect(() => parseSubtitleFile('isto não é uma legenda')).toThrowError(
      expect.objectContaining({ statusCode: 400 }),
    );
  });

  it('rejects files bigger than 2 MB before parsing', () => {
    const huge = 'a'.repeat(MAX_SUBTITLE_BYTES + 1);
    expect(() => parseSubtitleFile(huge)).toThrowError(
      expect.objectContaining({ statusCode: 400, message: expect.stringContaining('grande demais') }),
    );
  });
});
