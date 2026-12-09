# HabitOS

Aplicación web personal para construir hábitos sostenibles y reducir la procrastinación.

## Puesta en marcha y despliegue
Supabase (Auth y PostgreSQL) y Vercel, sin Docker: ver [docs/guia-supabase.md](docs/guia-supabase.md).
Necesitas Node 22 y pnpm para trabajar en local.

## Comprobaciones
```bash
pnpm build && pnpm test && pnpm typecheck  # las pruebas de la API necesitan una base de datos de desarrollo
```

## Estructura
- `apps/web`: React, TypeScript, Vite, Material UI
- `api/index.js`: entrada de la función de Vercel
- `apps/api`: NestJS REST, Supabase Auth, Prisma, PostgreSQL
- `packages/domain`: cuestionario, recomendaciones, fechas y consistencia (lógica pura, probada)
- `packages/shared-types`, `packages/shared-validation` (Zod), `packages/config`
- `docs/`: decisiones tomadas y pendientes
