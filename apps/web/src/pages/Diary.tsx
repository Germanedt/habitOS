import { Box, Button, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useState } from 'react';
import { weekStart } from '@habitos/domain';
import type { Review, ReviewType } from '@habitos/shared-types';
import { api, useApi } from '../api';
import { Empty, Loading, Page, Panel, useAction } from '../ui';

export default function Diary() {
  const { data, error, reload } = useApi<{ today: string; reviews: Review[] }>('/reviews');
  const [type, setType] = useState<ReviewType>('DAILY');
  if (!data) return <Loading error={error} retry={reload} />;
  const date = type === 'DAILY' ? data.today : weekStart(data.today);
  const list = data.reviews.filter((r) => r.type === type);
  return (
    <Page title="Diario" subtitle="Reflexión antes que culpa.">
      <ToggleButtonGroup exclusive fullWidth value={type} onChange={(_, v) => v && setType(v)} aria-label="Tipo de entrada" sx={{ maxWidth: { md: 420 } }}><ToggleButton value="DAILY">Hoy</ToggleButton><ToggleButton value="WEEKLY">Revisión semanal</ToggleButton></ToggleButtonGroup>
      <Form key={`${type}-${date}`} type={type} date={date} initial={list.find((r) => r.date === date)} reload={reload} />
      <Typography variant="h6" component="h2">Entradas anteriores</Typography>
      <Stack spacing={1}>
        {!list.some((r) => r.date !== date) && <Empty>Todavía no hay entradas anteriores.</Empty>}
        {list.filter((r) => r.date !== date).map((r) => (
          <Panel key={r.id}>
            <Stack direction="row" justifyContent="space-between" gap={1}><Typography variant="caption" color="text.secondary">{type === 'WEEKLY' && 'Semana del '}{new Date(`${r.date}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</Typography>{r.energyLevel && <Typography variant="caption" color="text.secondary">Energía {r.energyLevel}</Typography>}</Stack>
            <Typography variant="body2">{[r.achievements, r.obstacles, r.improvements].filter(Boolean).join(' · ') || r.mood}</Typography>
          </Panel>
        ))}
      </Stack>
    </Page>
  );
}
function Form({ type, date, initial, reload }: { type: ReviewType; date: string; initial?: Review; reload: () => void }) {
  const [v, setV] = useState({ energyLevel: initial?.energyLevel ?? null, mood: initial?.mood ?? '', achievements: initial?.achievements ?? '', obstacles: initial?.obstacles ?? '', improvements: initial?.improvements ?? '' });
  const run = useAction(); const week = type === 'WEEKLY';
  const f = (k: 'mood' | 'achievements' | 'obstacles' | 'improvements', label: string, rows = 2) => <TextField label={label} multiline minRows={rows} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />;
  return (
    <Panel title={week ? 'Esta semana' : 'Hoy'}>
      <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
        <Typography component="legend" variant="body2" fontWeight={600} pb={1}>{week ? '¿Cómo ha sido tu energía esta semana?' : '¿Cómo ha sido tu energía hoy?'}</Typography>
        <ToggleButtonGroup exclusive fullWidth value={v.energyLevel} onChange={(_, n) => setV({ ...v, energyLevel: n })} aria-label="Energía de 1 a 5">
          {[1, 2, 3, 4, 5].map((n) => <ToggleButton key={n} value={n} aria-label={n === 1 ? '1, muy baja' : n === 5 ? '5, muy alta' : String(n)} sx={{ minHeight: 48, fontSize: 16, '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.dark' } }}>{n}</ToggleButton>)}
        </ToggleButtonGroup>
        <Stack direction="row" justifyContent="space-between" mt={0.5}><Typography variant="caption" color="text.secondary">Muy baja</Typography><Typography variant="caption" color="text.secondary">Muy alta</Typography></Stack>
      </Box>
      {f('mood', 'Estado de ánimo', 1)}
      {f('achievements', week ? '¿Qué ha funcionado?' : 'Un logro, por pequeño que sea')}
      {f('obstacles', '¿Qué lo ha puesto difícil?')}
      {f('improvements', week ? '¿Qué cambiarás: frecuencia, acción mínima o contexto?' : '¿Qué ajustarías mañana?')}
      <Box><Button variant="contained" size="large" fullWidth onClick={async () => { if (await run(() => api(`/reviews/${date}`, 'PUT', { ...v, type }), 'Guardado')) reload(); }}>Guardar</Button></Box>
    </Panel>
  );
}
