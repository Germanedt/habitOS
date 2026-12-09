import { execSync } from 'node:child_process';
const run = (cmd) => execSync(cmd, { stdio: 'inherit' });

run('pnpm turbo run build');

// Solo producción toca la base de datos: una vista previa nunca debe migrarla.
if (process.env.VERCEL_ENV === 'production') {
  if (!process.env.DIRECT_URL) throw new Error('Falta DIRECT_URL en las variables de entorno de Vercel');
  run('pnpm db:deploy');
}
