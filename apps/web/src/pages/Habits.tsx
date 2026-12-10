import { Accordion, AccordionDetails, AccordionSummary, Box, Button, Checkbox, Chip, Dialog, Drawer, FormControlLabel, IconButton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery, useTheme } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import EditIcon from '@mui/icons-material/Edit';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Goal, HabitInput, HabitStatus, TodayHabit, Weekday } from '@habitos/shared-types';
import { habitSchema } from '@habitos/shared-validation';
import { api, useApi } from '../api';
import { LogButtons } from '../LogButtons';
import { Empty, Loading, Page, Panel, Select, StatsLine, useAction } from '../ui';

const DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const blank: HabitInput = { name: '', description: '', identity: '', cue: '', context: '', craving: '', reward: '', targetAction: '', minimumAction: '', unit: '', obstacles: '', alternative: '', frequency: 'DAILY', scheduledDays: [], timesPerWeek: 3, goalIds: [] };
const describe = (h: HabitInput) => h.frequency === 'DAILY' ? 'Cada día' : h.frequency === 'WEEKLY' ? `${h.timesPerWeek} veces por semana` : h.scheduledDays.map((d) => DAYS[d - 1]).join(' · ');
type Editing = { id?: string; value: HabitInput };

export default function Habits() {
  const h = useApi<{ today: string; habits: TodayHabit[] }>('/habits');
  const goals = useApi<Goal[]>('/goals');
  const loc = useLocation(); const nav = useNavigate(); const run = useAction();
  const [edit, setEdit] = useState<Editing | null>(() => loc.state?.draft ? { value: { ...blank, ...loc.state.draft } } : null);
  const [filter, setFilter] = useState<HabitStatus>('ACTIVE');
  if (!h.data || !goals.data) return <Loading error={h.error || goals.error} retry={h.reload} />;
  const close = () => { setEdit(null); nav('.', { replace: true, state: null }); };
  const status = async (id: string, s: HabitStatus) => { if (await run(() => api(`/habits/${id}/status`, 'PUT', { status: s }), 'Hábito actualizado')) void h.reload(); };
  const shown = h.data.habits.filter((x) => x.status === filter);
  return (
    <Page title="Hábitos" subtitle="Pequeñas acciones, repetidas." action={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setEdit({ value: blank })}>Nuevo</Button>}>
      <ToggleButtonGroup exclusive fullWidth value={filter} onChange={(_, v) => v && setFilter(v)} aria-label="Estado" sx={{ maxWidth: { md: 420 } }}>
        <ToggleButton value="ACTIVE">Activos</ToggleButton><ToggleButton value="PAUSED">Pausados</ToggleButton><ToggleButton value="ARCHIVED">Archivados</ToggleButton>
      </ToggleButtonGroup>
      {!shown.length && <Empty>{filter === 'ACTIVE' ? 'Todavía no hay hábitos activos. Empieza con uno.' : 'No hay nada aquí.'}</Empty>}
      {shown.map((x) => (
        <Panel key={x.id}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
            <Typography variant="h6" component="h2">{x.name}</Typography>
            <IconButton aria-label={`Editar ${x.name}`} color="primary" onClick={() => setEdit({ id: x.id, value: x })} sx={{ my: -1, mr: -1, color: '#4A5220' }}><EditIcon fontSize="small" /></IconButton>
          </Stack>
          <Typography variant="body2" color="text.secondary" mt={-1}>{describe(x)}{x.frequency === 'WEEKLY' && ` · ${x.weekDone} hechas esta semana`}{x.cue && ` · Señal: ${x.cue}`}</Typography>
          <Typography>{x.targetAction}<br /><Box component="span" color="text.secondary">Mínimo: {x.minimumAction}</Box></Typography>
          {x.alternative && <Typography variant="body2">Si no puedes: {x.alternative}</Typography>}
          <StatsLine s={x.stats} />
          {x.goalIds.length > 0 && <Stack direction="row" gap={1} flexWrap="wrap">{goals.data!.filter((g) => x.goalIds.includes(g.id)).map((g) => <Chip key={g.id} size="small" label={g.title} />)}</Stack>}
          {x.status === 'ACTIVE' && (x.scheduledToday || x.todayLog ? <LogButtons habit={x} date={h.data!.today} onDone={h.reload} /> : <Empty>Hoy no toca.</Empty>)}
          <Stack direction="row" gap={1} flexWrap="wrap">
            {x.status !== 'ACTIVE' && <Button onClick={() => status(x.id, 'ACTIVE')}>Reactivar</Button>}
            {x.status === 'ACTIVE' && <Button onClick={() => status(x.id, 'PAUSED')}>Pausar</Button>}
            {x.status !== 'ARCHIVED' && <Button onClick={() => status(x.id, 'ARCHIVED')}>Archivar</Button>}
          </Stack>
        </Panel>
      ))}
      {edit && <Editor editing={edit} goals={goals.data} onClose={close} onSaved={() => { close(); setFilter('ACTIVE'); void h.reload(); }} />}
    </Page>
  );
}

function Editor({ editing, goals, onClose, onSaved }: { editing: Editing; goals: Goal[]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState<HabitInput>(editing.value);
  const run = useAction();
  const wide = useMediaQuery(useTheme().breakpoints.up('md'));
  const f = (k: keyof HabitInput, label: string, help?: string) => <TextField label={label} helperText={help} value={v[k] as string} onChange={(e) => setV({ ...v, [k]: e.target.value })} />;
  const save = async () => {
    if (await run(async () => {
      const p = habitSchema.safeParse(v);
      if (!p.success) throw new Error(p.error.issues[0].message);
      await api(editing.id ? `/habits/${editing.id}` : '/habits', editing.id ? 'PUT' : 'POST', p.data);
    }, 'Hábito guardado')) onSaved();
  };
  const section = (title: string, children: React.ReactNode, open = false) => (
    <Accordion variant="outlined" disableGutters defaultExpanded={open}><AccordionSummary expandIcon={<ExpandMore />}>{title}</AccordionSummary><AccordionDetails><Stack spacing={2}>{children}</Stack></AccordionDetails></Accordion>
  );
  const title = editing.id ? 'Editar hábito' : 'Nuevo hábito';
  const body = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ flex: 'none', height: 56, px: 1, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
        <IconButton aria-label="Cerrar sin guardar" onClick={onClose}><CloseIcon /></IconButton>
        <Typography variant="h6" component="h2" sx={{ fontSize: 18, fontWeight: 700 }}>{title}</Typography>
      </Stack>
      <Stack spacing={2} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 2, bgcolor: 'background.default' }}>
        {f('name', 'Nombre *')}
        {f('targetAction', 'Acción objetivo *', 'Lo que quieres lograr en un buen día. Ejemplo: estudiar 45 minutos')}
        {f('minimumAction', 'Acción mínima *', 'Algo que puedas hacer en dos minutos, incluso en un mal día.')}
        <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
          <Typography component="legend" variant="body2" fontWeight={600} pb={1}>Frecuencia</Typography>
          <ToggleButtonGroup exclusive fullWidth value={v.frequency} onChange={(_, x) => x && setV({ ...v, frequency: x })} aria-label="Frecuencia">
            <ToggleButton value="DAILY" sx={{ lineHeight: 1.25, fontSize: 13 }}>Cada día</ToggleButton>
            <ToggleButton value="WEEKLY" sx={{ lineHeight: 1.25, fontSize: 13 }}>Veces por semana</ToggleButton>
            <ToggleButton value="CUSTOM" sx={{ lineHeight: 1.25, fontSize: 13 }}>Días concretos</ToggleButton>
          </ToggleButtonGroup>
        </Box>
        {v.frequency === 'WEEKLY' && <Select label="Veces por semana" value={String(v.timesPerWeek)} onChange={(x) => setV({ ...v, timesPerWeek: +x })} options={[1, 2, 3, 4, 5, 6, 7].map((n) => [String(n), String(n)])} />}
        {v.frequency === 'CUSTOM' && (
          <ToggleButtonGroup value={v.scheduledDays} onChange={(_, d: Weekday[]) => setV({ ...v, scheduledDays: d })} aria-label="Días de la semana" sx={{ gap: 0.75, justifyContent: 'space-between' }}>
            {DAYS.map((d, i) => <ToggleButton key={d} value={i + 1} aria-label={DAY_NAMES[i]} sx={{ flex: 1, minWidth: 0, p: 0, borderRadius: '22px !important', '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.dark' } }}>{d}</ToggleButton>)}
          </ToggleButtonGroup>
        )}
        <Box>
          {section('Hacerlo obvio y atractivo', <>{f('cue', 'Señal', 'Después de…')}{f('context', 'Contexto', 'Dónde y cuándo')}{f('craving', 'Anhelo', 'Qué esperas sentir o conseguir')}</>, true)}
          {section('Hacerlo satisfactorio', <>{f('reward', 'Recompensa')}{f('unit', 'Unidad', 'Minutos, páginas, repeticiones…')}</>)}
          {section('Obstáculos y plan alternativo', <>{f('obstacles', 'Obstáculos previsibles')}{f('alternative', 'Alternativa cuando no puedas')}</>)}
          {section('Identidad y objetivos', <>{f('identity', 'Persona en la que quiero convertirme')}{f('description', 'Notas')}
            {goals.filter((g) => g.status === 'ACTIVE' || v.goalIds.includes(g.id)).map((g) => <FormControlLabel key={g.id} label={g.title} control={<Checkbox checked={v.goalIds.includes(g.id)} onChange={(_, on) => setV({ ...v, goalIds: on ? [...v.goalIds, g.id] : v.goalIds.filter((i) => i !== g.id) })} />} />)}
            {!goals.length && <Empty>Crea objetivos en Mis preferencias para relacionarlos.</Empty>}</>)}
        </Box>
      </Stack>
      <Stack direction="row" gap={1.5} sx={{ flex: 'none', p: '12px 16px', pb: 'calc(16px + env(safe-area-inset-bottom))', bgcolor: 'background.paper', borderTop: 1, borderColor: 'divider' }}>
        <Button variant="outlined" size="large" sx={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
        <Button variant="contained" size="large" sx={{ flex: 2 }} onClick={save}>Guardar hábito</Button>
      </Stack>
    </Box>
  );
  // Móvil: pantalla completa. Escritorio: panel lateral.
  return wide
    ? <Drawer anchor="right" open onClose={onClose} PaperProps={{ sx: { width: 480, maxWidth: '100vw' }, 'aria-label': title } as object}>{body}</Drawer>
    : <Dialog open onClose={onClose} fullScreen aria-label={title}>{body}</Dialog>;
}
