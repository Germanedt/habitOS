import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { FormEvent, useState } from 'react';
import { LogoStacked } from '../Logo';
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
  const field = { '& .MuiOutlinedInput-root': { height: 48 }, '& .MuiOutlinedInput-input': { px: '14px', py: 0, height: '100%', boxSizing: 'border-box' } };
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
      <Stack spacing={4} width="100%" maxWidth={400}>
        <LogoStacked />
        <Stack component="form" spacing={2} onSubmit={submit} sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '16px', p: 2.5 }}>
          <Typography variant="h6" component="h2" sx={{ fontSize: 18 }}>Entra en tu cuenta</Typography>
          <Stack component="label" spacing={0.75}>
            <Typography sx={{ fontSize: 14, lineHeight: '20px', fontWeight: 600 }}>Correo</Typography>
            <TextField type="email" placeholder="tu@correo.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required sx={field} />
          </Stack>
          <Stack component="label" spacing={0.75}>
            <Typography sx={{ fontSize: 14, lineHeight: '20px', fontWeight: 600 }}>Contraseña</Typography>
            <TextField type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required sx={field} />
          </Stack>
          <Button type="submit" variant="contained" fullWidth sx={{ height: 48 }} disabled={busy}>Entrar</Button>
        </Stack>
        <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, flexWrap: 'wrap' }}>
          ¿No tienes cuenta? <Box component="span" role="link" aria-disabled="true" sx={{ fontWeight: 600, color: '#8E927A', textDecoration: 'underline', cursor: 'not-allowed' }}>Crear cuenta</Box> <Box component="span" sx={{ fontSize: 12 }}>(próximamente)</Box>
        </Typography>
      </Stack>
    </Box>
  );
}
