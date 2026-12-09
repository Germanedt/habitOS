import { describe, expect, it } from 'vitest';
import type { HabitLog, ScheduleVersion } from '@habitos/shared-types';
import { computeStats, isScheduled } from './consistency';
import { localDate, weekday } from './dates';
import { QUESTIONS, cleanAnswers, missingQuestions, progress } from './questionnaire';
import { buildRecommendations } from './recommendations';

const v = (p: Partial<ScheduleVersion> = {}): ScheduleVersion => ({ effectiveFrom: '2026-11-02', frequency: 'DAILY', scheduledDays: [], timesPerWeek: 3, active: true, ...p });
const log = (date: string, status: HabitLog['status'] = 'COMPLETE'): HabitLog => ({ date, status, notes: '' });

describe('fechas', () => {
  it('respeta la zona horaria del perfil', () => {
    const now = new Date('2026-12-03T23:30:00Z');
    expect(localDate('Europe/Madrid', now)).toBe('2026-12-04');
    expect(localDate('America/Bogota', now)).toBe('2026-12-03');
    expect(weekday('2026-12-06')).toBe(7);
  });
});

describe('consistencia', () => {
  it('no cuenta días no programados', () => {
    const s = computeStats([v({ frequency: 'CUSTOM', scheduledDays: [1, 3] })], [log('2026-11-02'), log('2026-11-04')], '2026-11-02', '2026-11-08');
    expect(s).toMatchObject({ opportunities: 2, missed: 0, consistency: 1 });
  });
  it('hoy sin registro queda pendiente, no incumplido', () => {
    expect(computeStats([v()], [log('2026-11-02')], '2026-11-02', '2026-11-03').opportunities).toBe(1);
  });
  it('distingue parcial y mide la recuperación', () => {
    const s = computeStats([v()], [log('2026-11-02'), log('2026-11-04', 'PARTIAL')], '2026-11-02', '2026-11-04');
    expect(s).toMatchObject({ opportunities: 3, complete: 1, partial: 1, missed: 1, interruptions: 1, recoveries: 1, consistency: 0.5 });
  });
  it('una pausa no genera incumplimientos', () => {
    const versions = [v(), v({ effectiveFrom: '2026-11-03', active: false }), v({ effectiveFrom: '2026-11-08' })];
    expect(isScheduled(versions, '2026-11-05')).toBe(false);
    expect(computeStats(versions, [log('2026-11-02'), log('2026-11-08')], '2026-11-02', '2026-11-08').missed).toBe(0);
  });
  it('semanal: cuenta veces por semana', () => {
    const s = computeStats([v({ frequency: 'WEEKLY' })], [log('2026-11-02'), log('2026-11-05')], '2026-11-02', '2026-11-10');
    expect(s).toMatchObject({ opportunities: 3, complete: 2, missed: 1 });
  });
  it('semanal: la semana en curso solo penaliza lo ya imposible', () => {
    expect(computeStats([v({ frequency: 'WEEKLY' })], [], '2026-11-02', '2026-11-04').opportunities).toBe(0);
    expect(computeStats([v({ frequency: 'WEEKLY' })], [], '2026-11-02', '2026-11-07').missed).toBe(1);
  });
  it('sin oportunidades no inventa un porcentaje', () => {
    expect(computeStats([v()], [], '2026-11-02', '2026-11-02').consistency).toBeNull();
  });
});

describe('diagnóstico', () => {
  it('cubre las seis dimensiones y descarta respuestas inválidas', () => {
    expect(new Set(QUESTIONS.map((q) => q.dimension)).size).toBe(6);
    expect(cleanAnswers({ q101: 'inventado', q102: 3, zzz: 'x', q502: '  ' })).toEqual({ q102: 3 });
    expect(progress({})).toBe(0);
    expect(missingQuestions({}).length).toBe(QUESTIONS.filter((q) => !q.optional).length);
  });
  it('explica cada recomendación y limita la cantidad', () => {
    const recs = buildRecommendations({ q101: 'none', q103: 'quit', q201: 5, q301: 1, q303: 'short', q401: 'none', q501: ['health'], q601: ['phone'] });
    expect(recs).toHaveLength(5);
    expect(recs.every((r) => r.because.length > 0)).toBe(true);
    expect(recs.at(-1)!.id).toBe('start-small');
    expect(buildRecommendations({})).toEqual([]);
  });
});
