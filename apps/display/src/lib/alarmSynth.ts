import { ALARM_SAMPLES } from "./alarmSamples";

/**
 * The alarm of each kind of emergency, as one loop of samples. The loops are the campus alarms: each was made from the campus
 * sound files (cut, re-pitched and layered into a new sound) and is cut to an exact loop cell, whose end runs into its start
 * without a click, with every gap in the pattern a whole number of beats. They are embedded in the page (`alarmSamples.ts`), so
 * the alarm works with the network down, starts at once and cannot be changed in transit. The door units play the same files
 * (`AlarmSynth.kt`): keep the two in step.
 *
 * The file keeps its old name and its two entry points, `ALARM_RATE` and `alarmCycle`, which the player uses. Before the
 * campus alarms the loops were drawn from oscillators here.
 *
 * What each kind is:
 *  - fire: three pulses a second apart, then a long rest, the evacuation rhythm, over a quiet held tone;
 *  - bomb: four pulses, one a beat at 120 bpm, each with a short rest after it;
 *  - biohazard: one slow sweep over three beats and a beat of rest, at 100 bpm;
 *  - nuclear: three overlapping blasts over a held low drone;
 *  - seismic: three short warble bursts and a beat of rest, at 150 bpm;
 *  - power: a soft beep pattern that fades into a quiet held tone, nobody is in danger.
 */
export const ALARM_RATE = 22_050;

/** Headroom under full scale, so a speaker amplifier does not clip the loudest note. */
const PEAK = 0.9;

/** The kind that sounds for a kind a newer server invents: it is still an alarm. */
const FALLBACK_KIND = "fire";

const decoded = new Map<string, Float32Array<ArrayBuffer>>();

/** The samples of a mono 16-bit PCM WAV at ALARM_RATE, as floats in [-1, 1]. The files are ours, so anything else is a build mistake. */
function readPcm16(base64: string): Float32Array<ArrayBuffer> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (bytes.length < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("An alarm file is not a WAV file");
  let offset = 12;
  let rate = 0;
  while (offset + 8 <= bytes.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    if (id === "fmt ") {
      if (view.getUint16(offset + 8, true) !== 1 || view.getUint16(offset + 10, true) !== 1 || view.getUint16(offset + 22, true) !== 16) {
        throw new Error("An alarm file is not mono 16-bit PCM");
      }
      rate = view.getUint32(offset + 12, true);
    }
    if (id === "data") {
      if (rate !== ALARM_RATE) throw new Error(`An alarm file is at ${rate} Hz, not ${ALARM_RATE} Hz`);
      const count = Math.floor(Math.min(size, bytes.length - offset - 8) / 2);
      const out = new Float32Array(count);
      for (let i = 0; i < count; i++) out[i] = view.getInt16(offset + 8 + i * 2, true) / 32768;
      return out;
    }
    offset += 8 + size + (size & 1);
  }
  throw new Error("An alarm file has no sound in it");
}

/** Sets a loop to the headroom, whatever level it was made at. */
function normalise(samples: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  let max = 1e-9;
  for (const v of samples) max = Math.max(max, Math.abs(v));
  return samples.map((v) => (v / max) * PEAK);
}

/**
 * Changes the rate of a loop. Going down, each new sample is the average of the old ones it covers, so detail the lower rate
 * cannot carry is smoothed away and not folded back as noise; going up, neighbours are interpolated.
 */
function resample(input: Float32Array<ArrayBuffer>, from: number, to: number): Float32Array<ArrayBuffer> {
  const ratio = from / to;
  const out = new Float32Array(Math.max(1, Math.round(input.length / ratio)));
  for (let i = 0; i < out.length; i++) {
    const start = i * ratio;
    if (ratio > 1) {
      const first = Math.floor(start);
      const last = Math.min(input.length, Math.max(first + 1, Math.ceil(start + ratio)));
      let sum = 0;
      for (let k = first; k < last; k++) sum += input[k]!;
      out[i] = sum / (last - first);
    } else {
      const k = Math.floor(start);
      const frac = start - k;
      out[i] = input[k]! * (1 - frac) + (input[Math.min(k + 1, input.length - 1)] ?? 0) * frac;
    }
  }
  return out;
}

/** One loop of the alarm of `kind`. A kind a newer server invents is still an alarm: it sounds like a fire. */
export function alarmCycle(kind: string, rate = ALARM_RATE): Float32Array<ArrayBuffer> {
  const key = kind in ALARM_SAMPLES ? kind : FALLBACK_KIND;
  let loop = decoded.get(key);
  if (!loop) {
    loop = normalise(readPcm16(ALARM_SAMPLES[key]!));
    decoded.set(key, loop);
  }
  return rate === ALARM_RATE ? loop.slice() : resample(loop, ALARM_RATE, rate);
}
