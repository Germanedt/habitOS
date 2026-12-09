import type { Answers, Dimension, Question } from '@habitos/shared-types';

/**
 * PROVISIONAL. No es el cuestionario de zenApp ni lo reconstruye: son preguntas nuevas
 * sobre las dimensiones D01–D06. Al cambiarlas, sube QUESTIONNAIRE_VERSION.
 */
export const QUESTIONNAIRE_VERSION = 'provisional-1';

export const DIMENSIONS: Dimension[] = [
  { code: 'D01', title: 'Situación actual', description: 'Rutinas, hábitos y constancia' },
  { code: 'D02', title: 'Procrastinación', description: 'Qué cuesta empezar y por qué se aplaza' },
  { code: 'D03', title: 'Energía y atención', description: 'Energía, concentración y fatiga' },
  { code: 'D04', title: 'Organización', description: 'Planificación, prioridades y tiempo' },
  { code: 'D05', title: 'Objetivos y hábitos', description: 'Qué quieres mejorar' },
  { code: 'D06', title: 'Entorno y obstáculos', description: 'Distracciones y disponibilidad' },
];

const opts = (...pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

export const QUESTIONS: Question[] = [
  { id: 'q101', dimension: 'D01', type: 'single', text: '¿Cómo describirías tus rutinas ahora mismo?', options: opts(['none', 'Casi no tengo rutinas fijas'], ['some', 'Tengo algunas, pero se rompen a menudo'], ['stable', 'Son bastante estables']) },
  { id: 'q102', dimension: 'D01', type: 'scale', text: '¿Cuánto te cuesta mantener algo durante varias semanas?', scaleLabels: ['Nada', 'Muchísimo'] },
  { id: 'q103', dimension: 'D01', type: 'single', text: 'Cuando interrumpes un hábito, ¿qué suele pasar?', options: opts(['resume', 'Lo retomo en pocos días'], ['late', 'Tardo semanas en volver'], ['quit', 'Normalmente lo abandono']) },
  { id: 'q201', dimension: 'D02', type: 'scale', text: '¿Con qué frecuencia aplazas tareas importantes?', scaleLabels: ['Casi nunca', 'Casi siempre'] },
  { id: 'q202', dimension: 'D02', type: 'multi', text: '¿Qué suele dificultar que empieces?', options: opts(['unclear', 'No sé por dónde empezar'], ['big', 'La tarea parece demasiado grande'], ['boring', 'Me aburre o me desagrada'], ['perfect', 'Quiero hacerlo perfecto'], ['tired', 'Me falta energía'], ['distracted', 'Me distraigo antes de empezar']) },
  { id: 'q203', dimension: 'D02', type: 'text', optional: true, text: '¿Qué tarea estás posponiendo ahora?' },
  { id: 'q301', dimension: 'D03', type: 'scale', text: '¿Cómo es tu energía en un día normal?', scaleLabels: ['Muy baja', 'Muy alta'] },
  { id: 'q302', dimension: 'D03', type: 'single', text: '¿Cuándo te concentras mejor?', options: opts(['morning', 'Por la mañana'], ['afternoon', 'Por la tarde'], ['night', 'Por la noche'], ['varies', 'Varía mucho']) },
  { id: 'q303', dimension: 'D03', type: 'single', text: '¿Cuánto tiempo seguido sueles concentrarte?', options: opts(['short', 'Menos de 15 minutos'], ['mid', 'Entre 15 y 40 minutos'], ['long', 'Más de 40 minutos']) },
  { id: 'q401', dimension: 'D04', type: 'single', text: '¿Cómo planificas tu día?', options: opts(['none', 'No lo planifico'], ['head', 'Lo llevo en la cabeza'], ['written', 'Lo dejo por escrito']) },
  { id: 'q402', dimension: 'D04', type: 'scale', text: '¿Te cuesta decidir qué es prioritario?', scaleLabels: ['Nada', 'Mucho'] },
  { id: 'q501', dimension: 'D05', type: 'multi', text: '¿Qué áreas quieres mejorar?', options: opts(['health', 'Salud y actividad física'], ['learning', 'Aprendizaje'], ['work', 'Trabajo o proyectos'], ['home', 'Hogar y orden'], ['rest', 'Descanso'], ['relations', 'Relaciones']) },
  { id: 'q502', dimension: 'D05', type: 'text', text: '¿En qué persona quieres convertirte?', help: 'Por ejemplo: «alguien que aprende continuamente».' },
  { id: 'q503', dimension: 'D05', type: 'text', optional: true, text: '¿Qué comportamiento concreto te gustaría repetir?' },
  { id: 'q601', dimension: 'D06', type: 'multi', text: '¿Qué te interrumpe con más frecuencia?', options: opts(['phone', 'El móvil y las notificaciones'], ['people', 'Otras personas'], ['noise', 'Ruido o falta de espacio'], ['schedule', 'Horarios cambiantes'], ['nothing', 'Nada destacable']) },
  { id: 'q602', dimension: 'D06', type: 'single', text: '¿Cuánto tiempo puedes dedicar al día a nuevos hábitos?', options: opts(['min', 'Menos de 15 minutos'], ['mid', 'Entre 15 y 45 minutos'], ['max', 'Más de 45 minutos']) },
];

export function isAnswered(q: Question, answers: Answers): boolean {
  const v = answers[q.id];
  if (v === undefined) return false;
  const values = q.options?.map((o) => o.value) ?? [];
  if (q.type === 'scale') return typeof v === 'number' && v >= 1 && v <= 5;
  if (q.type === 'single') return typeof v === 'string' && values.includes(v);
  if (q.type === 'multi') return Array.isArray(v) && v.length > 0 && v.every((x) => values.includes(x));
  return typeof v === 'string' && v.trim().length > 0;
}

/** Descarta ids desconocidos y valores que no encajan con el tipo; los vacíos se eliminan. */
export function cleanAnswers(answers: Answers): Answers {
  return Object.fromEntries(QUESTIONS.filter((q) => isAnswered(q, answers)).map((q) => [q.id, answers[q.id]]));
}

export const missingQuestions = (answers: Answers) => QUESTIONS.filter((q) => !q.optional && !isAnswered(q, answers));
export const progress = (answers: Answers) => {
  const req = QUESTIONS.filter((q) => !q.optional);
  return Math.round((100 * (req.length - missingQuestions(answers).length)) / req.length);
};
export function answerLabel(q: Question, answers: Answers): string {
  const v = answers[q.id];
  if (v === undefined) return 'Sin respuesta';
  if (q.type === 'scale') return `${v} de 5`;
  const label = (x: string) => q.options?.find((o) => o.value === x)?.label ?? x;
  return Array.isArray(v) ? v.map(label).join(', ') : label(String(v));
}
