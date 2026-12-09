import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { FormEvent, useState } from 'react';
import { LogoMark } from '../Logo';
import { supabase } from '../supabase';
import { useAction } from '../ui';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos',
  email_not_confirmed: 'Falta confirmar el correo. Confírmalo o crea el usuario con «Auto Confirm User» en Supabase.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento.',
};

export default function Auth() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false);
  const run = useAction();
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    await run(async () => {
      const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(MESSAGES[error.code ?? ''] ?? (error.status ? error.message : 'No se puede conectar con Supabase. Revisa la URL y tu red.'));
    });
    setBusy(false);
  };
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', alignItems: { md: 'center' }, justifyContent: 'center', px: 3, py: { xs: 8, md: 4 } }}>
      <Stack spacing={4} width="100%" maxWidth={400}>
        <Stack spacing={1.5} alignItems="flex-start">
          <LogoMark size={48} />
          <Box>
            <Typography variant="h4" component="h1">HabitOS</Typography>
            <Typography color="text.secondary">Progreso antes que perfección.</Typography>
          </Box>
        </Stack>
        <Stack component="form" spacing={2} onSubmit={submit}>
          <TextField label="Correo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <TextField label="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <Button type="submit" variant="contained" size="large" disabled={busy}>Entrar</Button>
          <Typography variant="body2" color="text.secondary">Las cuentas se crean desde el panel de Supabase (Authentication &gt; Users).</Typography>
        </Stack>
      </Stack>
    </Box>
  );
}
