// Original music and sounds, made from plain waves, so nobody else owns any of it.   node sound.mjs out.wav
import { writeFileSync } from "node:fs";
import { captions, END, LENGTH, messages, notes, paid, phoneUp, rows, screens, speech, tags, tap } from "./cues.js";

const RATE = 44100, n = Math.ceil(LENGTH * RATE), L = new Float32Array(n), R = new Float32Array(n), room = new Float32Array(n);
const hz = (note) => 440 * 2 ** ((note - 69) / 12), TAU = Math.PI * 2;
let seed = 7; const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
/** Adds one sound: when, how long, loudness, left or right (-1 to 1), how much echo, and its wave. */
function add(at, long, gain, pan, wet, wave) {
  const from = Math.round(at * RATE), to = Math.min(n, from + Math.round(long * RATE)), l = Math.cos(((pan + 1) * Math.PI) / 4) * gain, r = Math.sin(((pan + 1) * Math.PI) / 4) * gain;
  for (let i = Math.max(0, from); i < to; i++) { const t = (i - from) / RATE, v = wave(t) * Math.min(1, (long - t) * 200); L[i] += v * l; R[i] += v * r; room[i] += v * gain * wet; }
}
// Instruments
const mallet = (at, note, gain = 0.2, pan = 0) => { const f = hz(note); add(at, 0.7, gain, pan, 0.35, (t) => Math.exp(-t * 7) * Math.sin(TAU * f * t) + 0.35 * Math.exp(-t * 22) * Math.sin(TAU * f * 3.93 * t) + 0.15 * Math.exp(-t * 60) * Math.sin(TAU * f * 9.2 * t)); };
/** A plucked string: a burst of noise going round and wearing away. */
const string = (at, note, gain = 0.25, pan = 0, long = 0.5, soft = 0.5) => { const size = Math.round(RATE / hz(note)), ring = Float32Array.from({ length: size }, noise); let i = 0; add(at, long, gain, pan, 0.25, (t) => { const v = ring[i], next = (i + 1) % size; ring[i] = 0.996 * (v * soft + ring[next] * (1 - soft)); i = next; return v * Math.exp(-t * 3); }); };
const bass = (at, note, long = 0.4, gain = 0.3) => { const f = hz(note); add(at, long, gain, 0, 0, (t) => Math.min(1, t * 150) * Math.exp(-t * 3.5) * Math.tanh(1.6 * Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * 2 * f * t))); };
const kick = (at, gain = 0.55) => add(at, 0.3, gain, 0, 0, (t) => Math.exp(-t * 13) * Math.sin(TAU * (48 * t + 9 * (1 - Math.exp(-t * 32)))));
const clap = (at, gain = 0.2) => { let low = 0; add(at, 0.22, gain, 0.1, 0.5, (t) => { const v = noise(); low += (v - low) * 0.25; return (v - low) * (Math.exp(-t * 24) + (t < 0.03 ? Math.exp(-((t * 100) % 1) * 5) : 0)); }); };
const hat = (at, gain = 0.05, pan = 0.35) => { let last = 0; add(at, 0.06, gain, pan, 0.1, (t) => { const v = noise(), out = v - last; last = v; return out * Math.exp(-t * 80); }); };
/** Dhol: the deep side bends up in pitch, the thin side is a sharp tak. */
const dha = (at, gain = 0.3) => add(at, 0.35, gain, -0.25, 0.25, (t) => Math.exp(-t * 11) * Math.sin(TAU * (92 * t + 22 * t * t)));
const tak = (at, gain = 0.14) => add(at, 0.09, gain, 0.3, 0.3, (t) => Math.exp(-t * 60) * (Math.sin(TAU * 690 * t) + 0.6 * Math.sin(TAU * 1130 * t) + 0.5 * noise()));
// Sounds that go with the picture
const bubble = (at, up = 1) => add(at, 0.13, 0.26, 0, 0.2, (t) => Math.exp(-t * 24) * Math.sin(TAU * (430 * t + up * 2300 * t * t)));
const whoosh = (at, long = 0.5, gain = 0.13) => { let a = 0, b = 0; add(at, long, gain, 0, 0.2, (t) => { const k = Math.sin((Math.PI * t) / long), v = noise(), cut = 0.02 + 0.22 * k; a += (v - a) * cut; b += (a - b) * cut; return (a - b) * 5 * k * k; }); };
const ding = (at, gain = 0.24) => [[88, 0], [93, 0.09]].forEach(([note, d]) => add(at + d, 0.8, gain, 0, 0.5, (t) => Math.exp(-t * 6) * (Math.sin(TAU * hz(note) * t) + 0.25 * Math.sin(TAU * hz(note) * 2.01 * t))));
const coins = (at) => [91, 96, 100, 103].forEach((note, i) => add(at + i * 0.055, 0.5, 0.13, 0.3 - i * 0.2, 0.5, (t) => Math.exp(-t * 10) * (Math.sin(TAU * hz(note) * t) + 0.5 * Math.sin(TAU * hz(note) * 2.76 * t))));
const pen = (at) => { let a = 0; add(at, 0.42, 0.13, -0.1, 0.1, (t) => { const v = noise(); a += (v - a) * 0.5; return (v - a) * (0.35 + 0.65 * Math.abs(Math.sin(t * 38))) * 0.6; }); };

const B = 0.5; // one beat
// 0 to 12 s: tiptoeing, a bit cheeky, in A minor
const sneaky = [[57, [69, 72, 76]], [52, [68, 71, 76]], [57, [69, 72, 76]], [53, [69, 72, 77]], [50, [69, 74, 77]], [52, [68, 71, 74]]];
const tune = [[0, 76], [0.75, 75], [1, 76], [2, 72], [2.5, 71], [3, 69]];
sneaky.forEach(([root, chord], bar) => {
  const at = bar * 4 * B; bass(at, root - 12, 0.3); bass(at + 2 * B, root - 5, 0.3, 0.24);
  for (const beat of [1, 3]) chord.forEach((note, i) => string(at + beat * B, note, 0.13, i * 0.3 - 0.3, 0.16));
  if (bar % 2 === 0) tune.forEach(([beat, note]) => mallet(at + beat * B, note + (bar === 4 ? 1 : 0), 0.13, 0.15)); else { mallet(at + 1.5 * B, chord[2], 0.1, -0.2); mallet(at + 3.5 * B, chord[1], 0.1, -0.2); }
  if (bar > 0) for (let e = 0; e < 8; e++) hat(at + e * B * 0.5, e % 2 ? 0.055 : 0.025);
  if (bar > 1) { kick(at, 0.35); tak(at + 2 * B, 0.09); tak(at + 3.5 * B, 0.07); }
});
// 12 to 15: the register lets him down
[[12, 64], [12.5, 63], [13, 62]].forEach(([at, note]) => slide(at, note, 0.45)); slide(13.5, 61, 1.3, -2);
function slide(at, note, long, bend = -0.4) { let p = 0; add(at, long, 0.2, 0, 0.4, (t) => { p += hz(note - 5 + (bend * t) / long + 0.18 * Math.sin(t * 34)) / RATE; return Math.min(1, t * 25) * Math.min(1, (long - t) * 9) * Math.tanh(2.2 * Math.sin(TAU * p)) * (0.7 + 0.3 * Math.sin(t * 34)); }); }
bass(12, 45, 0.5, 0.25); bass(13.5, 40, 1.2, 0.25);
// 15 to 17: help is coming
for (let i = 0; i < 16; i++) { mallet(15 + i * 0.125, [60, 64, 67, 72, 76][i % 5] + (i > 9 ? 12 : 0) - (i > 14 ? 5 : 0), 0.05 + i * 0.007, Math.sin(i)); if (i > 7) tak(15 + i * 0.125, 0.02 + i * 0.006); }
whoosh(16.2, 0.9, 0.16);
// 17 to 48: the good part, C G Am F, dhol and claps
const happy = [[48, [64, 67, 72]], [55, [62, 67, 71]], [57, [64, 69, 72]], [53, [65, 69, 72]]];
const hook = [[[0, 79], [0.5, 79], [1, 76], [1.5, 79], [2.5, 81], [3, 79]], [[0, 78], [0.5, 79], [1, 74], [2, 71], [2.5, 74], [3, 79]], [[0, 76], [0.5, 76], [1, 72], [1.5, 76], [2.5, 77], [3, 76]], [[0, 77], [0.5, 76], [1, 74], [1.5, 72], [2.5, 74], [3, 72]]];
for (let bar = 0; 17 + bar * 2 < END - 0.1; bar++) {
  const calm = bar >= 6 && bar < 9, at = 17 + bar * 2, [root, chord] = happy[bar % 4], left = END - at, on = (beat) => beat * B < left - 0.05;
  for (let beat = 0; beat < 4; beat++) { if (!on(beat)) continue; kick(at + beat * B, 0.5); if (beat % 2 && !calm) clap(at + beat * B); bass(at + beat * B, root - 12 + (beat === 3 ? 7 : 0), 0.26, 0.3); if (on(beat + 0.5)) bass(at + (beat + 0.5) * B, root, 0.18, 0.18); }
  for (let e = 0; e < 16; e++) if (on(e / 4)) { hat(at + e * 0.125, e % 4 === 2 ? 0.07 : 0.028); if (!calm && [0, 3, 6, 8, 11, 14].includes(e)) dha(at + e * 0.125, 0.2); if ([2, 5, 7, 10, 13, 15].includes(e)) tak(at + e * 0.125, 0.075); }
  for (let e = 0; e < 8; e++) if (on(e / 2)) string(at + e * 0.25, chord[[0, 1, 2, 1][e % 4]], 0.15, e % 2 ? 0.4 : -0.4, 0.35);
  for (const [beat, note] of hook[bar % 4]) if (on(beat)) { mallet(at + beat * B, note, calm ? 0.09 : 0.15, 0.1); if (bar > 11) mallet(at + beat * B, note + 12, 0.06, -0.3); }
}
// The end card
kick(END, 0.6); [48, 60, 64, 67, 72, 76, 79, 84].forEach((note, i) => { string(END + i * 0.035, note, 0.2, i / 4 - 1, 3, 0.5); mallet(END + i * 0.035, note, 0.1, i / 4 - 1); });
[[49.4, 79], [49.65, 83], [49.8, 84]].forEach(([at, note]) => { mallet(at, note, 0.18); mallet(at, note - 12, 0.1); }); [[50, 48], [50, 55], [50, 64], [50, 72]].forEach(([at, note]) => string(at, note, 0.2, 0, 2, 0.5)); kick(50, 0.4);

for (const [note, pan] of [[48, -0.4], [55, 0.3], [64, 0], [71, 0.5], [72, -0.5]]) add(END, LENGTH - END, 0.05, pan, 0.4, (t) => Math.min(1, t * 2) * (Math.sin(TAU * hz(note) * t) + 0.3 * Math.sin(TAU * hz(note) * 2.003 * t)));

// On cue
for (const [at] of captions.slice(1)) whoosh(at - 0.15, 0.4, 0.09);
speech.forEach(([at], i) => bubble(at, i < 5 ? 1 : 1.5)); rows.forEach(pen); messages.forEach(([at]) => ding(at)); paid.forEach((at) => coins(at + 0.15));
whoosh(12.1, 0.45); for (const [from, to] of phoneUp) { whoosh(from, 0.5, 0.15); whoosh(to - 0.35, 0.4, 0.1); } screens.slice(2).forEach(([at]) => whoosh(at, 0.3, 0.1)); whoosh(END - 0.15, 0.6, 0.2);
tags.forEach((at, i) => bubble(at, 0.8 + i * 0.15)); notes.forEach(([at]) => tak(at, 0.13)); tak(tap[0], 0.2); pen(36.35); for (let i = 0; i < 4; i++) bubble(END + 0.65 + i * 0.1, 1 + i * 0.2);

// A small room: a few echoes that feed back
for (const [delay, keep, side] of [[0.0297, 0.7, L], [0.0371, 0.68, R], [0.0411, 0.66, L], [0.0437, 0.64, R]]) { const size = Math.round(delay * RATE), ring = new Float32Array(size); let damp = 0; for (let i = 0; i < n; i++) { const v = ring[i % size]; damp += (v - damp) * 0.45; ring[i % size] = room[i] + damp * keep; side[i] += v * 0.13; } }
let peak = 0; for (let i = 0; i < n; i++) { const loud = i < 16.9 * RATE ? 2.6 : 1.5; /* the quiet half is still heard on a phone */ L[i] = Math.tanh(L[i] * loud); R[i] = Math.tanh(R[i] * loud); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const wav = Buffer.alloc(44 + n * 4); wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { const fade = Math.min(1, (LENGTH - i / RATE) / 0.6); wav.writeInt16LE(Math.round((L[i] / peak) * fade * 29000), 44 + i * 4); wav.writeInt16LE(Math.round((R[i] / peak) * fade * 29000), 46 + i * 4); }
writeFileSync(process.argv[2], wav);
if (process.argv[3]) for (let s = 0; s < LENGTH; s += 2) { let e = 0, top = 0; for (let i = s * RATE; i < Math.min(n, (s + 2) * RATE); i++) { const v = L[i] / peak * 0.885; e += v * v; top = Math.max(top, Math.abs(v)); } console.log(`${s}s`, (10 * Math.log10(e / RATE / 2)).toFixed(1), "dB, top", top.toFixed(2)); }
