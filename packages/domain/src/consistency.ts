import type { ConsistencyStats, HabitLog, ScheduleVersion } from '@habitos/shared-types';
import { addDays, weekday, weekStart } from './dates';

/** Una acción parcial cuenta la mitad. Regla provisional de HabitOS (no procede del libro). */
export const PARTIAL_WEIGHT = 0.5;

/** Versión de planificación vigente en una fecha. Permite editar o pausar sin reescribir el pasado. */
export function versionOn(versions: ScheduleVersion[], date: string): ScheduleVersion | null {
  let found: ScheduleVersion | null = null;
  for (const v of versions) if (v.effectiveFrom <= date && (!found || v.effectiveFrom >= found.effectiveFrom)) found = v;
  return found;
}

export function isScheduled(versions: ScheduleVersion[], date: string): boolean {
  const v = versionOn(versions, date);
  if (!v || !v.active) return false;
  return v.frequency !== 'CUSTOM' || v.scheduledDays.includes(weekday(date));
}

export function computeStats(versions: ScheduleVersion[], logs: HabitLog[], from: string, today: string, until: string = today): ConsistencyStats {
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const s: ConsistencyStats = { opportunities: 0, complete: 0, partial: 0, missed: 0, consistency: null, interruptions: 0, recoveries: 0 };
  const weeks = new Map<string, string[]>();
  let interrupted = false;
  const count = (status: 'COMPLETE' | 'PARTIAL' | 'MISSED') => {
    s.opportunities++;
    if (status === 'MISSED') { s.missed++; if (!interrupted) s.interruptions++; interrupted = true; return; }
    if (status === 'COMPLETE') s.complete++; else s.partial++;
    if (interrupted) s.recoveries++;
    interrupted = false;
  };
  const flushWeek = (monday: string, days: string[]) => {
    // Frecuencia semanal: las oportunidades son "N veces por semana", no días concretos.
    const target = versionOn(versions, days[days.length - 1])!.timesPerWeek;
    const done = days.map((d) => byDate.get(d)).filter((l): l is HabitLog => !!l && l.status !== 'NOT_DONE').slice(0, target);
    const sunday = addDays(monday, 6);
    let missed: number;
    if (sunday >= today) {
      const remaining = 7 - weekday(today) + (byDate.has(today) ? 0 : 1);
      missed = Math.max(0, target - done.length - remaining);
      missed = Math.min(missed, Math.max(0, days.length - done.length));
    } else {
      // Semanas incompletas (alta, pausa o inicio del periodo) se prorratean.
      missed = Math.max(0, Math.floor((target * days.length) / 7) - done.length);
    }
    for (let i = 0; i < missed; i++) count('MISSED');
    done.forEach((l) => count(l.status as 'COMPLETE' | 'PARTIAL'));
  };
  for (let d = from; d <= until; d = addDays(d, 1)) {
    if (!isScheduled(versions, d)) continue;
    if (versionOn(versions, d)!.frequency === 'WEEKLY') {
      const key = weekStart(d);
      weeks.set(key, [...(weeks.get(key) ?? []), d]);
      continue;
    }
    const log = byDate.get(d);
    if (!log && d === today) continue; // el día en curso nunca cuenta como incumplido
    count(!log || log.status === 'NOT_DONE' ? 'MISSED' : log.status);
  }
  weeks.forEach((days, monday) => flushWeek(monday, days));
  if (s.opportunities > 0) s.consistency = (s.complete + s.partial * PARTIAL_WEIGHT) / s.opportunities;
  return s;
}

export function sumStats(list: ConsistencyStats[]): ConsistencyStats {
  const t: ConsistencyStats = { opportunities: 0, complete: 0, partial: 0, missed: 0, consistency: null, interruptions: 0, recoveries: 0 };
  for (const s of list) for (const k of ['opportunities', 'complete', 'partial', 'missed', 'interruptions', 'recoveries'] as const) t[k] += s[k];
  if (t.opportunities) t.consistency = (t.complete + t.partial * PARTIAL_WEIGHT) / t.opportunities;
  return t;
}
