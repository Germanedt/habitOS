// Diagnóstico de configuración, certificado, red, base de datos y Supabase Auth. No muestra claves.
const net = require('node:net');
const tls = require('node:tls');
const { X509Certificate } = require('node:crypto');
const { Client } = require('pg');
const { applySystemCa, poolConfig, projectCa } = require('../.tools/database');

let failures = 0;
const ok = (m) => console.log(`  [OK]    ${m}`);
const warn = (m) => console.log(`  [AVISO] ${m}`);
const fail = (m, hint) => { failures++; console.log(`  [FALLO] ${m}`); if (hint) console.log(`          -> ${hint}`); };
const TLS_CODES = /CERT|SELF_SIGNED|UNABLE_TO|ALTNAME/;

/** Lee la cadena de certificados que llega, sin enviar usuario ni contraseña. */
function peerChain(host, port) {
  return new Promise((resolve) => {
    const sock = net.connect(port, host, () => sock.write(Buffer.from([0, 0, 0, 8, 4, 210, 22, 47])));
    const end = (v) => { sock.destroy(); resolve(v); };
    sock.setTimeout(8000, () => end([]));
    sock.on('error', () => end([]));
    sock.once('data', (d) => {
      if (d[0] !== 83) return end([]);
      const s = tls.connect({ socket: sock, rejectUnauthorized: false, servername: net.isIP(host) ? undefined : host }, () => {
        const out = []; const seen = new Set(); let c = s.getPeerCertificate(true);
        while (c && c.fingerprint256 && !seen.has(c.fingerprint256)) { seen.add(c.fingerprint256); out.push(c); c = c.issuerCertificate; }
        end(out);
      });
      s.on('error', () => end([]));
    });
  });
}
const reach = (host, port) => new Promise((resolve) => {
  const s = net.connect(port, host);
  const end = (v) => { s.destroy(); resolve(v); };
  s.setTimeout(8000, () => end('sin respuesta en 8 s'));
  s.once('connect', () => end(null));
  s.once('error', (e) => end(e.code || e.message));
});

async function main() {
  const env = process.env;
  console.log(`\nNode ${process.version}\n\n1. Variables (apps/api/.env)`);
  for (const name of ['DATABASE_URL', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'ALLOWED_EMAILS']) {
    const v = env[name];
    if (!v) fail(`Falta ${name}`);
    else if (/REF\b|REGION|CONTRASEÑA|tu-correo|\.\.\./.test(v)) fail(`${name} conserva el texto de ejemplo`);
    else ok(name);
  }
  if (/service_role|sb_secret_/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY || '')) fail('Has puesto una clave SECRETA en VITE_SUPABASE_PUBLISHABLE_KEY', 'Usa la publishable. Rota la clave secreta.');
  if (env.NODE_TLS_REJECT_UNAUTHORIZED === '0') fail('NODE_TLS_REJECT_UNAUTHORIZED=0 desactiva la verificación TLS', 'Elimina esa variable');
  let url;
  try { url = new URL(env.DATABASE_URL); } catch { fail('DATABASE_URL no es una URL válida', 'Si la contraseña tiene símbolos, cámbiala por letras y números'); }
  try { applySystemCa(env); if (env.TRUST_SYSTEM_CA === 'true') warn('TRUST_SYSTEM_CA activo: se confía también en las autoridades del sistema operativo'); } catch (e) { fail(e.message); }

  const local = url && ['localhost', '127.0.0.1'].includes(url.hostname);
  console.log('\n2. Certificado de la base de datos');
  let ca = null;
  if (local) ok('Base de datos local: no necesita certificado');
  else {
    try {
      ca = projectCa(env);
      if (!ca) (env.TRUST_SYSTEM_CA === 'true' ? warn : fail)('No hay certificado del proyecto', 'Copia el archivo descargado de Supabase en apps/api/certs');
      for (const pem of ca?.certs ?? []) {
        const c = new X509Certificate(pem);
        const line = `${ca.source}: ${c.subject.replace(/\n/g, ', ')} (caduca ${c.validTo})`;
        if (new Date(c.validTo) < new Date()) fail(`Certificado caducado. ${line}`, 'Descárgalo de nuevo'); else ok(line);
      }
      if (env.DATABASE_CA_CERT && ca) warn('Se usa DATABASE_CA_CERT; los archivos de certs/ se ignoran. En local es más fácil borrar la variable.');
    } catch (e) { fail(e.message, env.DATABASE_CA_CERT ? 'Borra DATABASE_CA_CERT del .env y copia el archivo en apps/api/certs' : 'Descarga de nuevo el archivo'); }
  }

  console.log('\n3. Base de datos');
  if (url) {
    const port = Number(url.port || 5432);
    const blocked = await reach(url.hostname, port);
    if (blocked) fail(`No se llega a ${url.hostname}:${port} (${blocked})`, 'Red, VPN o cortafuegos; o el host está mal copiado');
    else {
      ok(`Puerto ${port} accesible`);
      let client;
      try {
        client = new Client(poolConfig(env));
        await client.connect();
        ok(local ? 'Conexión correcta' : 'Conexión TLS verificada y credenciales correctas');
        const { rows } = await client.query("select tablename, rowsecurity from pg_tables where schemaname = 'public'");
        const names = rows.map((r) => r.tablename);
        if (!names.includes('PersonalProfile') || names.includes('User')) fail('Las tablas faltan o están desactualizadas', 'Ejecuta: pnpm db:setup');
        else {
          ok('Tablas creadas');
          const open = rows.filter((r) => !r.rowsecurity).map((r) => r.tablename);
          if (!local && open.length) fail(`Tablas sin RLS: ${open.join(', ')}`, 'Ejecuta: pnpm db:setup'); else if (!local) ok('RLS activado');
        }
      } catch (e) {
        const tlsError = TLS_CODES.test(e.code || '') || /self[- ]signed|unable to (verify|get)/i.test(e.message);
        if (e.code === '28P01' || /password authentication/i.test(e.message)) fail('Usuario o contraseña incorrectos', 'El usuario del pooler es postgres.<ref del proyecto>');
        else fail(`${e.code ? e.code + ': ' : ''}${e.message}`);
        if (tlsError && !local) {
          const chain = await peerChain(url.hostname, port);
          chain.forEach((c) => console.log(`          recibido: ${c.subject.CN} | emitido por ${c.issuer.CN}`));
          const issuers = chain.map((c) => `${c.issuer.CN} ${c.issuer.O}`).join(' ');
          if (!chain.length) console.log('          -> No se pudo leer la cadena de certificados');
          else if (/supabase/i.test(issuers)) console.log('          -> El servidor es de Supabase: tu archivo no es el certificado correcto. Descárgalo del mismo proyecto.');
          else console.log('          -> El certificado NO lo emite Supabase: algo en tu red (proxy, antivirus) intercepta la conexión.\n             Consulta con IT. Si la CA corporativa está instalada en el sistema, puedes usar TRUST_SYSTEM_CA=true.');
        }
      } finally { await client?.end().catch(() => {}); }
    }
  }

  console.log('\n4. Supabase Auth (HTTPS)');
  const base = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  if (base) {
    try {
      const res = await fetch(`${base}/auth/v1/settings`, { headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY || '' }, signal: AbortSignal.timeout(10000) });
      if (!res.ok) fail(`Supabase respondió ${res.status}`, 'Revisa la URL y la clave publishable');
      else {
        ok('URL y clave publishable correctas');
        const s = await res.json();
        if (s.disable_signup === false) warn('El registro público está abierto en Supabase: desactiva «Allow new users to sign up»');
        const jwks = await (await fetch(`${base}/auth/v1/.well-known/jwks.json`)).json().catch(() => ({}));
        ok(jwks.keys?.length ? 'Claves de firma asimétricas disponibles' : 'Proyecto con clave compartida: la API validará cada sesión consultando a Supabase');
      }
    } catch (e) {
      const code = e.cause?.code || e.name;
      fail(`No se puede conectar por HTTPS (${code})`, TLS_CODES.test(code) ? 'Tu red intercepta HTTPS. Consulta con IT o usa TRUST_SYSTEM_CA=true' : 'Revisa VITE_SUPABASE_URL, la red o el proxy');
    }
  }
  console.log(failures ? `\n${failures} problema(s) por resolver.\n` : '\nTodo correcto. Arranca con: pnpm dev\n');
  process.exitCode = failures ? 1 : 0;
}
main();
