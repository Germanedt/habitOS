# Puesta en marcha con Supabase (Windows, macOS o Linux)

## 1. En Supabase (proyecto de desarrollo)
1. **Authentication > Users > Add user > Create new user**: tu correo y una contraseña segura, con **Auto Confirm User**.
2. **Authentication > Sign In / Providers**: desactiva **Allow new users to sign up**.
3. Copia la **Project URL** y la clave **publishable** (Project Settings > API Keys). Nunca la secreta.
4. **Connect**: copia la cadena **Transaction pooler** (puerto 6543).
5. **Database Settings > SSL Configuration**: descarga el certificado.

## 2. En tu equipo
```bash
pnpm install
cp apps/api/.env.example apps/api/.env
```
- Rellena `apps/api/.env`.
- Copia el certificado descargado, sin abrirlo ni editarlo, en `apps/api/certs/`.

```bash
pnpm db:check    # diagnostica variables, certificado, red, base de datos y Auth
pnpm db:setup    # crea o actualiza las tablas (por el puerto 6543)
pnpm db:check    # debe terminar en «Todo correcto»
pnpm dev         # http://localhost:5173
```

## 3. Errores de certificado y conexión
| Mensaje de `db:check` | Causa | Solución |
|---|---|---|
| No hay certificado del proyecto | El archivo no está en `apps/api/certs` o no termina en .crt, .pem o .cer | Cópialo ahí |
| No tiene formato PEM / incompleto o dañado | Archivo editado o mal descargado | Descárgalo otra vez |
| Certificado caducado | CA antigua | Descarga la vigente |
| Fallo TLS y «El servidor es de Supabase» | Certificado equivocado, o queda un `DATABASE_CA_CERT` antiguo en el `.env` | Borra esa variable y usa el archivo correcto |
| Fallo TLS y «NO lo emite Supabase» | Un proxy o antivirus intercepta la conexión | Consulta con IT; ver abajo |
| No se llega a host:6543 | Puerto bloqueado o host mal copiado | Otra red o pedir apertura |
| Usuario o contraseña incorrectos | Credenciales | Usuario `postgres.<ref>`; contraseña sin símbolos |
| Fallo HTTPS en Supabase Auth | URL errónea, proxy o interceptación | Revisa la URL y la red |

### Redes corporativas
`TRUST_SYSTEM_CA="true"` hace que la API confíe también en las autoridades instaladas en el sistema operativo.
La conexión se sigue verificando, pero quien controle esa autoridad (tu empresa) puede leer el tráfico,
incluida la contraseña de la base de datos. Úsalo solo si tu empresa lo permite. Se ignora en Vercel.
Requiere Node 22.19, 24.5 o superior. Nunca uses `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## 4. Vercel
1. Usa un **segundo** proyecto de Supabase para producción y repite el paso 1.
2. Guarda su certificado en `apps/api/certs/` y súbelo al repositorio (es público). Si es distinto del de desarrollo, pueden convivir los dos.
3. Importa el repositorio privado en Vercel (directorio raíz) y añade, solo en **Production**:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `ALLOWED_EMAILS`, `DATABASE_URL` (6543) y `DIRECT_URL` (5432).
4. Despliega. La compilación aplica las migraciones. Comprueba `/api/health` e inicia sesión.

La región de las funciones está en `vercel.json` (`fra1`).
