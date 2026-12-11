import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createServer, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { QUESTIONS, localDate } from '@habitos/domain';
import { AppModule } from '../src/app.module';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';

try { process.loadEnvFile('.env'); } catch { /* sin .env: se usan las variables del entorno */ }
// Las pruebas simulan Supabase Auth con un servidor local de claves; no tocan tu proyecto de Auth.
delete process.env.ALLOWED_EMAILS;

describe('API HabitOS (necesita PostgreSQL con migraciones aplicadas)', () => {
  let app: INestApplication;
  const stamp = Date.now();
  const tokens: string[] = [];
  const http = () => request(app.getHttpServer());
  const as = (i: number) => ({ Authorization: `Bearer ${tokens[i]}` });
  const today = localDate('Europe/Madrid');

  let keys: Server;
  let sign: (sub: string, email: string, opts?: { exp?: string; aud?: string }) => Promise<string>;

  beforeAll(async () => {
    const { publicKey, privateKey } = await generateKeyPair('ES256');
    const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
    keys = createServer((_q, res) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ keys: [jwk] })); });
    await new Promise<void>((r) => keys.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(keys.address() as AddressInfo).port}`;
    process.env.SUPABASE_URL = base;
    sign = (sub, email, o = {}) => new SignJWT({ email }).setProtectedHeader({ alg: 'ES256', kid: 'k1' }).setSubject(sub)
      .setIssuer(`${base}/auth/v1`).setAudience(o.aud ?? 'authenticated').setExpirationTime(o.exp ?? '10m').sign(privateKey);
    const ref = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = ref.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    for (const n of [0, 1]) tokens.push(await sign(randomUUID(), `t${n}-${stamp}@example.test`));
  });
  afterAll(async () => {
    for (const i of [0, 1]) await http().delete('/api/account').set(as(i)).send({ confirm: 'ELIMINAR' }).expect(204);
    await app.close();
    keys.close();
  });

  it('rechaza tokens caducados, de otra audiencia, falsos y correos no autorizados', async () => {
    const auth = (t: string) => http().get('/api/profile').set({ Authorization: `Bearer ${t}` });
    await auth('basura').expect(401);
    await auth(await sign(randomUUID(), 'a@x.test', { exp: '-1m' })).expect(401);
    await auth(await sign(randomUUID(), 'a@x.test', { aud: 'otra' })).expect(401);
    const [h, p] = tokens[0].split('.');
    await auth(`${h}.${p}.firma`).expect(401);
    process.env.ALLOWED_EMAILS = 'solo@yo.test';
    await auth(tokens[0]).expect(403);
    delete process.env.ALLOWED_EMAILS;
    const ok = await http().get('/api/profile').set({ ...as(0), 'X-Timezone': 'America/Bogota' }).expect(200);
    expect(ok.body.timezone).toBe('America/Bogota');
    await http().put('/api/profile').set(as(0)).send({ displayName: 'T0', timezone: 'Europe/Madrid' }).expect(200);
  });

  it('la primera entrada admite varias peticiones simultáneas', async () => {
    const t = await sign(randomUUID(), `nuevo-${stamp}@example.test`);
    const h = { Authorization: `Bearer ${t}` };
    const results = await Promise.all(Array.from({ length: 6 }, () => http().get('/api/goals').set(h)));
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
    await http().delete('/api/account').set(h).send({ confirm: 'ELIMINAR' }).expect(204);
  });

  it('exige autenticación', async () => {
    await http().get('/api/habits').expect(401);
    await http().get('/api/health').expect(200);
  });

  it('diagnóstico: parcial, completo, versionado y con decisiones', async () => {
    await http().put('/api/diagnosis').set(as(0)).send({ answers: { q101: 'none' }, currentSection: 1 }).expect(200);
    await http().post('/api/diagnosis/complete').set(as(0)).expect(400);
    const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.type === 'scale' ? 4 : q.type === 'single' ? q.options![0].value : q.type === 'multi' ? [q.options![0].value] : 'texto']));
    await http().put('/api/diagnosis').set(as(0)).send({ answers, currentSection: 6 }).expect(200);
    const done = await http().post('/api/diagnosis/complete').set(as(0)).expect(200);
    expect(done.body.diagnosis.recommendations.length).toBeGreaterThan(0);
    const id = done.body.diagnosis.recommendations[0].id;
    await http().put(`/api/diagnosis/recommendations/${id}`).set(as(0)).send({ status: 'ACCEPTED', customAction: 'a mi manera' }).expect(200);
    const next = await http().put('/api/diagnosis').set(as(0)).send({ answers, currentSection: 0 }).expect(200);
    expect(next.body.diagnosis.version).toBe(2);
    const g = await http().get('/api/diagnosis').set(as(0)).expect(200);
    expect(g.body.diagnosis.completedAt).toBeNull();
    expect(g.body.lastCompletedAt).toBe(done.body.diagnosis.completedAt);
  });

  it('hábitos: acción mínima obligatoria, registro, historial y aislamiento entre usuarios', async () => {
    const goal = await http().post('/api/goals').set(as(0)).send({ title: 'Aprender' }).expect(201);
    const body = { name: 'Leer', targetAction: '20 páginas', minimumAction: 'Una página', frequency: 'DAILY', goalIds: [goal.body.id] };
    await http().post('/api/habits').set(as(0)).send({ ...body, minimumAction: ' ' }).expect(400);
    await http().post('/api/habits').set(as(1)).send(body).expect(400); // objetivo ajeno
    const h = await http().post('/api/habits').set(as(0)).send(body).expect(201);
    const url = `/api/habits/${h.body.id}`;
    await http().put(`${url}/logs/${today}`).set(as(0)).send({ status: 'PARTIAL' }).expect(200);
    await http().put(`${url}/logs/2999-01-01`).set(as(0)).send({ status: 'COMPLETE' }).expect(400);
    await http().put(`${url}/logs/${today}`).set(as(1)).send({ status: 'COMPLETE' }).expect(404);
    await http().put(url).set(as(1)).send({ ...body, goalIds: [] }).expect(404);
    const edited = await http().put(url).set(as(0)).send({ ...body, name: 'Leer más' }).expect(200);
    expect(edited.body.todayLog.status).toBe('PARTIAL');
    const paused = await http().put(`${url}/status`).set(as(0)).send({ status: 'PAUSED' }).expect(200);
    expect(paused.body.scheduledToday).toBe(false);
    expect((await http().get('/api/habits').set(as(1))).body.habits).toEqual([]);
    await http().get('/api/evolution').set(as(0)).expect(200);
  });

  it('enfoque, diario y exportación', async () => {
    const s = await http().post('/api/focus').set(as(0)).send({ task: 'Estudiar', firstAction: 'Abrir el proyecto', plannedMinutes: 10 }).expect(201);
    await http().post('/api/focus').set(as(0)).send({ task: 'Otra', firstAction: 'x', plannedMinutes: 5 }).expect(409);
    await http().post(`/api/focus/${s.body.id}/end`).set(as(1)).send({ status: 'COMPLETED' }).expect(404);
    await http().post(`/api/focus/${s.body.id}/end`).set(as(0)).send({ status: 'COMPLETED' }).expect(200);
    await http().put(`/api/reviews/${today}`).set(as(0)).send({ type: 'DAILY', energyLevel: 3 }).expect(200);
    const x = await http().get('/api/export').set(as(0)).expect(200);
    expect(x.body.data.reviews).toHaveLength(1);
    expect(JSON.stringify(x.body)).not.toContain('passwordHash');
  });
});
