/**
 * Generates MIND's own visual and audio assets.
 *
 * - Icons/splash: pure JS rasterizer -> PNG (zlib), no external design tool.
 * - Demo video and music: ffmpeg lavfi sources, so they are reproducible and
 *   royalty-free (they contain no third-party footage or samples).
 *
 * Run: node scripts/generate-assets.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'assets');
mkdirSync(join(assets, 'audio'), { recursive: true });
mkdirSync(join(assets, 'video'), { recursive: true });

/* -------------------------------------------------------------------------- */
/* PNG                                                                        */
/* -------------------------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Draws the MIND mark (an M that is also a mountain range) with anti-aliasing. */
function drawMark(size, { background, stroke, strokeWidth, scale }) {
  const rgba = Buffer.alloc(size * size * 4);
  if (background) {
    const [r, g, b] = background;
    for (let i = 0; i < size * size; i += 1) {
      rgba[i * 4] = r;
      rgba[i * 4 + 1] = g;
      rgba[i * 4 + 2] = b;
      rgba[i * 4 + 3] = 255;
    }
  }

  // Mark coordinates in a 40x40 box.
  const segments = [
    [5, 32, 5, 8],
    [5, 8, 20, 25],
    [20, 25, 35, 8],
    [35, 8, 35, 32],
  ];
  const unit = (size * scale) / 40;
  const offset = (size - 40 * unit) / 2;
  const half = (strokeWidth * unit) / 2;
  const [sr, sg, sb] = stroke;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let coverage = 0;
      for (const [x1, y1, x2, y2] of segments) {
        const ax = offset + x1 * unit;
        const ay = offset + y1 * unit;
        const bx = offset + x2 * unit;
        const by = offset + y2 * unit;
        const dx = bx - ax;
        const dy = by - ay;
        const lengthSq = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSq));
        const px = ax + t * dx;
        const py = ay + t * dy;
        const distance = Math.hypot(x - px, y - py);
        coverage = Math.max(coverage, Math.max(0, Math.min(1, half - distance + 0.5)));
      }
      if (coverage <= 0) continue;
      const index = (y * size + x) * 4;
      const alpha = coverage;
      rgba[index] = Math.round(sr * alpha + rgba[index] * (1 - alpha));
      rgba[index + 1] = Math.round(sg * alpha + rgba[index + 1] * (1 - alpha));
      rgba[index + 2] = Math.round(sb * alpha + rgba[index + 2] * (1 - alpha));
      rgba[index + 3] = Math.max(rgba[index + 3], Math.round(255 * alpha));
    }
  }
  return encodePng(size, size, rgba);
}

const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

writeFileSync(join(assets, 'icon.png'), drawMark(1024, { background: BLACK, stroke: WHITE, strokeWidth: 3, scale: 0.58 }));
writeFileSync(join(assets, 'android-icon-background.png'), drawMark(1024, { background: BLACK, stroke: [0, 0, 0], strokeWidth: 0, scale: 0 }));
writeFileSync(join(assets, 'android-icon-foreground.png'), drawMark(1024, { stroke: WHITE, strokeWidth: 3, scale: 0.36 }));
writeFileSync(join(assets, 'android-icon-monochrome.png'), drawMark(1024, { stroke: WHITE, strokeWidth: 3, scale: 0.36 }));
writeFileSync(join(assets, 'splash-icon.png'), drawMark(512, { stroke: WHITE, strokeWidth: 3, scale: 0.55 }));
writeFileSync(join(assets, 'favicon.png'), drawMark(64, { background: BLACK, stroke: WHITE, strokeWidth: 3, scale: 0.62 }));

/* -------------------------------------------------------------------------- */
/* Media                                                                      */
/* -------------------------------------------------------------------------- */

function ffmpeg(args) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}

console.log('Gerando clipe de demonstração (60s, mudo)...');
ffmpeg([
  '-f', 'lavfi',
  '-i', 'gradients=s=1280x720:c0=0x050505:c1=0x181818:c2=0x000000:c3=0x0e0e0e:n=4:speed=0.012',
  '-t', '60',
  '-vf', 'noise=alls=5:allf=t+u,vignette=PI/5',
  '-r', '30',
  '-c:v', 'libx264',
  '-preset', 'veryfast',
  '-crf', '30',
  '-pix_fmt', 'yuv420p',
  '-an',
  join(assets, 'video', 'mind-demo.mp4'),
]);

const tracks = [
  { file: 'foco.mp3', freqs: [110, 164.81, 220, 329.63], gain: 0.13, tremolo: 0.07, echo: 1200 },
  { file: 'ambiente.mp3', freqs: [146.83, 220, 293.66, 440], gain: 0.11, tremolo: 0.05, echo: 1800 },
  { file: 'caminhada.mp3', freqs: [98, 146.83, 196, 246.94], gain: 0.12, tremolo: 0.11, echo: 900 },
  { file: 'textura.mp3', freqs: [130.81, 196, 261.63, 392], gain: 0.1, tremolo: 0.04, echo: 2200 },
];

for (const track of tracks) {
  console.log(`Gerando ${track.file}...`);
  const expression = track.freqs
    .map((freq, index) => `${(track.gain / (index + 1)).toFixed(4)}*sin(2*PI*${freq}*t)`)
    .join('+');
  ffmpeg([
    '-f', 'lavfi',
    '-i', `aevalsrc=exprs='${expression}':sample_rate=44100:duration=24`,
    '-af', `tremolo=f=${Math.max(0.1, track.tremolo)}:d=0.35,aecho=0.8:0.65:${track.echo}:0.3,afade=t=in:st=0:d=2,afade=t=out:st=22:d=2`,
    '-c:a', 'libmp3lame',
    '-b:a', '96k',
    join(assets, 'audio', track.file),
  ]);
}

console.log('Assets gerados em', assets);
