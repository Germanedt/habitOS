import { z } from 'zod';

const text = (max = 500) => z.string().trim().max(max).default('');
const required = (label: string, max = 120) => z.string().trim().min(1, `${label}: campo obligatorio`).max(max);
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida')
  .refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d), 'Fecha no válida');
export const timezoneSchema = z.string().refine((tz) => {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
}, 'Zona horaria no válida');

export const profileSchema = z.object({ displayName: required('Nombre', 60), identityStatement: text(), timezone: timezoneSchema });
export const deleteDataSchema = z.object({ confirm: z.literal('ELIMINAR', { errorMap: () => ({ message: 'Escribe ELIMINAR para confirmar' }) }) });

export const goalSchema = z.object({
  title: required('Título'), description: text(), identity: text(), area: text(60),
  priority: z.boolean().default(false), status: z.enum(['ACTIVE', 'ACHIEVED', 'ARCHIVED']).default('ACTIVE'),
});

export const habitSchema = z.object({
  name: required('Nombre'), description: text(), identity: text(),
  cue: text(), context: text(), craving: text(), reward: text(),
  targetAction: required('Acción objetivo', 200), minimumAction: required('Acción mínima', 200), unit: text(30),
  obstacles: text(), alternative: text(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'CUSTOM']),
  scheduledDays: z.array(z.number().int().min(1).max(7)).max(7).default([])
    .transform((d) => [...new Set(d)].sort() as (1 | 2 | 3 | 4 | 5 | 6 | 7)[]),
  timesPerWeek: z.number().int().min(1).max(7).default(3),
  goalIds: z.array(z.string().uuid()).max(20).default([]),
}).refine((h) => h.frequency !== 'CUSTOM' || h.scheduledDays.length > 0, { message: 'Elige al menos un día', path: ['scheduledDays'] });

export const habitStatusSchema = z.object({ status: z.enum(['ACTIVE', 'PAUSED', 'ARCHIVED']) });
export const logSchema = z.object({ status: z.enum(['COMPLETE', 'PARTIAL', 'NOT_DONE']), notes: text() });

export const diagnosisSaveSchema = z.object({
  answers: z.record(z.string().max(20), z.union([z.string().max(1000), z.array(z.string().max(60)).max(20), z.number().int().min(1).max(5)])),
  currentSection: z.number().int().min(0).max(6),
});
export const decisionSchema = z.object({ status: z.enum(['ACCEPTED', 'DISMISSED', 'PENDING']), customAction: z.string().trim().max(300).optional() });

export const focusStartSchema = z.object({ task: required('Tarea', 200), blocker: text(300), firstAction: required('Primera acción', 200), plannedMinutes: z.number().int().min(1).max(180) });
export const focusEndSchema = z.object({ status: z.enum(['COMPLETED', 'PARTIAL', 'ABANDONED']), notes: text() });

export const reviewSchema = z.object({
  type: z.enum(['DAILY', 'WEEKLY']), energyLevel: z.number().int().min(1).max(5).nullable().default(null),
  mood: text(60), achievements: text(2000), obstacles: text(2000), improvements: text(2000),
});
