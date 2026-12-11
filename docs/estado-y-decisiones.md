# Estado y decisiones (construcción del 4 de diciembre de 2026)

Construido desde cero a partir de la base de conocimiento v1.0. El starter anterior no estaba disponible.

## Decisiones tomadas que conviene validar
| Tema | Decisión provisional |
|---|---|
| Cuestionario | 16 preguntas nuevas (`packages/domain/src/questionnaire.ts`). **No** es el de zenApp. |
| Recomendaciones | Reglas deterministas, máximo 5, cada una muestra las respuestas que la activan. |
| Consistencia | (completas + 0,5 × parciales) / oportunidades. Hoy sin registro no cuenta como fallo. |
| Frecuencia semanal | Oportunidades = N veces por semana; semanas incompletas prorrateadas. |
| Recuperación | Veces que, tras fallar, se vuelve a registrar avance. Solo frecuencias con orden de días fiable (diaria y días concretos); en la semanal es orientativa. |
| Historial | Cada cambio de planificación o pausa crea una versión con fecha. |
| Registro atrasado | Hasta 30 días (la interfaz solo ofrece hoy). |
| Diagnóstico | Editar uno completado crea una versión nueva. |
| Color | #99A149 con texto oscuro, porque con texto blanco el contraste es insuficiente. |
| Despliegue | Un proyecto de Vercel (web y API) y PostgreSQL de Supabase. Autenticación con Supabase Auth; la API valida sus tokens. Los datos pasan siempre por la API. |
| Seguridad en Supabase | RLS sin políticas en todas las tablas; solo la API accede. |
| Cuentas | Se crean en el panel de Supabase; en Vercel solo entran `ALLOWED_EMAILS`. |
| Borrado | «Eliminar mis datos» borra los datos de HabitOS; el usuario de acceso se elimina en Supabase. |
| Prisma | `engineType = "client"` con adaptador `pg` (sin motor de consultas nativo). |

## Limitaciones conocidas
- La sesión de Supabase se guarda en el navegador (`localStorage`).
- Sin pantalla de recuperación o cambio de contraseña: se gestiona en Supabase.
- La migración inicial se generó con un script propio, porque el entorno de construcción no permitía descargar el motor de migraciones de Prisma. Se aplicó y probó en PostgreSQL 16. El primer despliegue la aplica con `prisma migrate deploy`; conviene confirmar después con `prisma migrate diff` que no hay diferencias con el esquema.
- Faltan: recordatorios, registro de días atrasados en la interfaz, historial de diagnósticos en la interfaz, backups, política de privacidad, pruebas amplias de la interfaz.
- No está lista para datos personales reales en internet sin HTTPS, backups y los puntos anteriores.

## Siguientes pasos sugeridos
1. Recuperar el cuestionario de zenApp y validar las preguntas.
2. Revisar las reglas de consistencia y recomendaciones.
3. Definir backups y recuperación de contraseña.

## Diseño de pantallas aplicado (v. con diseño)
- Tema y tokens en `apps/web/src/theme.ts` (oliva #99A149; #565C20 para texto sobre claro; #7B8333 bordes; #9B2C1F peligro).
- Móvil primero: cabecera de 56 px con avatar (→ Mis preferencias; desde ahí «Repetir diagnóstico») y barra inferior (Hoy, Hábitos, Enfoque, Diario, Evolución). Desde `md` (900 px) pasa a barra lateral de 248 px con Diagnóstico y Mis preferencias.
- Editor de hábito: pantalla completa en móvil, panel lateral en escritorio.
- El diagnóstico es la puerta de entrada: al iniciar sesión, si nunca se completó o el último terminado tiene más de 30 días, la app muestra el diagnóstico a pantalla completa y no deja pasar hasta terminarlo (botón «Entrar en HabitOS» tras las recomendaciones). Desde Mis preferencias, «Repetir diagnóstico» abre la misma pantalla a pantalla completa, empieza de cero (sin respuestas previas, para no influir) y solo añade «Cancelar»; el anterior se conserva hasta completar el nuevo. Hoy ya no muestra avisos de diagnóstico. `GET /diagnosis` devuelve también `lastCompletedAt`.
- Diferencias con el lienzo: no hay tira semanal por días en Hoy (la API no devuelve el detalle diario); Diagnóstico mantiene un asistente por dimensiones con las recomendaciones dentro del resumen (no es una pantalla aparte); Enfoque conserva el campo «¿Cómo ha ido?» en la sesión.
