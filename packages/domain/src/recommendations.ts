import type { Answers, Recommendation } from '@habitos/shared-types';
import { QUESTIONS, answerLabel } from './questionnaire';

type Rule = Omit<Recommendation, 'because'> & { triggers: [string, (v: unknown) => boolean][] };
const is = (...x: string[]) => (v: unknown) => typeof v === 'string' && x.includes(v);
const has = (...x: string[]) => (v: unknown) => Array.isArray(v) && v.some((i) => x.includes(i));
const atLeast = (n: number) => (v: unknown) => typeof v === 'number' && v >= n;
const atMost = (n: number) => (v: unknown) => typeof v === 'number' && v <= n;

/** Reglas transparentes y deterministas, en orden de prioridad. Sin puntuaciones opacas ni IA. */
const RULES: Rule[] = [
  { id: 'first-step', title: 'Define la primera acción física', principle: 'Hacerlo sencillo', action: 'Antes de cada tarea que se resista, escribe una acción de dos minutos, como «abrir el proyecto».',
    triggers: [['q202', has('unclear', 'big', 'perfect')], ['q201', atLeast(4)]] },
  { id: 'recovery', title: 'Prepara un plan de regreso', principle: 'Reflexión antes que culpa', action: 'Para cada hábito, decide de antemano la versión mínima con la que volverás después de una pausa.',
    triggers: [['q103', is('late', 'quit')], ['q102', atLeast(4)]] },
  { id: 'phone', title: 'Aleja el móvil al empezar', principle: 'Hacerlo difícil (distracciones)', action: 'Durante una sesión de enfoque, deja el móvil fuera del escritorio y sin notificaciones.',
    triggers: [['q601', has('phone')], ['q202', has('distracted')]] },
  { id: 'anchor', title: 'Ancla un hábito a una rutina', principle: 'Hacerlo obvio', action: 'Completa la frase «Después de ___, haré ___» con algo que ya haces cada día.',
    triggers: [['q101', is('none', 'some')], ['q601', has('schedule')]], suggestedHabit: { cue: 'Después de desayunar' } },
  { id: 'energy', title: 'Reserva tu mejor momento', principle: 'Respetar el contexto', action: 'Coloca la tarea más exigente en la franja en la que mejor te concentras y usa versiones mínimas en días de poca energía.',
    triggers: [['q301', atMost(2)], ['q202', has('tired')]] },
  { id: 'short-blocks', title: 'Empieza con bloques cortos', principle: 'Consistencia antes que intensidad', action: 'Haz sesiones de 10 minutos y amplíalas solo cuando te resulten cómodas.',
    triggers: [['q303', is('short')], ['q602', is('min')]] },
  { id: 'one-priority', title: 'Elige una sola prioridad diaria', principle: 'Simplicidad antes que complejidad', action: 'Cada noche o cada mañana, escribe la única tarea que quieres sacar adelante.',
    triggers: [['q401', is('none', 'head')], ['q402', atLeast(4)]], suggestedHabit: { name: 'Elegir la prioridad del día', targetAction: 'Escribir la prioridad y su primera acción', minimumAction: 'Escribir una línea', frequency: 'DAILY' } },
  { id: 'enjoy', title: 'Hazlo más apetecible', principle: 'Hacerlo atractivo', action: 'Combina la tarea que te desagrada con algo que disfrutes, como una música concreta.',
    triggers: [['q202', has('boring')]] },
  { id: 'start-small', title: 'Empieza con un solo hábito', principle: 'Progreso antes que perfección', action: 'Elige un comportamiento, define su acción mínima y obsérvalo dos semanas antes de añadir otro.',
    triggers: [['q501', (v) => Array.isArray(v) && v.length > 0]] },
];

export const MAX_RECOMMENDATIONS = 5;

export function buildRecommendations(answers: Answers): Recommendation[] {
  const out: Recommendation[] = [];
  for (const { triggers, ...rule } of RULES) {
    const because = triggers.filter(([id, test]) => test(answers[id])).map(([id]) => {
      const q = QUESTIONS.find((x) => x.id === id)!;
      return `${q.text} → ${answerLabel(q, answers)}`;
    });
    if (!because.length) continue;
    const habit = rule.id === 'start-small' && typeof answers.q503 === 'string'
      ? { name: answers.q503.slice(0, 120), identity: String(answers.q502 ?? '') } : rule.suggestedHabit;
    out.push({ ...rule, suggestedHabit: habit, because });
  }
  // «Empezar con un solo hábito» siempre se conserva si aplica.
  if (out.length <= MAX_RECOMMENDATIONS) return out;
  const last = out.find((r) => r.id === 'start-small');
  return last ? [...out.filter((r) => r !== last).slice(0, MAX_RECOMMENDATIONS - 1), last] : out.slice(0, MAX_RECOMMENDATIONS);
}
