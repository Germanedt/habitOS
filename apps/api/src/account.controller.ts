import { Body, Controller, Delete, Get, HttpCode, Put } from '@nestjs/common';
import type { Prisma as P } from '@prisma/client';
import { deleteDataSchema, profileSchema } from '@habitos/shared-validation';
import { CurrentUser, Me, Prisma, Public, Zod } from './common';

@Controller()
export class AccountController {
  constructor(private db: Prisma) {}

  @Public() @Get('health')
  health() { return { status: 'ok' }; }

  @Get('profile')
  profile(@CurrentUser() me: Me) { return this.db.personalProfile.findUnique({ where: { id: me.profileId } }); }

  @Put('profile')
  update(@CurrentUser() me: Me, @Body(new Zod(profileSchema)) b: P.PersonalProfileUpdateInput) {
    return this.db.personalProfile.update({ where: { id: me.profileId }, data: b });
  }

  @Get('export')
  async export(@CurrentUser() me: Me) {
    const data = await this.db.personalProfile.findUnique({
      where: { id: me.profileId },
      include: { diagnoses: true, goals: true, habits: { include: { logs: true, versions: true, goals: true } }, focusSessions: true, reviews: true },
    });
    return { exportedAt: new Date().toISOString(), data };
  }

  /** Borra todos los datos de HabitOS. El usuario de acceso se elimina desde Supabase. */
  @Delete('account') @HttpCode(204)
  async remove(@CurrentUser() me: Me, @Body(new Zod(deleteDataSchema)) _b: unknown) {
    await this.db.personalProfile.delete({ where: { id: me.profileId } });
  }
}
