import { Box, Button, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import type { Diagnosis, FocusSession, Goal, Profile, TodayHabit } from '@habitos/shared-types';
import { useApi } from '../api';
import { LogButtons } from '../LogButtons';
import { Empty, Loading, Page, Panel } from '../ui';

export default function Today() {
  const h = useApi<{ today: string; habits: TodayHabit[] }>('/habits');
  const goals = useApi<Goal[]>('/goals');
  const diag = useApi<{ diagnosis: Diagnosis | null }>('/diagnosis');
  const focus = useApi<FocusSession[]>('/focus');
  const profile = useApi<Profile>('/profile');
  if (!h.data || !goals.data || !diag.data || !focus.data || !profile.data) return <Loading error={h.error || goals.error || diag.error || focus.error || profile.error} retry={() => window.location.reload()} />;
  const due = h.data.habits.filter((x) => x.scheduledToday);
  const pending = due.filter((x) => !x.todayLog);
  const next = pending[0];
  const done = due.filter((x) => x.todayLog && x.todayLog.status !== 'NOT_DONE').length;
  const priority = goals.data.find((g) => g.priority && g.status === 'ACTIVE');
  const running = focus.data.find((s) => s.status === 'RUNNING');
  const week = h.data.habits.filter((x) => x.status === 'ACTIVE').reduce((a, x) => a + x.weekDone, 0);
  const completedAt = diag.data.diagnosis?.completedAt;
  // El diagnóstico no está en la navegación: se ofrece aquí si nunca se hizo o si pasó más de un mes.
  const stale = !!completedAt && Date.now() - new Date(completedAt).getTime() > 30 * 24 * 3600 * 1000;
  const name = profile.data.displayName?.trim();
  const date = new Date(`${h.data.today}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const others = due.filter((x) => x !== next);
  return (
    <Page title={name ? `Hola, ${name}` : 'Hoy'} subtitle={date}>
      {(!completedAt || stale) && (
        <Panel tint eyebrow title={completedAt ? 'Toca revisar tu diagnóstico' : 'Empieza por conocerte'}>
          <Typography>{completedAt ? 'Hace más de un mes que lo hiciste. Repetirlo ayuda a que las recomendaciones sigan encajando contigo.' : 'El diagnóstico ayuda a proponer un sistema que encaje contigo. Puedes hacerlo por partes.'}</Typography>
          <Button component={Link} to="/diagnostico" variant="contained" size="large" fullWidth>{completedAt ? 'Repetir diagnóstico' : diag.data.diagnosis ? 'Continuar diagnóstico' : 'Hacer el diagnóstico'}</Button>
        </Panel>
      )}
      <Panel title="Qué puedo hacer ahora" eyebrow tint>
        {running ? <><Typography>Tienes una sesión en marcha: <b>{running.task}</b></Typography><Box><Button component={Link} to="/enfoque" variant="contained">Volver a la sesión</Button></Box></>
          : next ? <><Box><Typography variant="h6" sx={{ fontSize: 18 }}>{next.minimumAction}</Typography><Typography color="text.secondary" variant="body2">Versión mínima de «{next.name}»{next.cue && ` · ${next.cue}`}</Typography></Box><LogButtons habit={next} date={h.data.today} onDone={h.reload} /></>
          : <Typography>{due.length ? 'No queda nada pendiente por hoy.' : 'Hoy no tienes hábitos programados.'}</Typography>}
      </Panel>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(auto-fit, minmax(300px, 1fr))' }, alignItems: 'start' }}>
        <Panel title="Para hoy">
          {!due.length && <Box><Button component={Link} to="/habitos" variant="outlined">Gestionar hábitos</Button></Box>}
          {others.map((x) => (
            <Stack key={x.id} spacing={1}>
              <Box><Typography fontWeight={600}>{x.name}</Typography><Typography variant="body2" color="text.secondary">{x.targetAction} · mínimo: {x.minimumAction}</Typography></Box>
              <LogButtons habit={x} date={h.data!.today} onDone={h.reload} />
            </Stack>
          ))}
          {due.length === 1 && next && <Empty>Solo el hábito de arriba.</Empty>}
        </Panel>
        <Panel title="Mis avances"><Typography>{done} de {due.length} hábitos de hoy con avance · {week} {week === 1 ? 'acción registrada' : 'acciones registradas'} esta semana.</Typography></Panel>
        <Panel eyebrow title="Mi prioridad">{priority ? <Box><Typography fontWeight={600}>{priority.title}</Typography><Typography color="text.secondary" variant="body2">{priority.identity}</Typography></Box> : <Empty>Marca un objetivo como prioritario en <Link to="/sistema">Mis preferencias</Link>.</Empty>}</Panel>
        <Panel title="¿Te cuesta empezar?"><Typography variant="body2" color="text.secondary">No hace falta terminar. Solo empezar con algo pequeño.</Typography><Box><Button component={Link} to="/enfoque" variant="outlined">Desbloquear una tarea</Button></Box></Panel>
      </Box>
    </Page>
  );
}
