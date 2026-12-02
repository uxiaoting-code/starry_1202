const fs = require("fs");
const path = require("path");

const sampleRate = 32000;
const bpm = 112;
const beat = 60 / bpm;
const bars = 16;
const duration = bars * 4 * beat + 0.18;
const totalSamples = Math.ceil(duration * sampleRate);
const left = new Float32Array(totalSamples);
const right = new Float32Array(totalSamples);
let seed = 20261202;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0xffffffff;
};
const range = (min, max) => min + random() * (max - min);
const midiToHz = (note) => 440 * Math.pow(2, (note - 69) / 12);

function panGains(pan) {
  return [Math.cos((pan + 1) * Math.PI / 4), Math.sin((pan + 1) * Math.PI / 4)];
}

function addOscillator(start, length, midi, gain, options = {}) {
  const { pan = 0, attack = 0.012, decay = 3.2, harmonic = 0.15, detune = 0 } = options;
  const frequency = midiToHz(midi) * Math.pow(2, detune / 1200);
  const startIndex = Math.max(0, Math.floor(start * sampleRate));
  const count = Math.floor(length * sampleRate);
  const [lg, rg] = panGains(pan);
  for (let index = 0; index < count && startIndex + index < totalSamples; index += 1) {
    const t = index / sampleRate;
    const env = Math.min(1, t / attack) * Math.exp(-t * decay);
    const vibrato = 1 + Math.sin(t * 5.1) * 0.0018;
    const wave = Math.sin(2 * Math.PI * frequency * vibrato * t)
      + harmonic * Math.sin(2 * Math.PI * frequency * 2 * t)
      + harmonic * 0.32 * Math.sin(2 * Math.PI * frequency * 3.01 * t);
    const value = wave * env * gain;
    left[startIndex + index] += value * lg;
    right[startIndex + index] += value * rg;
  }
}

function addNoise(start, length, gain, filter = "highpass", cutoff = 3000, pan = 0) {
  const startIndex = Math.max(0, Math.floor(start * sampleRate));
  const count = Math.floor(length * sampleRate);
  const [lg, rg] = panGains(pan);
  let previous = 0;
  for (let index = 0; index < count && startIndex + index < totalSamples; index += 1) {
    const t = index / sampleRate;
    const noise = random() * 2 - 1;
    let value = noise;
    if (filter === "highpass") {
      previous = 0.92 * previous + 0.08 * noise;
      value = noise - previous;
    } else if (filter === "bandpass") {
      previous = previous * 0.78 + noise * 0.22;
      value = previous;
    }
    const alpha = cutoff / sampleRate;
    value *= Math.min(1, alpha * 16);
    const env = Math.exp(-t * 15) * Math.min(1, t / 0.004);
    left[startIndex + index] += value * env * gain * lg;
    right[startIndex + index] += value * env * gain * rg;
  }
}

function addKick(start, gain = 0.46) {
  const startIndex = Math.floor(start * sampleRate);
  const count = Math.floor(0.24 * sampleRate);
  for (let index = 0; index < count && startIndex + index < totalSamples; index += 1) {
    const t = index / sampleRate;
    const freq = 148 * Math.exp(-t * 18) + 46;
    const env = Math.exp(-t * 17);
    const value = Math.sin(2 * Math.PI * freq * t) * env * gain;
    left[startIndex + index] += value;
    right[startIndex + index] += value;
  }
}

function addSnare(start, gain = 0.2, pan = -0.08) {
  addNoise(start, 0.2, gain, "bandpass", 2200, pan);
  addOscillator(start, 0.12, 43, gain * 0.28, { attack: 0.002, decay: 24, harmonic: 0.05 });
}

function addHat(start, gain = 0.055, pan = 0.3) {
  addNoise(start, 0.055, gain, "highpass", 5200, pan);
}

const chords = [
  [48, 55, 60, 64],
  [43, 50, 55, 59],
  [45, 52, 57, 60],
  [41, 48, 53, 57],
];
const bassRoots = [36, 31, 33, 29];
const melody = [
  [72, 76, 79, 76, 74, 72, 67, 72],
  [71, 74, 79, 74, 71, 69, 67, 71],
  [72, 76, 81, 76, 72, 69, 72, 76],
  [69, 72, 77, 81, 77, 72, 69, 72],
];

for (let bar = 0; bar < bars; bar += 1) {
  const barStart = bar * 4 * beat;
  const chord = chords[bar % 4];
  chord.forEach((note, index) => {
    addOscillator(barStart, 4 * beat * 0.96, note + 12, 0.026, {
      pan: (index - 1.5) * 0.22,
      attack: 0.08,
      decay: 1.7,
      harmonic: 0.08,
    });
  });

  for (let step = 0; step < 8; step += 1) {
    const time = barStart + step * beat * 0.5;
    const root = bassRoots[bar % 4] + (step % 4 === 3 ? 7 : 0);
    addOscillator(time, beat * 0.42, root, step % 2 === 0 ? 0.12 : 0.08, {
      pan: -0.1,
      attack: 0.008,
      decay: 7.5,
      harmonic: 0.25,
    });
    if (step % 2 === 1) addHat(time, 0.045, 0.28);
  }

  addKick(barStart, 0.46);
  addKick(barStart + 2 * beat, 0.38);
  if (bar % 4 === 3) addKick(barStart + 3.5 * beat, 0.24);
  addSnare(barStart + beat, 0.18, -0.12);
  addSnare(barStart + 3 * beat, 0.2, 0.1);

  for (let noteIndex = 0; noteIndex < 8; noteIndex += 1) {
    const start = barStart + noteIndex * beat * 0.5;
    const note = melody[bar % 4][noteIndex];
    addOscillator(start, beat * 0.72, note + 12, noteIndex % 2 === 0 ? 0.042 : 0.03, {
      pan: 0.24,
      attack: 0.01,
      decay: 4.8,
      harmonic: 0.12,
    });
    if (noteIndex % 2 === 0) addHat(start, 0.025, -0.28);
  }

  for (let step = 0; step < 16; step += 1) {
    if (step % 4 === 2) {
      const note = chord[(step + bar) % chord.length] + 24;
      addOscillator(barStart + step * beat * 0.25, beat * 0.23, note, 0.018, {
        pan: step % 8 < 4 ? -0.36 : 0.36,
        attack: 0.003,
        decay: 13,
        harmonic: 0.08,
      });
    }
  }
}

let peak = 0;
for (let index = 0; index < totalSamples; index += 1) {
  const time = index / sampleRate;
  const fadeIn = Math.min(1, time / 1.1);
  const fadeOut = Math.min(1, (duration - time) / 1.7);
  const master = Math.max(0, Math.min(fadeIn, fadeOut));
  left[index] = Math.tanh(left[index] * 1.08) * 0.84 * master;
  right[index] = Math.tanh(right[index] * 1.08) * 0.84 * master;
  peak = Math.max(peak, Math.abs(left[index]), Math.abs(right[index]));
}
const normalize = peak > 0.95 ? 0.95 / peak : 1;
const dataSize = totalSamples * 4;
const buffer = Buffer.alloc(44 + dataSize);
buffer.write("RIFF", 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write("WAVE", 8);
buffer.write("fmt ", 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(2, 22);
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * 4, 28);
buffer.writeUInt16LE(4, 32);
buffer.writeUInt16LE(16, 34);
buffer.write("data", 36);
buffer.writeUInt32LE(dataSize, 40);
for (let index = 0; index < totalSamples; index += 1) {
  buffer.writeInt16LE(Math.round(left[index] * normalize * 32767), 44 + index * 4);
  buffer.writeInt16LE(Math.round(right[index] * normalize * 32767), 46 + index * 4);
}
const output = path.join(__dirname, "..", "assets", "audio", "pop-ending.wav");
fs.writeFileSync(output, buffer);
console.log(`Wrote ${output} (${(buffer.length / 1024 / 1024).toFixed(2)} MiB, ${duration.toFixed(2)}s)`);
