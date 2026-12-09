import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable, OnModuleDestroy, PipeTransform, SetMetadata, UnauthorizedException, createParamDecorator, Global, Module } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import type { ZodTypeAny } from 'zod';
import { timezoneSchema } from '@habitos/shared-validation';
import { SupabaseAuth, isAllowed } from './auth';
import { poolConfig } from './database';

@Injectable()
export class Prisma extends PrismaClient implements OnModuleDestroy {
  constructor() { super({ adapter: new PrismaPg(poolConfig(process.env)) }); }
  async onModuleDestroy() { await this.$disconnect(); }
}
@Global()
@Module({ providers: [Prisma], exports: [Prisma] })
export class PrismaModule {}

export class Zod implements PipeTransform {
  constructor(private schema: ZodTypeAny) {}
  transform(value: unknown) {
    const r = this.schema.safeParse(value);
    if (r.success) return r.data;
    throw new BadRequestException({ message: r.error.issues[0].message, issues: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
  }
}

export const Public = () => SetMetadata('public', true);
export interface Me { userId: string; profileId: string; timezone: string }
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().me as Me);

/** Todo endpoint exige una sesión de Supabase salvo que se marque @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private auth: SupabaseAuth, private reflector: Reflector, private db: Prisma) {}
  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>('public', [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException('Inicia sesión para continuar');
    const { userId, email } = await this.auth.verify(token);
    if (!isAllowed(email, process.env)) throw new ForbiddenException('Este correo no está autorizado. Revisa ALLOWED_EMAILS.');
    let profile = await this.db.personalProfile.findUnique({ where: { userId } });
    if (!profile) {
      // Primera entrada: se crea el perfil. La web lanza varias peticiones a la vez, así que se inserta
      // con «ON CONFLICT DO NOTHING» y después se lee la fila que haya quedado.
      const tz = timezoneSchema.safeParse(req.headers['x-timezone']);
      await this.db.personalProfile.createMany({ data: [{ userId, displayName: email.split('@')[0].slice(0, 60), timezone: tz.success ? tz.data : 'Europe/Madrid' }], skipDuplicates: true });
      profile = await this.db.personalProfile.findUniqueOrThrow({ where: { userId } });
    }
    req.me = { userId, profileId: profile.id, timezone: profile.timezone } satisfies Me;
    return true;
  }
}
