import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './setup';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;
let ready: Promise<Handler> | null = null;

/** La aplicación se crea una vez por instancia y se reutiliza entre peticiones. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  ready ??= createApp().then(async (app) => { await app.init(); return app.getHttpAdapter().getInstance() as Handler; });
  try {
    (await ready)(req, res);
  } catch (error) {
    ready = null; // un arranque fallido se reintenta en la siguiente petición
    console.error(error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ message: 'El servidor no ha podido arrancar. Revisa los registros.' }));
  }
}
