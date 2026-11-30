const fs = require("fs");
const path = require("path");

const sampleRate = 32000;
const bpm = 78;
const beat = 60 / bpm;
const cycleSeconds = 27 * beat;
const cycles = 2;
const duration = cycleSeconds * cycles + 0.35;
const length = Math.floor(duration * sampleRate);
const samples = new Float32Array(length);

const midi = (note) => 440 * Math.pow(2, (note - 69) / 12);
const melody = [
  [67, 0, 0.75], [67, 0.75, 0.25], [69, 1, 1], [67, 2, 1], [72, 3, 1], [71, 4, 2],
  [67, 6, 0.75], [67, 6.75, 0.25], [69, 7, 1], [67, 8, 1], [74, 9, 1], [72, 10, 2],
  [67, 12, 0.75], [67, 12.75, 0.25], [79, 13, 1], [76, 14, 1], [72, 15, 1], [71, 16, 1], [69, 17, 1],
  [77, 18, 0.75], [77, 18.75, 0.25], [76, 19, 1], [72, 20, 1], [74, 21, 1], [72, 22, 2.7],
];

function envelope(time, start, attack, decay) {
  const local = time - start;
  if (local < 0 || local > decay) return 0;
  const a = local < attack ? local / attack : 1;
  return a * Math.exp(-local * 2.15);
}

function addTone(start, frequency, durationSeconds, gain, harmonic = 0.22) {
  const startIndex = Math.floor(start * sampleRate);
  const count = Math.floor(durationSeconds * sampleRate);
  for (let i = 0; i < count && startIndex + i < samples.length; i += 1) {
    const t = i / sampleRate;
    const env = envelope(t, 0, 0.012, durationSeconds);
    const vibrato = 1 + Math.sin(t * 2.7) * 0.0008;
    const wave = Math.sin(2 * Math.PI * frequency * vibrato * t)
      + harmonic * Math.sin(2 * Math.PI * frequency * 2.01 * t)
      + harmonic * 0.28 * Math.sin(2 * Math.PI * frequency * 3.99 * t);
    samples[startIndex + i] += wave * env * gain;
  }
}

function addPad(start, durationSeconds, chord, gain) {
  chord.forEach((note, index) => {
    const startIndex = Math.floor(start * sampleRate);
    const count = Math.floor(durationSeconds * sampleRate);
    for (let i = 0; i < count && startIndex + i < samples.length; i += 1) {
      const t = i / sampleRate;
      const local = t / durationSeconds;
      const env = Math.sin(Math.PI * Math.min(1, local)) * 0.7;
      const phase = Math.sin(2 * Math.PI * midi(note) * t + index * 0.4);
      samples[startIndex + i] += phase * env * gain;
    }
  });
}

const chords = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]];
for (let cycle = 0; cycle < cycles; cycle += 1) {
  const offset = cycle * cycleSeconds;
  melody.forEach(([note, startBeat, durationBeats]) => {
    const start = offset + startBeat * beat;
    addTone(start, midi(note), Math.max(0.32, durationBeats * beat * 0.9), 0.105);
    addTone(start, midi(note + 12), Math.max(0.2, durationBeats * beat * 0.48), 0.018, 0.08);
  });
  [0, 6, 12, 18, 22].forEach((barBeat, index) => {
    addPad(offset + barBeat * beat, (index < 4 ? 6 : 5) * beat, chords[index % chords.length], 0.0065);
  });
}

// A very light high shimmer gives the music-box a small room feeling.
for (let index = 0; index < samples.length; index += 1) {
  const time = index / sampleRate;
  samples[index] += Math.sin(2 * Math.PI * 2093 * time) * 0.0022 * (0.5 + 0.5 * Math.sin(time * 0.12));
}

for (let index = 0; index < samples.length; index += 1) {
  const time = index / sampleRate;
  const fadeIn = Math.min(1, time / 1.6);
  const fadeOut = Math.min(1, (duration - time) / 2.2);
  samples[index] *= Math.max(0, Math.min(fadeIn, fadeOut));
  samples[index] = Math.tanh(samples[index] * 1.15) * 0.82;
}

const dataSize = samples.length * 2;
const buffer = Buffer.alloc(44 + dataSize);
buffer.write("RIFF", 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write("WAVE", 8);
buffer.write("fmt ", 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(1, 22);
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * 2, 28);
buffer.writeUInt16LE(2, 32);
buffer.writeUInt16LE(16, 34);
buffer.write("data", 36);
buffer.writeUInt32LE(dataSize, 40);
for (let index = 0; index < samples.length; index += 1) {
  buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[index])) * 32767), 44 + index * 2);
}
const output = path.join(__dirname, "..", "assets", "audio", "bgm.wav");
fs.writeFileSync(output, buffer);
console.log(`Wrote ${output} (${(buffer.length / 1024 / 1024).toFixed(2)} MiB, ${duration.toFixed(2)}s)`);
