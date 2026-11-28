// Renders each alert tone of the app (the TONES in ../windows-app/src/audio.js) into WAV files
// for the phone's notifications, so a timer that finishes while the app is closed still rings
// with the chosen sound:  alarm_<tone>.wav (repeats for about 20 s)  reminder_<tone>.wav (3 times)
// Written to android/app/src/main/res/raw/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = readFileSync(path.join(here, '..', '..', 'windows-app', 'src', 'audio.js'), 'utf8');
const match = source.match(/const TONES = (\{[\s\S]*?\n {2}\});/);
if (!match) throw new Error('Could not find TONES in audio.js');
const TONES = Function(`return ${match[1]}`)();

const RATE = 16000;
const out = path.join(here, '..', 'android', 'app', 'src', 'main', 'res', 'raw');
mkdirSync(out, { recursive: true });

/** One play of a tone, like playTone() in audio.js. */
function renderTone(partials) {
  const length = Math.max(...partials.map((p) => (p.at || 0) + p.d)) + 0.05;
  const samples = new Float32Array(Math.ceil(length * RATE));
  for (const p of partials) {
    const at = p.at || 0;
    const ratio = p.slide ? p.slide / p.f : 1;
    for (let i = 0; i < Math.ceil(p.d * RATE); i++) {
      const t = i / RATE;
      // Phase of a frequency gliding exponentially from f to slide over d seconds.
      const phase = ratio === 1 ? 2 * Math.PI * p.f * t
        : (2 * Math.PI * p.f * p.d / Math.log(ratio)) * (Math.pow(ratio, t / p.d) - 1);
      const wave = p.type === 'triangle' ? (2 / Math.PI) * Math.asin(Math.sin(phase)) : Math.sin(phase);
      // Envelope: 6 ms exponential attack to g, then exponential decay to silence at d.
      const envelope = t < 0.006 ? 0.0001 * Math.pow(p.g / 0.0001, t / 0.006)
        : p.g * Math.pow(0.0001 / p.g, (t - 0.006) / (p.d - 0.006));
      const j = Math.floor((at + t) * RATE);
      if (j < samples.length) samples[j] += wave * envelope;
    }
  }
  return samples;
}

/** The tone again and again with a 1 s gap, until `seconds` (at least `times` plays). */
function repeat(tone, seconds, times = 1) {
  const gap = Math.round(RATE * 1);
  const parts = [];
  let total = 0;
  while (parts.length < times || total + tone.length <= seconds * RATE) {
    parts.push(tone);
    total += tone.length + gap;
  }
  const result = new Float32Array(total);
  parts.forEach((part, i) => result.set(part, i * (tone.length + gap)));
  return result;
}

function wav(samples, peak) {
  const max = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + samples.length * 2, 4); buffer.write('WAVE', 8);
  buffer.write('fmt ', 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(RATE, 24); buffer.writeUInt32LE(RATE * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => buffer.writeInt16LE(Math.round((v / max) * peak * 32767), 44 + i * 2));
  return buffer;
}

for (const [name, partials] of Object.entries(TONES)) {
  const tone = renderTone(partials);
  const stem = name.toLowerCase();
  writeFileSync(path.join(out, `alarm_${stem}.wav`), wav(repeat(tone, 20), 0.9));
  writeFileSync(path.join(out, `reminder_${stem}.wav`), wav(repeat(tone, 0, 3), 0.7));
}
console.log(`Wrote ${Object.keys(TONES).length * 2} sounds to android/app/src/main/res/raw/`);
