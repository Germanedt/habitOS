import { Button, Stack, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import HorizontalRuleIcon from '@mui/icons-material/Remove';
import type { LogStatus, TodayHabit } from '@habitos/shared-types';
import { api } from './api';
import { useAction } from './ui';

/** Medio círculo relleno: «parcial». */
const HalfCircle = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></svg>;
const OPTIONS: [LogStatus, string, string, JSX.Element][] = [
  ['COMPLETE', 'Completo', 'Hecho. Cada repetición cuenta.', <CheckIcon key="c" sx={{ fontSize: 18 }} />],
  ['PARTIAL', 'Parcial', 'La versión mínima también suma.', <HalfCircle key="p" />],
  ['NOT_DONE', 'Hoy no', 'Anotado. Mañana hay otra oportunidad.', <HorizontalRuleIcon key="n" sx={{ fontSize: 18 }} />],
];
/** Control de estado: tres botones de 44 px; el icono acompaña al color para no depender solo de él. */
export function LogButtons({ habit, date, onDone }: { habit: TodayHabit; date: string; onDone: () => void }) {
  const run = useAction();
  const current = habit.todayLog?.status;
  const set = async (status: LogStatus, msg: string) => {
    const url = `/habits/${habit.id}/logs/${date}`;
    if (await run(() => (current === status ? api(url, 'DELETE') : api(url, 'PUT', { status, notes: '' })), current === status ? 'Registro quitado' : msg)) onDone();
  };
  return (
    <Stack spacing={0.5}>
      <Stack direction="row" gap={1} role="group" aria-label={`Registrar ${habit.name}`}>
        {OPTIONS.map(([s, label, msg, icon]) => {
          const on = current === s;
          return (
            <Button key={s} variant={on ? 'contained' : 'outlined'} aria-pressed={on} startIcon={icon} onClick={() => set(s, msg)}
              sx={{ flex: 1, minWidth: 0, px: 1, '& .MuiButton-startIcon': { mr: 0.75, ml: 0 }, ...(on ? { border: '1.5px solid #7B8333' } : { color: 'text.primary', border: '1.5px solid #8E927A', bgcolor: '#fff', '&:hover': { border: '1.5px solid #8E927A', bgcolor: 'primary.light' } }) }}>
              {label}
            </Button>
          );
        })}
      </Stack>
      {current && <Typography variant="caption" color="text.secondary">Pulsa de nuevo para deshacer.</Typography>}
    </Stack>
  );
}
