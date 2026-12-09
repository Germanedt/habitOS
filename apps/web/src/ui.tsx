import { Alert, Box, Button, Card, CardContent, Chip, CircularProgress, MenuItem, Snackbar, Stack, TextField, Typography } from '@mui/material';
import { ReactNode, createContext, useCallback, useContext, useState } from 'react';
import type { ConsistencyStats } from '@habitos/shared-types';

type Run = (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
const Ctx = createContext<Run>(async () => false);
export const useAction = () => useContext(Ctx);
/** Feedback inmediato y uniforme para cualquier acción. */
export function Feedback({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; ok: boolean }>();
  const run = useCallback<Run>(async (fn, ok) => {
    try { await fn(); if (ok) setMsg({ text: ok, ok: true }); return true; } catch (e) { setMsg({ text: (e as Error).message, ok: false }); return false; }
  }, []);
  return (
    <Ctx.Provider value={run}>
      {children}
      <Snackbar open={!!msg} autoHideDuration={4000} onClose={() => setMsg(undefined)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <Alert severity={msg?.ok ? 'success' : 'warning'} onClose={() => setMsg(undefined)}>{msg?.text}</Alert>
      </Snackbar>
    </Ctx.Provider>
  );
}

export const Page = ({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) => (
  <Stack spacing={2}>
    <Stack direction="row" justifyContent="space-between" alignItems="flex-end" gap={1.5}>
      <Box minWidth={0}><Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.625rem', md: '1.875rem' } }}>{title}</Typography>{subtitle && <Typography variant="body2" color="text.secondary" sx={{ fontSize: { md: '0.9375rem' } }}>{subtitle}</Typography>}</Box>
      {action && <Box flex="none">{action}</Box>}
    </Stack>
    {children}
  </Stack>
);
/** Etiqueta en mayúsculas de los bloques destacados. */
export const Eyebrow = ({ children }: { children: ReactNode }) => (
  <Typography sx={{ fontSize: 13, lineHeight: '18px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#565C20' }}>{children}</Typography>
);
export const Panel = ({ title, children, tint, eyebrow, danger }: { title?: string; children: ReactNode; tint?: boolean; eyebrow?: boolean; danger?: boolean }) => (
  <Card sx={tint ? { bgcolor: 'primary.light', borderColor: '#C9CE97' } : danger ? { borderColor: 'error.main', borderWidth: 1.5 } : undefined}>
    <CardContent sx={{ p: { xs: 2, md: 2.5 }, '&:last-child': { pb: { xs: 2, md: 2.5 } } }}>
      <Stack spacing={1.5}>
        {title && (eyebrow ? <Eyebrow>{title}</Eyebrow> : <Typography variant="h6" component="h2" color={danger ? 'error' : undefined}>{title}</Typography>)}
        {children}
      </Stack>
    </CardContent>
  </Card>
);
export const Loading = ({ error, retry }: { error?: string; retry?: () => void }) =>
  error ? <Alert severity="warning" action={retry && <Button onClick={retry}>Reintentar</Button>}>{error}</Alert> : <Box textAlign="center" py={6}><CircularProgress aria-label="Cargando" /></Box>;
export const Empty = ({ children }: { children: ReactNode }) => <Typography color="text.secondary">{children}</Typography>;

export const Select = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) => (
  <TextField select label={label} value={value} onChange={(e) => onChange(e.target.value)}>
    {options.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
  </TextField>
);
export const percent = (s: ConsistencyStats) => (s.consistency === null ? '—' : `${Math.round(s.consistency * 100)} %`);
export const StatsLine = ({ s }: { s: ConsistencyStats }) => (
  <Stack direction="row" gap={1} flexWrap="wrap">
    <Chip size="small" label={s.opportunities ? `Consistencia ${percent(s)}` : 'Aún sin datos'} sx={{ bgcolor: 'primary.light', color: '#565C20' }} />
    {s.opportunities > 0 && <Chip size="small" variant="outlined" label={`${s.complete} completas · ${s.partial} parciales de ${s.opportunities}`} />}
    {s.recoveries > 0 && <Chip size="small" variant="outlined" label={`Has retomado ${s.recoveries} ${s.recoveries === 1 ? 'vez' : 'veces'}`} />}
  </Stack>
);
