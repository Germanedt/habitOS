import { Box, Button, Checkbox, FormControlLabel, IconButton, Stack, TextField, Typography } from '@mui/material';
import StarBorderRounded from '@mui/icons-material/StarBorderRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import type { Goal, Profile } from '@habitos/shared-types';
import { api, useApi } from '../api';
import { signOut } from '../supabase';
import { Empty, Loading, Page, Panel, Select, useAction } from '../ui';

const blank = { title: '', description: '', identity: '', area: '', priority: false, status: 'ACTIVE' as Goal['status'] };

export default function System() {
  const p = useApi<Profile>('/profile'); const g = useApi<Goal[]>('/goals');
  if (!p.data || !g.data) return <Loading error={p.error || g.error} retry={p.reload} />;
  return (
    <Page title="Mis preferencias" subtitle="Quién quieres ser y hacia dónde avanzas.">
      <ProfileForm initial={p.data} />
      <Goals goals={g.data} reload={g.reload} />
      <Data />
      <Button component={Link} to="/diagnostico" variant="contained" size="large" fullWidth>Repetir diagnóstico</Button>
      <Button color="primary" size="large" onClick={signOut}>Cerrar sesión</Button>
    </Page>
  );
}
function ProfileForm({ initial }: { initial: Profile }) {
  const [v, setV] = useState(initial); const run = useAction();
  return (
    <Panel title="Identidad y perfil">
      <TextField label="Nombre" value={v.displayName} onChange={(e) => setV({ ...v, displayName: e.target.value })} />
      <TextField label="Quiero convertirme en…" multiline value={v.identityStatement} onChange={(e) => setV({ ...v, identityStatement: e.target.value })} />
      <TextField label="Zona horaria" value={v.timezone} helperText="Por ejemplo: Europe/Madrid" onChange={(e) => setV({ ...v, timezone: e.target.value })} />
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
        <Button variant="contained" onClick={() => run(() => api('/profile', 'PUT', v), 'Perfil guardado')}>Guardar perfil</Button>
      </Stack>
    </Panel>
  );
}
function Goals({ goals, reload }: { goals: Goal[]; reload: () => void }) {
  const [v, setV] = useState<typeof blank & { id?: string } | null>(null); const run = useAction();
  const act = async (fn: () => Promise<unknown>, msg: string) => { if (await run(fn, msg)) { setV(null); reload(); } };
  const f = (k: 'title' | 'identity' | 'area' | 'description', label: string) => v && <TextField label={label} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />;
  return (
    <Panel title="Objetivos">
      {!goals.length && !v && <Empty>Un objetivo marca la dirección; los hábitos son el sistema para llegar.</Empty>}
      {goals.map((x) => (
        <Stack key={x.id} direction="row" alignItems="center" gap={0.5}>
          <IconButton aria-pressed={x.priority} aria-label={x.priority ? `Quitar prioridad de ${x.title}` : `Marcar como prioridad: ${x.title}`} onClick={() => act(() => api(`/goals/${x.id}`, 'PUT', { ...x, priority: !x.priority }), x.priority ? 'Prioridad quitada' : 'Prioridad marcada')} sx={{ color: x.priority ? '#7B8333' : '#8E927A', ml: -1 }}>{x.priority ? <StarRounded /> : <StarBorderRounded />}</IconButton>
          <Box flex={1} minWidth={0}><Typography fontWeight={x.priority ? 600 : 500}>{x.title}</Typography><Typography variant="body2" color="text.secondary">{[x.area, x.identity, x.status === 'ACHIEVED' ? 'Conseguido' : x.status === 'ARCHIVED' ? 'Archivado' : ''].filter(Boolean).join(' · ')}</Typography></Box>
          <Button size="small" onClick={() => setV(x)}>Editar</Button>
        </Stack>
      ))}
      {v ? <Stack spacing={1.5}>
        {f('title', 'Objetivo *')}{f('identity', 'Identidad relacionada')}{f('area', 'Área personal')}{f('description', 'Descripción')}
        <Select label="Estado" value={v.status} onChange={(s) => setV({ ...v, status: s as Goal['status'] })} options={[['ACTIVE', 'Activo'], ['ACHIEVED', 'Conseguido'], ['ARCHIVED', 'Archivado']]} />
        <FormControlLabel label="Es una prioridad" control={<Checkbox checked={v.priority} onChange={(_, c) => setV({ ...v, priority: c })} />} />
        <Stack direction="row" gap={1}><Button variant="contained" onClick={() => act(() => api(v.id ? `/goals/${v.id}` : '/goals', v.id ? 'PUT' : 'POST', v), 'Objetivo guardado')}>Guardar</Button><Button onClick={() => setV(null)}>Cancelar</Button>
          {v.id && <Button color="error" sx={{ ml: 'auto' }} onClick={() => window.confirm('¿Eliminar este objetivo? Los hábitos se conservan.') && act(() => api(`/goals/${v.id}`, 'DELETE'), 'Objetivo eliminado')}>Eliminar</Button>}</Stack>
      </Stack> : <Box><Button variant="outlined" onClick={() => setV(blank)}>Añadir objetivo</Button></Box>}
    </Panel>
  );
}
function Data() {
  const run = useAction(); const [confirm, setConfirm] = useState('');
  const download = () => run(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api('/export'), null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'habitos-datos.json' }).click();
    URL.revokeObjectURL(url);
  });
  const remove = () => window.confirm('Se borrarán todos tus datos de forma permanente. ¿Continuar?') && run(async () => { await api('/account', 'DELETE', { confirm }); await signOut(); });
  return (
    <>
      <Panel title="Mis datos">
        <Typography variant="body2" color="text.secondary">Descarga todo lo que has registrado en un archivo JSON.</Typography>
        <Button variant="outlined" onClick={download}>Exportar todo (JSON)</Button>
      </Panel>
      <Panel danger title="Eliminar mis datos">
        <Typography variant="body2" color="text.secondary">Se borran hábitos, registros, diario y diagnóstico. No se puede deshacer.</Typography>
        <TextField label="Escribe ELIMINAR para confirmar" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button variant="outlined" color="error" disabled={confirm !== 'ELIMINAR'} onClick={remove}>Eliminar definitivamente</Button>
      </Panel>
    </>
  );
}
