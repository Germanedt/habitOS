import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isAllowed } from '../src/auth';
import { poolConfig, projectCa, systemCa } from '../src/database';

const remote = 'postgresql://a:b@db.example.test:6543/postgres?sslmode=require';
const empty = () => mkdtempSync(join(tmpdir(), 'certs-'));
const makeCert = () => {
  const d = empty();
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=Prueba', '-keyout', join(d, 'k'), '-out', join(d, 'ca.pem')], { stdio: 'ignore' });
  return readFileSync(join(d, 'ca.pem'), 'utf8');
};

describe('configuración y certificado', () => {
  const pem = makeCert();

  it('local sin TLS; remoto sin certificado da un error claro', () => {
    expect(poolConfig({ DATABASE_URL: 'postgresql://a:b@localhost:5432/x' }).ssl).toBeUndefined();
    expect(() => poolConfig({ DATABASE_URL: remote }, empty())).toThrow('apps/api/certs');
  });
  it('lee el archivo de certs/, también con saltos de línea de Windows, y verifica', () => {
    const dir = empty();
    writeFileSync(join(dir, 'prod-ca.crt'), pem.replace(/\n/g, '\r\n'));
    const c = poolConfig({ DATABASE_URL: remote }, dir);
    expect(c.ssl).toMatchObject({ rejectUnauthorized: true });
    expect(c.connectionString).not.toContain('sslmode');
  });
  it('acepta la variable, también con \\n literales', () => {
    expect(projectCa({ DATABASE_CA_CERT: pem.replace(/\n/g, '\\n') }, empty())!.certs).toHaveLength(1);
  });
  it('rechaza texto de ejemplo y certificados truncados', () => {
    expect(() => projectCa({ DATABASE_CA_CERT: '...' }, empty())).toThrow('formato PEM');
    expect(() => projectCa({ DATABASE_CA_CERT: '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----' }, empty())).toThrow('dañado');
  });
  it('las autoridades del sistema son opcionales y nunca se usan en Vercel', () => {
    expect(systemCa({})).toEqual([]);
    expect(systemCa({ TRUST_SYSTEM_CA: 'true', VERCEL: '1' })).toEqual([]);
  });
  it('en Vercel solo entran los correos permitidos', () => {
    expect(isAllowed('a@x.es', {})).toBe(true);
    expect(isAllowed('a@x.es', { VERCEL: '1' })).toBe(false);
    expect(isAllowed('A@x.es', { VERCEL: '1', ALLOWED_EMAILS: ' a@x.es ' })).toBe(true);
  });
});
