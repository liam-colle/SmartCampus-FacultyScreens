/**
 * What a ctOS screen sounds while it is open: the alarms of ctOS itself, the ones the robots play, as loops that ship in the
 * page (`alarmSamples.ts`, made from the synthesis of the robot), so nothing is downloaded and it works with the network down:
 *  - notice: the six rough beeps, a warning that somebody is about to enter a code;
 *  - shutdown: the same beeps, once per 1.3 seconds, for the isolation of the AI network;
 *  - lockdown: three hard pulses and a long growl, in a cell of two seconds, for the central lockdown.
 */
export type CtosAlarmName = "notice" | "shutdown" | "lockdown";

export const CTOS_ALARMS: Record<CtosAlarmName, { kind: string; level: number; quietHours: boolean }> = {
  notice: { kind: "ctos-notice", level: 0.4, quietHours: true },
  shutdown: { kind: "ctos-shutdown", level: 0.7, quietHours: false },
  lockdown: { kind: "ctos-lockdown", level: 0.85, quietHours: false },
};

/** The alarm to sound for a ctOS screen, at the volume ctOS set if it did, or null when it has none or the quiet hours keep a mere warning silent. */
export function ctosAlarmFor(alarm: string | undefined, inQuietHours: boolean, volume?: number): { kind: string; level: number } | null {
  const entry = alarm ? CTOS_ALARMS[alarm as CtosAlarmName] : undefined;
  if (!entry || (inQuietHours && entry.quietHours)) return null;
  // The level ctOS set for this kind of device, 0 to 100, replaces the default of the page. 0 is silent on purpose.
  const level = volume === undefined ? entry.level : Math.min(1, Math.max(0, volume / 100));
  return level > 0 ? { kind: entry.kind, level } : null;
}
