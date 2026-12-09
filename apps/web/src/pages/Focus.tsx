import { Box, Button, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import type { FocusSession } from '@habitos/shared-types';
import { focusStartSchema } from '@habitos/shared-validation';
import { api, useApi } from '../api';
import { Empty, Eyebrow, Loading, Page, Panel, useAction } from '../ui';

const LABEL = { RUNNING: 'En marcha', COMPLETED: 'Completada', PARTIAL: 'Avance parcial', ABANDONED: 'Interrumpida' };

export default function Focus() {
  const { data, error, reload } = useApi<FocusSession[]>('/focus');
  if (!data) return <Loading error={error} retry={reload} />;
  const running = data.find((s) => s.status === 'RUNNING');
  return (
    <Page title="Enfoque" subtitle={running ? undefined : 'Empezar importa más que terminar.'}>
      {running ? <Timer s={running} reload={reload} /> : <Start reload={reload} />}
      <Panel title="Sesiones recientes">
        {!data.some((s) => s !== running) && <Empty>Aquí aparecerán tus sesiones.</Empty>}
        {data.filter((s) => s !== running).map((s) => <Box key={s.id}><Typography fontWeight={600}>{s.task}</Typography><Typography variant="body2" color="text.secondary">{new Date(s.startedAt).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })} · {LABEL[s.status]} · {s.actualMinutes} de {s.plannedMinutes} min</Typography></Box>)}
      </Panel>
    </Page>
  );
}
function Start({ reload }: { reload: () => void }) {
  const [v, setV] = useState({ task: '', blocker: '', firstAction: '', barrier: '', plannedMinutes: 5 });
  const run = useAction();
  const f = (k: 'task' | 'blocker' | 'firstAction' | 'barrier', label: string, help: string) => <TextField label={label} helperText={help} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />;
  const start = async () => {
    if (await run(async () => {
      const blocker = [v.blocker, v.barrier && `Barrera retirada: ${v.barrier}`].filter(Boolean).join(' · ').slice(0, 300);
      const p = focusStartSchema.safeParse({ ...v, blocker });
      if (!p.success) throw new Error(p.error.issues[0].message);
      await api('/focus', 'POST', p.data);
    })) reload();
  };
  return (
    <Panel title="Desbloquear una tarea">
      {f('task', '1. ¿Qué estás posponiendo?', 'Ejemplo: estudiar programación')}
      {f('blocker', '2. ¿Qué dificulta empezar?', 'Opcional')}
      {f('firstAction', '3. Primera acción física y concreta', 'Ejemplo: abrir el proyecto')}
      <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
        <Typography component="legend" variant="body2" fontWeight={600} pb={1}>4. Duración (cuanto más corta, más fácil)</Typography>
        <ToggleButtonGroup exclusive fullWidth value={v.plannedMinutes} onChange={(_, n) => n && setV({ ...v, plannedMinutes: n })} aria-label="Duración" sx={{ flexWrap: 'wrap' }}>
          {[2, 5, 10, 25, 45].map((n) => <ToggleButton key={n} value={n} sx={{ borderRadius: '22px !important', minWidth: 64, '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.dark' } }}>{n} min</ToggleButton>)}
        </ToggleButtonGroup>
      </Box>
      {f('barrier', '5. Distracción que vas a quitar', 'Ejemplo: móvil en otra habitación')}
      <Button variant="contained" size="large" onClick={start}>6. Empezar</Button>
    </Panel>
  );
}
function Timer({ s, reload }: { s: FocusSession; reload: () => void }) {
  const [now, setNow] = useState(Date.now()); const [notes, setNotes] = useState(''); const run = useAction();
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const total = s.plannedMinutes * 60;
  const elapsed = Math.max(0, Math.floor((now - Date.parse(s.startedAt)) / 1000));
  const left = Math.max(0, total - elapsed);
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const end = async (status: string) => { if (await run(() => api(`/focus/${s.id}/end`, 'POST', { status, notes }), 'Sesión registrada')) reload(); };
  const R = 108; const C = 2 * Math.PI * R;
  return (
    <Stack spacing={3} alignItems="center" sx={{ py: 1 }}>
      <Stack spacing={0.5} textAlign="center">
        <Eyebrow>Primer paso</Eyebrow>
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700, fontSize: 22, lineHeight: '28px' }}>{s.firstAction}</Typography>
        <Typography color="text.secondary" variant="body2">{s.task}</Typography>
      </Stack>
      <Box role="timer" aria-label={`Quedan ${Math.floor(left / 60)} minutos ${left % 60} segundos`} sx={{ position: 'relative', width: 240, height: 240 }}>
        <svg width="240" height="240" viewBox="0 0 240 240" aria-hidden="true">
          <circle cx="120" cy="120" r={R} fill="none" stroke="#E7E8DC" strokeWidth="12" />
          <circle cx="120" cy="120" r={R} fill="none" stroke="#99A149" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, elapsed / total))} transform="rotate(-90 120 120)" />
        </svg>
        <Stack sx={{ position: 'absolute', inset: 0 }} alignItems="center" justifyContent="center">
          <Typography sx={{ fontSize: 52, lineHeight: '56px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{clock}</Typography>
          <Typography variant="body2" color="text.secondary">de {s.plannedMinutes} {s.plannedMinutes === 1 ? 'minuto' : 'minutos'}</Typography>
        </Stack>
      </Box>
      <Typography textAlign="center" color="text.secondary" maxWidth={320}>{left ? 'Solo este paso. Cuando termine el tiempo, puedes parar o seguir.' : 'Tiempo cumplido. Puedes parar aquí o seguir un poco más.'}</Typography>
      <Stack spacing={1.5} width="100%" maxWidth={420}>
        <TextField label="7. ¿Cómo ha ido?" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <Button variant="contained" size="large" onClick={() => end('COMPLETED')}>Completada</Button>
        <Button variant="outlined" size="large" onClick={() => end('PARTIAL')}>He avanzado algo</Button>
        <Button color="inherit" sx={{ color: 'text.secondary' }} onClick={() => end('ABANDONED')}>Lo dejo por ahora</Button>
      </Stack>
    </Stack>
  );
}
