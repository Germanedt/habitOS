import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        'X-Timezone': Intl.DateTimeFormat().resolvedOptions().timeZone,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error('No hay conexión con el servidor'); }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) await supabase?.auth.signOut({ scope: 'local' });
    if (res.status === 500) throw new Error('Error en el servidor. Revisa la terminal de la API o ejecuta «pnpm db:check».');
    throw new Error(data?.message ?? 'Algo no ha ido bien. Inténtalo de nuevo.');
  }
  return data as T;
}

export function useApi<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const reload = useCallback(() => api<T>(path).then((d) => { setData(d); setError(''); }).catch((e: Error) => setError(e.message)), [path]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, reload, setData };
}
