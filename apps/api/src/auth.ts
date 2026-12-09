import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createRemoteJWKSet, decodeProtectedHeader, errors, jwtVerify } from 'jose';

export interface Identity { userId: string; email: string }

export function supabaseConfig(env: NodeJS.ProcessEnv) {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!url) throw new Error('Falta VITE_SUPABASE_URL (o SUPABASE_URL)');
  return { url, key };
}

/** HabitOS es personal: en Vercel solo entran los correos de ALLOWED_EMAILS. En local, sin esa variable, cualquiera del proyecto. */
export function isAllowed(email: string, env: NodeJS.ProcessEnv): boolean {
  const list = (env.ALLOWED_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.length ? list.includes(email.toLowerCase()) : !env.VERCEL;
}

/** Valida los tokens emitidos por Supabase Auth. */
@Injectable()
export class SupabaseAuth {
  private config = supabaseConfig(process.env);
  private jwks = createRemoteJWKSet(new URL(`${this.config.url}/auth/v1/.well-known/jwks.json`));

  async verify(token: string): Promise<Identity> {
    const expired = new UnauthorizedException('Tu sesión ha caducado');
    let alg: string | undefined;
    try { alg = decodeProtectedHeader(token).alg; } catch { throw expired; }
    // Proyectos con la clave compartida antigua (HS256): la comprobación la hace el propio Supabase.
    if (alg?.startsWith('HS')) return this.askSupabase(token);
    try {
      const { payload } = await jwtVerify(token, this.jwks, { issuer: `${this.config.url}/auth/v1`, audience: 'authenticated', algorithms: ['ES256', 'RS256', 'EdDSA'] });
      if (!payload.sub || typeof payload.email !== 'string' || !payload.email) throw expired;
      return { userId: payload.sub, email: payload.email };
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e;
      if (e instanceof errors.JOSEError && !(e instanceof errors.JWKSTimeout) && e.code !== 'ERR_JOSE_GENERIC') throw expired;
      console.error('No se pudieron obtener las claves de Supabase Auth', e);
      throw new ServiceUnavailableException('No se puede comprobar la sesión con Supabase. Revisa la conexión de la API.');
    }
  }

  private async askSupabase(token: string): Promise<Identity> {
    let res: Response;
    try { res = await fetch(`${this.config.url}/auth/v1/user`, { headers: { apikey: this.config.key, Authorization: `Bearer ${token}` } }); }
    catch { throw new ServiceUnavailableException('No se puede conectar con Supabase Auth'); }
    if (!res.ok) throw new UnauthorizedException('Tu sesión ha caducado');
    const user = (await res.json()) as { id?: string; email?: string };
    if (!user.id || !user.email) throw new UnauthorizedException('Tu sesión ha caducado');
    return { userId: user.id, email: user.email };
  }
}
