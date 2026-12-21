import { describe, expect, it } from "vitest";
import { ALARM_RATE, alarmCycle } from "./alarmSynth";

const KINDS = ["fire", "biohazard", "nuclear", "bomb", "seismic", "power"];
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (x: Float32Array, from: number, to: number) => {
  const a = Math.round(from * ALARM_RATE);
  const b = Math.round(to * ALARM_RATE);
  let sum = 0;
  for (let i = a; i < b; i++) sum += x[i]! * x[i]!;
  return Math.sqrt(sum / (b - a));
};
describe("the alarms", () => {
  it("each kind has a loop of its own that is audible, finite, under full scale and at least a second and a half", () => {
    const loops = KINDS.map((kind) => alarmCycle(kind));
    loops.forEach((x, i) => {
      expect(x.length, KINDS[i]).toBeGreaterThanOrEqual(ALARM_RATE * 1.5);
      expect(x.every(Number.isFinite), KINDS[i]).toBe(true);
      expect(peak(x), KINDS[i]).toBeLessThanOrEqual(0.9001);
      expect(peak(x), KINDS[i]).toBeGreaterThan(0.8);
    });
    for (let i = 0; i < loops.length; i++) for (let j = i + 1; j < loops.length; j++) expect(loops[i]).not.toEqual(loops[j]);
  });

  it("repeat without a click: the jump from the end back to the start is no bigger than the sound's own steepest step", () => {
    for (const kind of KINDS) {
      const x = alarmCycle(kind);
      let steepest = 0;
      for (let i = 1; i < x.length; i++) steepest = Math.max(steepest, Math.abs(x[i]! - x[i - 1]!));
      expect(Math.abs(x[0]! - x[x.length - 1]!), kind).toBeLessThanOrEqual(2 * steepest);
    }
  });

  it("each loop is an exact cell of its pattern", () => {
    const seconds = (kind: string) => alarmCycle(kind).length / ALARM_RATE;
    expect(seconds("fire")).toBeCloseTo(4, 2);
    expect(seconds("bomb")).toBeCloseTo(2, 2);
    expect(seconds("biohazard")).toBeCloseTo(2.4, 2);
    expect(seconds("seismic")).toBeCloseTo(1.6, 2);
  });

  it("fire is the evacuation rhythm: three pulses a second apart, then a long rest, each standing out from a quiet held tone", () => {
    const x = alarmCycle("fire");
    expect(x.length).toBe(ALARM_RATE * 4);
    for (const start of [0, 1, 2]) expect(rms(x, start + 0.05, start + 0.45)).toBeGreaterThan(2 * rms(x, start + 0.7, start + 0.95));
    expect(rms(x, 0.05, 0.45)).toBeGreaterThan(2 * rms(x, 2.7, 3.95));
  });

  it("bomb is four pulses, one a beat, each followed by a short rest", () => {
    const x = alarmCycle("bomb");
    for (const beat of [0, 0.5, 1, 1.5]) expect(rms(x, beat + 0.05, beat + 0.33)).toBeGreaterThan(3 * rms(x, beat + 0.4, beat + 0.48));
  });

  it("seismic and biohazard keep their rest: a beat of quiet at the end of the cell", () => {
    expect(rms(alarmCycle("seismic"), 1.25, 1.55)).toBeLessThan(0.05);
    expect(rms(alarmCycle("biohazard"), 1.9, 2.35)).toBeLessThan(0.05);
  });

  it("a kind from a newer server still sounds, like a fire", () => {
    expect(alarmCycle("alien-landing")).toEqual(alarmCycle("fire"));
  });

  it("are the same at any rate", () => {
    expect(alarmCycle("seismic", 16_000).length).toBeCloseTo(16_000 * 1.6, -1);
    expect(alarmCycle("seismic", 16_000).every(Number.isFinite)).toBe(true);
  });
});
