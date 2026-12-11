import { Alert, Box, ButtonBase, Container, Stack, Typography } from '@mui/material';
import { DiarioIcon, EnfoqueIcon, EvolucionIcon, HabitosIcon, HoyIcon } from './NavIcons';
import type { Session } from '@supabase/supabase-js';
import { ElementType, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { supabase } from './supabase';
import { Logo } from './Logo';
import { Loading } from './ui';
import Auth from './pages/Auth';
import DiagnosisPage, { needsDiagnosis } from './pages/Diagnosis';
import { useApi } from './api';
import Diary from './pages/Diary';
import Evolution from './pages/Evolution';
import Focus from './pages/Focus';
import Habits from './pages/Habits';
import System from './pages/System';
import Today from './pages/Today';

// Navegación principal (barra inferior en móvil). Mis preferencias cuelga del avatar en móvil.
const MAIN: [string, string, ElementType][] = [['/', 'Hoy', HoyIcon], ['/habitos', 'Hábitos', HabitosIcon], ['/enfoque', 'Enfoque', EnfoqueIcon], ['/diario', 'Diario', DiarioIcon], ['/evolucion', 'Evolución', EvolucionIcon]];
// El diagnóstico no aparece en la navegación: se llega desde «Repetir diagnóstico» o desde el aviso de Hoy.
const SECONDARY: [string, string][] = [['/sistema', 'Mis preferencias']];

const sideLink = { height: 44, px: 1.5, borderRadius: '12px', display: 'flex', alignItems: 'center', fontSize: 15, fontWeight: 600, color: 'text.secondary', textDecoration: 'none', '&.active': { bgcolor: 'primary.light', color: 'text.primary', fontWeight: 700 } } as const;

/** Misma pantalla de diagnóstico para la puerta de entrada y para repetirlo; solo cambia si se puede cancelar. */
function DiagnosisScreen({ mode, onDone }: { mode: 'gate' | 'repeat'; onDone: () => void }) {
  return (
    <Box component="main" sx={{ minHeight: '100dvh', bgcolor: 'background.default' }}>
      <Container maxWidth="sm" sx={{ py: { xs: 2, md: 5 } }}>
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'center' }}><Logo /></Box>
        <DiagnosisPage mode={mode} onDone={onDone} />
      </Container>
    </Box>
  );
}

function Shell({ initial }: { initial: string }) {
  if (useLocation().pathname === '/diagnostico') return <DiagnosisScreen mode="repeat" onDone={() => {}} />;
  return (
    <Box sx={{ display: { md: 'flex' }, minHeight: '100dvh' }}>
      {/* Escritorio y tablet horizontal: barra lateral */}
      <Box component="nav" aria-label="Principal" sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', gap: 0.5, flex: '0 0 248px', width: 248, boxSizing: 'border-box', p: '20px 16px', bgcolor: 'background.paper', borderRight: 1, borderColor: 'divider', position: 'sticky', top: 0, height: '100dvh' }}>
        <Box component={Link} to="/" sx={{ px: 1, pb: 2.5, textDecoration: 'none' }}><Logo tagline /></Box>
        {MAIN.map(([to, label]) => <Box key={to} component={NavLink} to={to} end sx={sideLink}>{label}</Box>)}
        <Box sx={{ height: '1px', bgcolor: 'divider', mt: 'auto', mb: 1.5 }} />
        {SECONDARY.map(([to, label]) => <Box key={to} component={NavLink} to={to} sx={sideLink}>{label}</Box>)}
      </Box>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        {/* Móvil: cabecera con avatar */}
        <Box component="header" sx={{ display: { xs: 'flex', md: 'none' }, position: 'sticky', top: 0, zIndex: 10, height: 56, boxSizing: 'border-box', pl: 2, pr: 1.5, alignItems: 'center', justifyContent: 'space-between', bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
          <Box component={Link} to="/" sx={{ textDecoration: 'none' }}><Logo /></Box>
          <ButtonBase component={NavLink} to="/sistema" aria-label="Perfil, diagnóstico y mis preferencias" sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: 'primary.light', border: '1px solid #C9CE97', color: '#4A5220', fontWeight: 700, fontSize: 16 }}>
            {initial}
          </ButtonBase>
        </Box>
        <Box component="main" sx={{ px: { xs: 2, md: 5 }, pt: { xs: 2, md: 4 }, pb: { xs: 'calc(76px + 24px + env(safe-area-inset-bottom))', md: 6 } }}>
          <Container disableGutters maxWidth="md" sx={{ mx: { md: 0 } }}>
            <Routes>
              <Route path="/" element={<Today />} /><Route path="/sistema" element={<System />} />
              <Route path="/habitos" element={<Habits />} /><Route path="/enfoque" element={<Focus />} /><Route path="/diario" element={<Diary />} />
              <Route path="/evolucion" element={<Evolution />} /><Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Container>
        </Box>
        {/* Móvil: barra inferior */}
        <Box component="nav" aria-label="Principal" sx={{ display: { xs: 'flex', md: 'none' }, position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, minHeight: 76, boxSizing: 'border-box', px: 0.5, pb: 'env(safe-area-inset-bottom)', bgcolor: 'background.paper', borderTop: 1, borderColor: 'divider' }}>
          {MAIN.map(([to, label, Icon]) => (
            <ButtonBase key={to} component={NavLink} to={to} end sx={{ flex: 1, minWidth: 0, py: 0.75, flexDirection: 'column', gap: '2px', color: 'text.secondary', fontSize: 12, lineHeight: '16px', fontWeight: 500, '& .pill': { width: 56, height: 30, borderRadius: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center' }, '&.active': { color: 'text.primary', fontWeight: 700, '& .pill': { bgcolor: 'primary.light' } } }}>
              <Box className="pill"><Icon /></Box>{label}
            </ButtonBase>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  if (!supabase) return <Container maxWidth="sm" sx={{ py: 8 }}><Stack spacing={2}><Typography variant="h4" component="h1">HabitOS</Typography><Alert severity="warning">Faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en apps/api/.env. Añádelas y vuelve a arrancar.</Alert></Stack></Container>;
  if (session === undefined) return <Loading />;
  if (!session) return <Auth />;
  return <Gate initial={(session.user.email?.[0] ?? 'H').toUpperCase()} />;
}

/** No se entra en la app sin un diagnóstico terminado en el último mes. */
function Gate({ initial }: { initial: string }) {
  const { data, error, reload } = useApi<{ lastCompletedAt: string | null }>('/diagnosis');
  const [passed, setPassed] = useState(false);
  if (!data) return <Loading error={error} retry={reload} />;
  if (!passed && needsDiagnosis(data.lastCompletedAt)) return <DiagnosisScreen mode="gate" onDone={() => setPassed(true)} />;
  return <Shell initial={initial} />;
}
