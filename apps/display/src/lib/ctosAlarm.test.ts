import { describe, expect, it } from "vitest";
import { ctosAlarmFor } from "./ctosAlarm";

describe("ctosAlarmFor", () => {
  it("plays a campus loop for each alarm of ctOS", () => {
    expect(ctosAlarmFor("lockdown", false)).toEqual({ kind: "ctos-lockdown", level: 0.85 });
    expect(ctosAlarmFor("shutdown", false)?.kind).toBe("ctos-shutdown");
    expect(ctosAlarmFor("notice", false)?.kind).toBe("ctos-notice");
  });
  it("keeps a mere warning silent in quiet hours, but not an emergency", () => {
    expect(ctosAlarmFor("notice", true)).toBeNull();
    expect(ctosAlarmFor("lockdown", true)).not.toBeNull();
    expect(ctosAlarmFor("shutdown", true)).not.toBeNull();
  });
  it("uses the volume ctOS set for this kind of device, and is silent at zero", () => {
    expect(ctosAlarmFor("lockdown", false, 35)).toEqual({ kind: "ctos-lockdown", level: 0.35 });
    expect(ctosAlarmFor("shutdown", false, 100)?.level).toBe(1);
    expect(ctosAlarmFor("lockdown", false, 0)).toBeNull();
  });
  it("is silent for a screen without an alarm or with one it does not know", () => {
    expect(ctosAlarmFor(undefined, false)).toBeNull();
    expect(ctosAlarmFor("siren", false)).toBeNull();
  });
});
