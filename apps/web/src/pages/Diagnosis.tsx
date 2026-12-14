import { Accordion, AccordionDetails, AccordionSummary, Box, Button, ButtonBase, Checkbox, Chip, FormControlLabel, FormGroup, Radio, RadioGroup, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DIMENSIONS, QUESTIONS, answerLabel, missingQuestions, progress } from '@habitos/domain';
import type { Answers, AnswerValue, Diagnosis, Question, Recommendation } from '@habitos/shared-types';
import { api, useApi } from '../api';
import { Empty, Loading, Page, Panel, useAction } from '../ui';

const SUMMARY = DIMENSIONS.length;

/** `gate`: primer acceso o diagnóstico de hace más de un mes; no se puede salir. `repeat`: desde Mis preferencias; se puede cancelar. */
export type DiagnosisMode = 'gate' | 'repeat';
export const STALE_DAYS = 30;
export const needsDiagnosis = (lastCompletedAt: string | null) => !lastCompletedAt || Date.now() - new Date(lastCompletedAt).getTime() > STALE_DAYS * 24 * 3600 * 1000;

export default function DiagnosisPage({ mode, onDone }: { mode: DiagnosisMode; onDone: () => void }) {
  const { data, error, reload } = useApi<{ diagnosis: Diagnosis | null }>('/diagnosis');
  if (!data) return <Loading error={error} retry={reload} />;
  return <Wizard initial={data.diagnosis} mode={mode} onDone={onDone} />;
}

function Wizard({ initial, mode, onDone }: { initial: Diagnosis | null; mode: DiagnosisMode; onDone: () => void }) {
  // Repetir siempre empieza de cero (sin respuestas previas, para no influir); el diagnóstico anterior se conserva
  // hasta que el nuevo se complete (la API crea una versión nueva al guardar y reutiliza el borrador).
  const fresh = mode === 'repeat' || !!initial?.completedAt;
  const [diag, setDiag] = useState(fresh ? null : initial);
  const [answers, setAnswers] = useState<Answers>(fresh ? {} : initial?.answers ?? {});
  const [step, setStep] = useState(fresh ? 0 : initial?.currentSection ?? 0);
  const nav = useNavigate();
  const [state, setState] = useState<'idle' | 'pending' | 'saved' | 'error'>('idle');
  const dirty = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const run = useAction();

  // Los guardados se encadenan para que una respuesta antigua nunca pise a una nueva.
  const save = (a: Answers, s: number) => {
    dirty.current = false;
    const p = queue.current.catch(() => {}).then(async () => {
      const r = await api<{ diagnosis: Diagnosis }>('/diagnosis', 'PUT', { answers: a, currentSection: s });
      setDiag(r.diagnosis); setState('saved');
    });
    queue.current = p;
    return p.catch((e) => { dirty.current = true; setState('error'); throw e; });
  };
  const latest = useRef({ answers, step }); latest.current = { answers, step };
  useEffect(() => {
    if (!dirty.current) return;
    setState('pending');
    // Si otra acción ya guardó estos cambios, no se repite: reescribiría un diagnóstico recién completado.
    const t = setTimeout(() => { if (dirty.current) void save(latest.current.answers, latest.current.step).catch(() => {}); }, 700);
    return () => clearTimeout(t);
  }, [answers]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (dirty.current) void save(latest.current.answers, latest.current.step).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (id: string, v: AnswerValue) => { dirty.current = true; setAnswers((a) => ({ ...a, [id]: v })); };
  const go = (s: number) => { setStep(s); window.scrollTo(0, 0); if (dirty.current || (!diag?.completedAt && s < SUMMARY && Object.keys(answers).length)) void run(() => save(answers, s)); };
  const complete = () => run(async () => {
    if (dirty.current || !diag) await save(answers, SUMMARY); else await queue.current;
    setDiag((await api<{ diagnosis: Diagnosis }>('/diagnosis/complete', 'POST')).diagnosis);
  }, 'Diagnóstico completado');
  const missing = missingQuestions(answers);
  const status = { idle: '', pending: 'Guardando…', saved: 'Guardado', error: 'No se ha podido guardar' }[state];

  return (
    <Page title="Diagnóstico" subtitle="Para conocer tu punto de partida. No es una evaluación clínica."
      action={mode === 'repeat' && !diag?.completedAt ? <Button onClick={() => nav('/sistema')}>Cancelar</Button> : undefined}>
      <Stepper step={step} done={[...DIMENSIONS.map((d) => !missing.some((q) => q.dimension === d.code)), !!diag?.completedAt]} labels={[...DIMENSIONS.map((d) => d.title), 'Resumen']} status={status} onGo={go} />
      {step < SUMMARY ? (
        <>
          <Panel title={DIMENSIONS[step].title}>
            <Typography color="text.secondary">{DIMENSIONS[step].description}</Typography>
            <Stack spacing={3}>{QUESTIONS.filter((q) => q.dimension === DIMENSIONS[step].code).map((q) => <Field key={q.id} q={q} value={answers[q.id]} onChange={(v) => set(q.id, v)} />)}</Stack>
          </Panel>
          <Stack direction="row" gap={1.5}><Button variant="outlined" size="large" sx={{ flex: 1 }} disabled={!step} onClick={() => go(step - 1)}>Anterior</Button><Button variant="contained" size="large" sx={{ flex: 2 }} onClick={() => go(step + 1)}>{step === SUMMARY - 1 ? 'Ver resumen' : 'Siguiente'}</Button></Stack>
        </>
      ) : (
        <>
          {diag?.completedAt ? (
            <Accordion disableGutters>
              <AccordionSummary expandIcon={<ExpandMoreRounded />} sx={{ minHeight: 56 }}>
                <Box><Typography fontWeight={600}>Resumen de tus respuestas</Typography><Typography variant="body2" color="text.secondary">{DIMENSIONS.length} secciones · toca para revisarlas</Typography></Box>
              </AccordionSummary>
              <AccordionDetails>
          <Stack spacing={2}>
            {DIMENSIONS.map((d, i) => (
              <Box key={d.code}>
                <Stack direction="row" justifyContent="space-between"><Typography fontWeight={600}>{d.title}</Typography></Stack>
                {QUESTIONS.filter((q) => q.dimension === d.code).map((q) => <Typography key={q.id} variant="body2"><Box component="span" color="text.secondary">{q.text} </Box>{answerLabel(q, answers)}</Typography>)}
              </Box>
            ))}
          </Stack>
              </AccordionDetails>
            </Accordion>
          ) : (
          <Panel title="Resumen">
            {DIMENSIONS.map((d, i) => (
              <Box key={d.code}>
                <Stack direction="row" justifyContent="space-between"><Typography fontWeight={600}>{d.title}</Typography><Button size="small" onClick={() => go(i)}>Editar</Button></Stack>
                {QUESTIONS.filter((q) => q.dimension === d.code).map((q) => <Typography key={q.id} variant="body2"><Box component="span" color="text.secondary">{q.text} </Box>{answerLabel(q, answers)}</Typography>)}
              </Box>
            ))}
          </Panel>
          )}
          {diag?.completedAt ? <Recommendations diag={diag} onChange={setDiag} onDone={() => (mode === 'gate' ? onDone() : nav('/sistema'))} mode={mode} /> : (
            <Panel tint>{missing.length ? <Typography>Faltan {missing.length} respuestas obligatorias para generar recomendaciones.</Typography> : <Typography>Todo listo.</Typography>}
              <Box><Button variant="contained" disabled={missing.length > 0} onClick={complete}>Completar diagnóstico</Button></Box></Panel>
          )}
        </>
      )}
    </Page>
  );
}

/** Pasos en línea: se ve de un vistazo qué secciones están completas y cuántas faltan. */
function Stepper({ step, done, labels, status, onGo }: { step: number; done: boolean[]; labels: string[]; status: string; onGo: (i: number) => void }) {
  const left = done.slice(0, -1).filter((d) => !d).length;
  return (
    <Stack spacing={1.25}>
      <Stack direction="row" justifyContent="space-between" gap={1}>
        <Typography fontWeight={600} sx={{ fontSize: 14 }}>Paso {step + 1} de {labels.length} · {labels[step]}</Typography>
        <Typography variant="caption" color="text.secondary" aria-live="polite">{status}</Typography>
      </Stack>
      <Box component="ol" aria-label="Pasos del diagnóstico" sx={{ m: 0, p: '2px 4px', listStyle: 'none', display: 'flex', alignItems: 'center', gap: 0.5 }}>
        {labels.map((t, i) => {
          const cur = i === step; const ok = done[i] && !cur;
          return (
            <Box component="li" key={t} aria-current={cur ? 'step' : undefined} sx={{ display: 'contents' }}>
              <ButtonBase onClick={() => onGo(i)} aria-label={`${t}${ok ? ', completo' : ''}`}
                sx={{ flex: 'none', width: 28, height: 28, borderRadius: '50%', boxSizing: 'border-box', fontWeight: 700, fontSize: 13, border: '2px solid', position: 'relative',
                  ...(ok ? { bgcolor: 'primary.main', borderColor: 'primary.main', color: '#1C1F0E' } : cur ? { bgcolor: '#fff', borderColor: '#7B8333', color: '#4A5220', boxShadow: '0 0 0 4px #EEF0DC' } : { bgcolor: '#fff', borderColor: '#D4D6C2', color: 'text.secondary' }),
                  '&::after': { content: '""', position: 'absolute', inset: -8 } }}>
                {ok ? <CheckRounded sx={{ fontSize: 16 }} /> : i + 1}
              </ButtonBase>
              {i < labels.length - 1 && <Box aria-hidden sx={{ flex: 1, height: 3, borderRadius: 2, bgcolor: ok ? 'primary.main' : '#E7E8DC' }} />}
            </Box>
          );
        })}
      </Box>
      <Typography variant="caption" color="text.secondary">{left ? `Faltan ${left} ${left === 1 ? 'sección' : 'secciones'} por completar: hace falta responderlas todas para generar tu punto de partida.` : 'Todas las secciones están completas.'}</Typography>
    </Stack>
  );
}

function Field({ q, value, onChange }: { q: Question; value?: AnswerValue; onChange: (v: AnswerValue) => void }) {
  const list = Array.isArray(value) ? value : [];
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <Typography component="legend" fontWeight={600} mb={0.5}>{q.text}{q.optional && <Box component="span" color="text.secondary" fontWeight={400}> (opcional)</Box>}</Typography>
      {q.type === 'single' && <RadioGroup value={value ?? ''} onChange={(e) => onChange(e.target.value)}>{q.options!.map((o) => <FormControlLabel key={o.value} value={o.value} control={<Radio />} label={o.label} />)}</RadioGroup>}
      {q.type === 'multi' && <FormGroup>{q.options!.map((o) => <FormControlLabel key={o.value} label={o.label} control={<Checkbox checked={list.includes(o.value)} onChange={(_, on) => onChange(on ? [...list, o.value] : list.filter((x) => x !== o.value))} />} />)}</FormGroup>}
      {q.type === 'scale' && <><ToggleButtonGroup exclusive fullWidth color="standard" value={value ?? null} onChange={(_, v) => v && onChange(v)} aria-label={q.text}>{[1, 2, 3, 4, 5].map((n) => <ToggleButton key={n} value={n} sx={{ minHeight: 48, fontSize: 16, '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.dark' } }}>{n}</ToggleButton>)}</ToggleButtonGroup>
        <Typography variant="caption" display="block" color="text.secondary">1 = {q.scaleLabels![0]} · 5 = {q.scaleLabels![1]}</Typography></>}
      {q.type === 'text' && <TextField multiline minRows={2} value={value ?? ''} helperText={q.help} inputProps={{ maxLength: 1000, 'aria-label': q.text }} onChange={(e) => onChange(e.target.value)} />}
    </Box>
  );
}

function Recommendations({ diag, onChange, onDone, mode }: { diag: Diagnosis; onChange: (d: Diagnosis) => void; onDone: () => void; mode: DiagnosisMode }) {
  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h2">Recomendaciones</Typography>
      {!diag.recommendations.length && <Empty>Con estas respuestas no hay recomendaciones.</Empty>}
      {diag.recommendations.map((r) => <Rec key={`${diag.id}-${r.id}`} r={r} diag={diag} onChange={onChange} />)}
      <Button variant="contained" size="large" fullWidth onClick={onDone}>{mode === 'gate' ? 'Entrar en HabitOS' : 'Volver a Mis preferencias'}</Button>
    </Stack>
  );
}
function Rec({ r, diag, onChange }: { r: Recommendation; diag: Diagnosis; onChange: (d: Diagnosis) => void }) {
  const dec = diag.decisions[r.id];
  const [text, setText] = useState(dec?.customAction ?? r.action);
  const run = useAction(); const nav = useNavigate();
  const decide = (status: 'ACCEPTED' | 'DISMISSED' | 'PENDING') => run(async () => onChange((await api<{ diagnosis: Diagnosis }>(`/diagnosis/recommendations/${r.id}`, 'PUT', { status, customAction: text })).diagnosis), 'Guardado');
  return (
    <Panel title={r.title} tint={dec?.status === 'ACCEPTED'}>
      <Chip size="small" label={r.principle} sx={{ alignSelf: 'flex-start', bgcolor: 'primary.light', color: '#4A5220' }} />
      {dec?.status === 'DISMISSED' ? <><Empty>Descartada.</Empty><Box><Button onClick={() => decide('PENDING')}>Recuperar</Button></Box></> : <>
        <TextField multiline label="Qué hacer (puedes cambiarlo)" value={text} onChange={(e) => setText(e.target.value)} inputProps={{ maxLength: 300 }} />
        <Box><Typography variant="body2" fontWeight={600}>Por qué te la proponemos</Typography>{r.because.map((b) => <Typography key={b} variant="body2" color="text.secondary">• {b}</Typography>)}</Box>
        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ '& > button, & > a': { flex: '1 1 auto' } }}>
          <Button variant="contained" onClick={() => decide('ACCEPTED')}>{dec?.status === 'ACCEPTED' ? 'Guardar cambios' : 'Aceptar'}</Button>
          {r.suggestedHabit && <Button variant="outlined" onClick={() => nav('/habitos', { state: { draft: { description: text, ...r.suggestedHabit } } })}>Crear hábito</Button>}
          <Button onClick={() => decide('DISMISSED')}>Descartar</Button>
        </Stack></>}
    </Panel>
  );
}
