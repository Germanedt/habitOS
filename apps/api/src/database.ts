import { X509Certificate } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as tls from 'node:tls';
import type { PoolConfig } from 'pg';

export const CERTS_DIR = join(__dirname, '..', 'certs');
const PEM = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g;

function parse(text: string, source: string): string[] {
  const blocks = text.match(PEM);
  if (!blocks) throw new Error(`El certificado de ${source} no tiene formato PEM (-----BEGIN CERTIFICATE-----)`);
  for (const pem of blocks) {
    try { new X509Certificate(pem); } catch { throw new Error(`El certificado de ${source} está incompleto o dañado`); }
  }
  return blocks;
}

/** CA del proyecto: variable DATABASE_CA_CERT o, si no existe, los archivos .crt/.pem/.cer de apps/api/certs. */
export function projectCa(env: NodeJS.ProcessEnv, dir: string = CERTS_DIR): { source: string; certs: string[] } | null {
  const inline = env.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim();
  if (inline) return { source: 'DATABASE_CA_CERT', certs: parse(inline, 'DATABASE_CA_CERT') };
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.(crt|pem|cer)$/i.test(f)) : [];
  if (!files.length) return null;
  return { source: files.join(', '), certs: files.flatMap((f) => parse(readFileSync(join(dir, f), 'utf8'), f)) };
}

/**
 * TRUST_SYSTEM_CA=true (solo en local) añade las autoridades instaladas en el sistema operativo, necesario
 * cuando una red corporativa inspecciona el tráfico. El certificado se sigue verificando.
 */
export function systemCa(env: NodeJS.ProcessEnv): string[] {
  if (env.TRUST_SYSTEM_CA !== 'true' || env.VERCEL) return [];
  const api = tls as unknown as { getCACertificates?: (type: string) => string[] };
  if (!api.getCACertificates) throw new Error('TRUST_SYSTEM_CA necesita Node 22.15 o superior');
  return [...api.getCACertificates('default'), ...api.getCACertificates('system')];
}

/** Aplica también las autoridades del sistema a las llamadas HTTPS (Supabase Auth). */
export function applySystemCa(env: NodeJS.ProcessEnv) {
  const certs = systemCa(env);
  if (!certs.length) return;
  const api = tls as unknown as { setDefaultCACertificates?: (c: string[]) => void };
  if (!api.setDefaultCACertificates) throw new Error('TRUST_SYSTEM_CA necesita Node 22.19, 24.5 o superior');
  api.setDefaultCACertificates(certs);
}

/** En local sin TLS; en remoto (Supabase) se exige TLS con el certificado verificado. */
export function poolConfig(env: NodeJS.ProcessEnv, dir: string = CERTS_DIR): PoolConfig {
  if (!env.DATABASE_URL) throw new Error('Falta DATABASE_URL');
  const url = new URL(env.DATABASE_URL);
  // pg da prioridad a los parámetros ssl* de la URL sobre la opción `ssl`: se retiran.
  for (const key of [...url.searchParams.keys()]) if (key.startsWith('ssl')) url.searchParams.delete(key);
  const base: PoolConfig = { connectionString: url.toString(), max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 };
  if (['localhost', '127.0.0.1'].includes(url.hostname)) return base;
  const ca = [...(projectCa(env, dir)?.certs ?? []), ...systemCa(env)];
  if (!ca.length) throw new Error('Falta el certificado de la base de datos: cópialo en apps/api/certs (Supabase > Database Settings > SSL Configuration)');
  return { ...base, ssl: { ca, rejectUnauthorized: true } };
}
