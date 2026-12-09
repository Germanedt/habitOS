import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import type { Prisma as P } from '@prisma/client';
import { addDays, computeStats, isScheduled, localDate, sumStats, versionOn, weekStart } from '@habitos/domain';
import type { HabitInput, HabitLog, HabitStatus, ScheduleVersion, TodayHabit } from '@habitos/shared-types';
import { dateSchema, goalSchema, habitSchema, habitStatusSchema, logSchema } from '@habitos/shared-validation';
import { CurrentUser, Me, Prisma, Zod } from './common';

const include = { goals: true, logs: { orderBy: { date: 'asc' } }, versions: true } satisfies P.HabitInclude;
type Row = P.HabitGetPayload<{ include: typeof include }>;
/** Máximo de días hacia atrás en los que se puede anotar o corregir un registro. */
const BACKFILL_DAYS = 30;

function view(h: Row, today: string, days = 28): TodayHabit {
  const { logs, versions, goals, profileId: _p, createdAt: _c, updatedAt: _u, ...rest } = h;
  const v = versions as ScheduleVersion[];
  const first = [...v.map((x) => x.effectiveFrom), ...logs.map((l) => l.date)].sort()[0] ?? today;
  const from = [first, addDays(today, -(days - 1))].sort()[1];
  const list: HabitLog[] = logs.map((l) => ({ date: l.date, status: l.status, notes: l.notes }));
  const monday = weekStart(today);
  const weekDone = list.filter((l) => l.date >= monday && l.date <= today && l.status !== 'NOT_DONE').length;
  const current = versionOn(v, today);
  const todayLog = list.find((l) => l.date === today) ?? null;
  let scheduledToday = h.status === 'ACTIVE' && isScheduled(v, today);
  if (current?.frequency === 'WEEKLY' && !todayLog && weekDone >= current.timesPerWeek) scheduledToday = false;
  return { ...(rest as unknown as TodayHabit), goalIds: goals.map((g) => g.goalId), scheduledToday, todayLog, weekDone, stats: computeStats(v, list, from, today) };
}

@Controller()
export class HabitsController {
  constructor(private db: Prisma) {}

  private async own(me: Me, id: string) {
    const h = await this.db.habit.findFirst({ where: { id, profileId: me.profileId }, include });
    if (!h) throw new NotFoundException('Hábito no encontrado');
    return h;
  }
  private async checkGoals(me: Me, ids: string[]) {
    if (ids.length && (await this.db.goal.count({ where: { id: { in: ids }, profileId: me.profileId } })) !== new Set(ids).size)
      throw new BadRequestException('Algún objetivo no existe');
  }
  private saveVersion(tx: P.TransactionClient, habitId: string, date: string, h: { frequency: HabitInput['frequency']; scheduledDays: number[]; timesPerWeek: number; status: HabitStatus }) {
    const data = { frequency: h.frequency, scheduledDays: h.scheduledDays, timesPerWeek: h.timesPerWeek, active: h.status === 'ACTIVE' };
    return tx.habitSchedule.upsert({ where: { habitId_effectiveFrom: { habitId, effectiveFrom: date } }, create: { habitId, effectiveFrom: date, ...data }, update: data });
  }

  @Get('habits')
  async list(@CurrentUser() me: Me) {
    const rows = await this.db.habit.findMany({ where: { profileId: me.profileId }, include, orderBy: { createdAt: 'asc' } });
    const today = localDate(me.timezone);
    return { today, habits: rows.map((r) => view(r, today)) };
  }

  @Post('habits')
  async create(@CurrentUser() me: Me, @Body(new Zod(habitSchema)) b: HabitInput) {
    await this.checkGoals(me, b.goalIds);
    const { goalIds, ...data } = b;
    const today = localDate(me.timezone);
    const id = await this.db.$transaction(async (tx) => {
      const h = await tx.habit.create({ data: { ...data, profileId: me.profileId, goals: { create: [...new Set(goalIds)].map((goalId) => ({ goalId })) } } });
      await this.saveVersion(tx, h.id, today, h);
      return h.id;
    });
    return view(await this.own(me, id), today);
  }

  @Put('habits/:id')
  async update(@CurrentUser() me: Me, @Param('id', ParseUUIDPipe) id: string, @Body(new Zod(habitSchema)) b: HabitInput) {
    await this.own(me, id);
    await this.checkGoals(me, b.goalIds);
    const { goalIds, ...data } = b;
    const today = localDate(me.timezone);
    await this.db.$transaction(async (tx) => {
      const h = await tx.habit.update({ where: { id }, data: { ...data, goals: { deleteMany: {}, create: [...new Set(goalIds)].map((goalId) => ({ goalId })) } } });
      await this.saveVersion(tx, id, today, h);
    });
    return view(await this.own(me, id), today);
  }

  @Put('habits/:id/status')
  async status(@CurrentUser() me: Me, @Param('id', ParseUUIDPipe) id: string, @Body(new Zod(habitStatusSchema)) b: { status: HabitStatus }) {
    await this.own(me, id);
    const today = localDate(me.timezone);
    await this.db.$transaction(async (tx) => this.saveVersion(tx, id, today, await tx.habit.update({ where: { id }, data: b })));
    return view(await this.own(me, id), today);
  }

  private checkDate(me: Me, date: string) {
    const today = localDate(me.timezone);
    if (date > today) throw new BadRequestException('No se pueden registrar días futuros');
    if (date < addDays(today, -BACKFILL_DAYS)) throw new BadRequestException(`Solo se pueden editar los últimos ${BACKFILL_DAYS} días`);
    return today;
  }

  @Put('habits/:id/logs/:date')
  async log(@CurrentUser() me: Me, @Param('id', ParseUUIDPipe) id: string, @Param('date', new Zod(dateSchema)) date: string, @Body(new Zod(logSchema)) b: Omit<HabitLog, 'date'>) {
    const h = await this.own(me, id);
    const today = this.checkDate(me, date);
    if (h.status !== 'ACTIVE') throw new BadRequestException('Reactiva el hábito para registrarlo');
    await this.db.habitLog.upsert({ where: { habitId_date: { habitId: id, date } }, create: { habitId: id, date, ...b }, update: b });
    return view(await this.own(me, id), today);
  }

  @Delete('habits/:id/logs/:date')
  async unlog(@CurrentUser() me: Me, @Param('id', ParseUUIDPipe) id: string, @Param('date', new Zod(dateSchema)) date: string) {
    await this.own(me, id);
    const today = this.checkDate(me, date);
    await this.db.habitLog.deleteMany({ where: { habitId: id, date } });
    return view(await this.own(me, id), today);
  }

  @Get('evolution')
  async evolution(@CurrentUser() me: Me) {
    const today = localDate(me.timezone);
    const rows = await this.db.habit.findMany({ where: { profileId: me.profileId, status: { not: 'ARCHIVED' } }, include });
    const monday = weekStart(today);
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const start = addDays(monday, -7 * (7 - i));
      const end = [addDays(start, 6), today].sort()[0];
      // La semana en curso se evalúa hasta hoy; en las pasadas todos sus días ya terminaron.
      const asOf = end < today ? addDays(end, 1) : today;
      const stats = sumStats(rows.map((h) => {
        const v = h.versions as ScheduleVersion[];
        return computeStats(v, h.logs, start, asOf, end);
      }));
      return { start, ...stats };
    });
    const habits = rows.map((h) => { const x = view(h, today, 28); return { id: x.id, name: x.name, status: x.status, stats: x.stats }; });
    const sessions = await this.db.focusSession.findMany({ where: { profileId: me.profileId, startedAt: { gte: new Date(`${addDays(today, -27)}T00:00:00Z`) }, status: { not: 'RUNNING' } } });
    return { today, weeks, habits, total: sumStats(habits.map((h) => h.stats)), focus: { sessions: sessions.length, minutes: sessions.reduce((a, s) => a + (s.actualMinutes ?? 0), 0) } };
  }

  @Get('goals')
  async goals(@CurrentUser() me: Me) {
    return this.db.goal.findMany({ where: { profileId: me.profileId }, orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }] });
  }
  @Post('goals')
  createGoal(@CurrentUser() me: Me, @Body(new Zod(goalSchema)) b: Omit<P.GoalUncheckedCreateInput, 'profileId'>) {
    return this.db.goal.create({ data: { ...b, profileId: me.profileId } });
  }
  @Put('goals/:id')
  async updateGoal(@CurrentUser() me: Me, @Param('id', ParseUUIDPipe) id: string, @Body(new Zod(goalSchema)) b: P.GoalUpdateInput) {
    if (!(await this.db.goal.count({ where: { id, profileId: me.profileId } }))) throw new NotFoundException('Objetivo no encontrado');
    return this.db.goal.update({ where: { id }, data: b });
  }
  @Delete('goals/:id') @HttpCode(204)
  async deleteGoal(@CurrentUser() me: Me, @Param('id', ParseUUIDPipe) id: string) {
    if (!(await this.db.goal.deleteMany({ where: { id, profileId: me.profileId } })).count) throw new NotFoundException('Objetivo no encontrado');
  }
}
