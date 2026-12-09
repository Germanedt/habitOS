import { Body, ConflictException, Controller, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import type { Prisma as P, ReviewType } from '@prisma/client';
import { localDate } from '@habitos/domain';
import { dateSchema, focusEndSchema, focusStartSchema, reviewSchema } from '@habitos/shared-validation';
import { CurrentUser, Me, Prisma, Zod } from './common';

@Controller()
export class FocusController {
  constructor(private db: Prisma) {}

  @Get('focus')
  list(@CurrentUser() me: Me) { return this.db.focusSession.findMany({ where: { profileId: me.profileId }, orderBy: { startedAt: 'desc' }, take: 20 }); }

  @Post('focus')
  async start(@CurrentUser() me: Me, @Body(new Zod(focusStartSchema)) b: Omit<P.FocusSessionUncheckedCreateInput, 'profileId'>) {
    if (await this.db.focusSession.count({ where: { profileId: me.profileId, status: 'RUNNING' } })) throw new ConflictException('Ya tienes una sesión en marcha');
    return this.db.focusSession.create({ data: { ...b, profileId: me.profileId } });
  }

  /** La duración real la calcula el servidor, así el temporizador sobrevive a recargas y cambios de dispositivo. */
  @Post('focus/:id/end') @HttpCode(200)
  async end(@CurrentUser() me: Me, @Param('id', ParseUUIDPipe) id: string, @Body(new Zod(focusEndSchema)) b: { status: 'COMPLETED' | 'PARTIAL' | 'ABANDONED'; notes: string }) {
    const s = await this.db.focusSession.findFirst({ where: { id, profileId: me.profileId, status: 'RUNNING' } });
    if (!s) throw new NotFoundException('No hay ninguna sesión en marcha');
    const endedAt = new Date();
    const actualMinutes = Math.min(Math.round((endedAt.getTime() - s.startedAt.getTime()) / 60_000), 720);
    return this.db.focusSession.update({ where: { id }, data: { ...b, endedAt, actualMinutes } });
  }

  @Get('reviews')
  async reviews(@CurrentUser() me: Me) {
    return { today: localDate(me.timezone), reviews: await this.db.dailyReview.findMany({ where: { profileId: me.profileId }, orderBy: { date: 'desc' }, take: 60 }) };
  }

  @Put('reviews/:date')
  review(@CurrentUser() me: Me, @Param('date', new Zod(dateSchema)) date: string, @Body(new Zod(reviewSchema)) b: Omit<P.DailyReviewUncheckedCreateInput, 'profileId' | 'date'> & { type: ReviewType }) {
    if (date > localDate(me.timezone)) throw new ConflictException('No se puede escribir sobre un día futuro');
    return this.db.dailyReview.upsert({ where: { profileId_date_type: { profileId: me.profileId, date, type: b.type } }, create: { ...b, date, profileId: me.profileId }, update: b });
  }
}
