import { Cap, CapSlot } from '../core/api';

/** A time of day as the learner reads it: 19 h 30 in French, 7:30 pm in English. */
export function clockTime(time: string, lang: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  if (lang.startsWith('fr')) {
    return minutes === 0 ? `${hours} h` : `${hours} h ${String(minutes).padStart(2, '0')}`;
  }
  const half = hours >= 12 ? 'pm' : 'am';
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return minutes === 0 ? `${hour} ${half}` : `${hour}:${String(minutes).padStart(2, '0')} ${half}`;
}

/** A stretch of time: 19 h 30 – 22 h 30. */
export function slotText(slot: CapSlot, lang: string): string {
  return `${clockTime(slot.start, lang)} – ${clockTime(slot.end, lang)}`;
}

/** A length of time: 45 min, 1 h 30 (1 h 30 min in English), 2 h. */
export function duration(minutes: number, lang: string): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  if (rest === 0) {
    return `${hours} h`;
  }
  return lang.startsWith('fr') ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h ${rest} min`;
}

/** A pace: × 1,5 in French, × 1.5 in English. */
export function paceText(factor: number, lang: string): string {
  return `× ${factor.toLocaleString(lang, { maximumFractionDigits: 2 })}`;
}

function date(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

function capitalised(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** Saturday 12, Samedi 12. */
export function dayName(day: string, lang: string): string {
  const at = date(day);
  const weekday = at.toLocaleDateString(lang, { weekday: 'long' });
  return capitalised(lang.startsWith('fr') ? `${weekday} ${at.getDate()}` : `${weekday} ${at.getDate()}`);
}

/** Saturday 12 December, Samedi 12 décembre. */
export function fullDay(day: string, lang: string): string {
  const at = date(day);
  const weekday = at.toLocaleDateString(lang, { weekday: 'long' });
  const month = at.toLocaleDateString(lang, { month: 'long' });
  return capitalised(lang.startsWith('fr') ? `${weekday} ${at.getDate()} ${month}` : `${weekday} ${at.getDate()} ${month}`);
}

/** Sat 12, sam. 12: for a narrow column. */
export function shortDay(day: string, lang: string): [string, string] {
  const at = date(day);
  return [at.toLocaleDateString(lang, { weekday: 'short' }), String(at.getDate())];
}

/** The days from {@code from} to {@code to}. */
export function daysBetween(from: string, to: string): number {
  return Math.round((date(to).getTime() - date(from).getTime()) / 86_400_000);
}

/** The weekday of a day, 1 Monday to 7 Sunday. */
export function weekday(day: string): number {
  return ((date(day).getDay() + 6) % 7) + 1;
}

/** The free time the learner set for a day: its exception, else its day of the week. */
export function slotsOf(cap: Cap, day: string): CapSlot[] {
  return cap.exceptions.find((exception) => exception.day === day)?.slots ?? cap.week.find((entry) => entry.weekday === weekday(day))?.slots ?? [];
}

/** Whether a stretch of time starts late enough to call it the evening. */
export function isEvening(slots: CapSlot[]): boolean {
  return slots.length > 0 && slots[0].start >= '17:00';
}

/** A day name inside a sentence: French writes the weekday in small letters, English keeps its capital. */
export function midSentence(text: string, lang: string): string {
  return lang.startsWith('fr') ? text.toLocaleLowerCase(lang) : text;
}
