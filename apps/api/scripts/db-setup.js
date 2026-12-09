// Aplica las migraciones usando la misma conexión que la aplicación (sin el puerto 5432 ni el motor de Prisma)
// y las registra como Prisma, de modo que «prisma migrate deploy» las reconoce.
const { createHash, randomUUID } = require('node:crypto');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join } = require('node:path');
const { Client } = require('pg');
const { poolConfig } = require('../.tools/database');

async function main() {
  const dir = join(__dirname, '..', 'prisma', 'migrations');
  const client = new Client(poolConfig(process.env));
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(72707369)');
    await client.query(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      "id" VARCHAR(36) PRIMARY KEY, "checksum" VARCHAR(64) NOT NULL, "finished_at" TIMESTAMPTZ, "migration_name" VARCHAR(255) NOT NULL,
      "logs" TEXT, "rolled_back_at" TIMESTAMPTZ, "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(), "applied_steps_count" INTEGER NOT NULL DEFAULT 0)`);
    await client.query('ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY');
    const done = new Set((await client.query('SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')).rows.map((r) => r.migration_name));
    // Tablas creadas a mano desde el SQL Editor: la migración inicial se da por aplicada.
    const manual = (await client.query(`SELECT to_regclass('public."PersonalProfile"') IS NOT NULL AS x`)).rows[0].x;
    for (const name of readdirSync(dir).filter((n) => statSync(join(dir, n)).isDirectory()).sort()) {
      if (done.has(name)) continue;
      const sql = readFileSync(join(dir, name, 'migration.sql'));
      const skip = manual && name.endsWith('_init');
      if (!skip) await client.query(sql.toString('utf8'));
      await client.query('INSERT INTO "_prisma_migrations" (id, checksum, migration_name, finished_at, applied_steps_count) VALUES ($1, $2, $3, now(), 1)', [randomUUID(), createHash('sha256').update(sql).digest('hex'), name]);
      console.log(`${skip ? 'Ya existía' : 'Aplicada'}: ${name}`);
    }
    await client.query('COMMIT');
    console.log('Base de datos lista.');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { await client.end(); }
}
main().catch((e) => { console.error(`Error: ${e.message}\nEjecuta «pnpm db:check» para ver el motivo.`); process.exitCode = 1; });
