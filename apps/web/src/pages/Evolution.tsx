import { Box, LinearProgress, Stack, Tooltip, Typography } from '@mui/material';
import type { ConsistencyStats, HabitStatus } from '@habitos/shared-types';
import { useApi } from '../api';
import { Empty, Loading, Page, Panel, percent } from '../ui';

interface Data { weeks: (ConsistencyStats & { start: string })[]; habits: { id: string; name: string; status: HabitStatus; stats: ConsistencyStats }[]; total: ConsistencyStats; focus: { sessions: number; minutes: number } }
const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

export default function Evolution() {
  const { data, error, reload } = useApi<Data>('/evolution');
  if (!data) return <Loading error={error} retry={reload} />;
  const pct = data.total.consistency === null ? '—' : String(Math.round(data.total.consistency * 100));
  return (
    <Page title="Evolución" subtitle="Consistencia sobre oportunidades reales, no rachas.">
      <Panel title="Consistencia · últimos 28 días" eyebrow>
        <Typography sx={{ fontSize: 56, lineHeight: '60px', fontWeight: 700, letterSpacing: '-0.03em' }}>{pct}{data.total.consistency !== null && ' %'}</Typography>
        <Typography color="text.secondary">{data.total.opportunities ? `${data.total.complete} completas · ${data.total.partial} parciales de ${data.total.opportunities} oportunidades` : 'Aún sin datos'}</Typography>
        <Typography variant="body2" color="text.secondary">Sesiones de enfoque: {data.focus.sessions} · Minutos: {data.focus.minutes}</Typography>
      </Panel>
      <Panel title="Semana a semana">
        <Stack direction="row" alignItems="flex-end" gap={1} height={180} sx={{ borderBottom: 1, borderColor: '#D4D6C2' }}>
          {data.weeks.map((w, i) => {
            const label = `Semana del ${day(w.start)}: ${w.opportunities ? `${percent(w)} (${w.complete} completas, ${w.partial} parciales de ${w.opportunities})` : 'sin datos'}`;
            const last = i === data.weeks.length - 1;
            return (
              <Tooltip key={w.start} title={label}>
                <Stack flex={1} minWidth={0} height="100%" justifyContent="flex-end" alignItems="center" gap={0.5} tabIndex={0} aria-label={label}>
                  <Typography sx={{ fontSize: 12, lineHeight: '16px', fontWeight: last ? 700 : 600, color: last ? '#565C20' : 'text.secondary' }}>{w.opportunities ? Math.round((w.consistency ?? 0) * 100) : '—'}</Typography>
                  <Box width="100%" maxWidth={48} height={`${Math.max(2, (w.consistency ?? 0) * 140)}px`} bgcolor={!w.opportunities ? 'divider' : last ? 'primary.main' : '#C9CE97'} borderRadius="6px 6px 0 0" />
                </Stack>
              </Tooltip>
            );
          })}
        </Stack>
        <Stack direction="row" gap={1}>{data.weeks.map((w, i) => <Typography key={w.start} sx={{ flex: 1, minWidth: 0, textAlign: 'center', fontSize: 12, lineHeight: '16px', fontWeight: i === data.weeks.length - 1 ? 700 : 400, color: i === data.weeks.length - 1 ? '#565C20' : 'text.secondary' }} noWrap>{i === data.weeks.length - 1 ? 'Esta' : day(w.start).replace(/ [a-z]+\.?$/, '')}</Typography>)}</Stack>
      </Panel>
      <Panel title="Por hábito (28 días)">
        {!data.habits.length && <Empty>Crea un hábito para ver su evolución.</Empty>}
        {data.habits.map((h) => (
          <Stack key={h.id} spacing={0.75}>
            <Stack direction="row" justifyContent="space-between"><Typography fontWeight={600}>{h.name}{h.status === 'PAUSED' && ' (pausado)'}</Typography><Typography fontWeight={700}>{percent(h.stats)}</Typography></Stack>
            <LinearProgress variant="determinate" value={Math.round((h.stats.consistency ?? 0) * 100)} aria-label={`Consistencia de ${h.name}`} sx={{ height: 10, borderRadius: 5, bgcolor: 'divider', '& .MuiLinearProgress-bar': { borderRadius: 5 } }} />
            {h.stats.opportunities > 0 && <Typography variant="body2" color="text.secondary">{h.stats.complete} completas · {h.stats.partial} parciales de {h.stats.opportunities}{h.stats.recoveries > 0 && ` · Has retomado ${h.stats.recoveries} ${h.stats.recoveries === 1 ? 'vez' : 'veces'}`}</Typography>}
          </Stack>
        ))}
      </Panel>
      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: '19px' }}>La consistencia cuenta los días en que había una oportunidad real: completo suma 1, parcial suma 0,5. Los días no programados, las pausas y el día de hoy sin registrar no cuentan como fallo.</Typography>
    </Page>
  );
}
