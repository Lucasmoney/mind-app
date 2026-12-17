import { describe, expect, it } from 'vitest';
import { parseSubtitles } from '../src/index';

const SRT = `1
00:00:01,000 --> 00:00:04,500
Olá, este é o começo.

2
00:00:05,000 --> 00:00:09,000
<i>Uma segunda fala.</i>
`;

const VTT = `WEBVTT

NOTE um comentário

00:01.000 --> 00:04.000 align:start
Primeira legenda do VTT.

00:05.000 --> 00:08.000
Segunda legenda &amp; detalhe.
`;

describe('subtitle parsing', () => {
  it('parses SRT with commas and strips tags', () => {
    const result = parseSubtitles(SRT);
    expect(result?.format).toBe('srt');
    expect(result?.segments).toHaveLength(2);
    expect(result?.segments[0]).toEqual({ startSeconds: 1, endSeconds: 4.5, text: 'Olá, este é o começo.' });
    expect(result?.segments[1]?.text).toBe('Uma segunda fala.');
  });

  it('parses WebVTT with cue settings, notes and entities', () => {
    const result = parseSubtitles(VTT);
    expect(result?.format).toBe('vtt');
    expect(result?.segments).toHaveLength(2);
    expect(result?.segments[0]?.startSeconds).toBe(1);
    expect(result?.segments[1]?.text).toBe('Segunda legenda & detalhe.');
  });

  it('rejects empty or malformed input', () => {
    expect(parseSubtitles('')).toBeNull();
    expect(parseSubtitles('nada de útil aqui')).toBeNull();
    expect(parseSubtitles('1\n00:00:05,000 --> 00:00:02,000\nTempo invertido')).toBeNull();
  });

  it('sorts out-of-order cues', () => {
    const shuffled = `00:00:10,000 --> 00:00:12,000
Depois.

00:00:01,000 --> 00:00:03,000
Antes.
`;
    const result = parseSubtitles(shuffled);
    expect(result?.segments.map((segment) => segment.text)).toEqual(['Antes.', 'Depois.']);
  });
});
