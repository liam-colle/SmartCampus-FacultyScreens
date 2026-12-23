/**
 * English is written day first on a campus in Europe ("6 November 2026"), whatever the variant the browser reports;
 * any other language follows the browser.
 */
import { dateLocale } from "./i18n";

// Built when used: the language is only known once the server has sent it.
export const timeOf = (ms: number): string => new Intl.DateTimeFormat(dateLocale(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms));
export const range = (start: number, end: number): string => `${timeOf(start)} – ${timeOf(end)}`;

export function dateParts(ms: number): { weekday: string; date: string } {
  const d = new Date(ms);
  return {
    weekday: new Intl.DateTimeFormat(dateLocale(), { weekday: "long" }).format(d),
    date: new Intl.DateTimeFormat(dateLocale(), { day: "numeric", month: "long", year: "numeric" }).format(d),
  };
}
