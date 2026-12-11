import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, NotFoundException, Param, Post, Put } from '@nestjs/common';
import type { Diagnosis as Row, Prisma as P } from '@prisma/client';
import { QUESTIONNAIRE_VERSION, buildRecommendations, cleanAnswers, missingQuestions } from '@habitos/domain';
import type { Answers, Diagnosis, RecommendationDecision } from '@habitos/shared-types';
import { decisionSchema, diagnosisSaveSchema } from '@habitos/shared-validation';
import { CurrentUser, Me, Prisma, Zod } from './common';

const view = (d: Row): Diagnosis => ({
  id: d.id, version: d.version, questionnaireVersion: d.questionnaireVersion, currentSection: d.currentSection,
  answers: d.answers as Answers, decisions: d.decisions as unknown as Record<string, RecommendationDecision>,
  completedAt: d.completedAt?.toISOString() ?? null,
  recommendations: d.completedAt ? buildRecommendations(d.answers as Answers) : [],
});

@Controller('diagnosis')
export class DiagnosisController {
  constructor(private db: Prisma) {}

  private latest(profileId: string) { return this.db.diagnosis.findFirst({ where: { profileId }, orderBy: { version: 'desc' } }); }

  @Get()
  async get(@CurrentUser() me: Me) {
    const d = await this.latest(me.profileId);
    // La puerta de entrada de la app mira el último diagnóstico terminado, aunque haya un borrador más reciente.
    const done = d?.completedAt ? d : await this.db.diagnosis.findFirst({ where: { profileId: me.profileId, completedAt: { not: null } }, orderBy: { version: 'desc' } });
    return { diagnosis: d ? view(d) : null, lastCompletedAt: done?.completedAt?.toISOString() ?? null };
  }

  /** Guardado parcial. Si la última versión ya está completada, se crea una nueva y la anterior se conserva. */
  @Put()
  async save(@CurrentUser() me: Me, @Body(new Zod(diagnosisSaveSchema)) b: { answers: Answers; currentSection: number }) {
    const last = await this.latest(me.profileId);
    const data = { answers: cleanAnswers(b.answers) as P.InputJsonValue, currentSection: b.currentSection, questionnaireVersion: QUESTIONNAIRE_VERSION };
    const d = last && !last.completedAt
      ? await this.db.diagnosis.update({ where: { id: last.id }, data })
      : await this.db.diagnosis.create({ data: { ...data, profileId: me.profileId, version: (last?.version ?? 0) + 1 } });
    return { diagnosis: view(d) };
  }

  @Post('complete') @HttpCode(200)
  async complete(@CurrentUser() me: Me) {
    const d = await this.latest(me.profileId);
    if (!d) throw new NotFoundException('Todavía no hay respuestas');
    if (d.completedAt) return { diagnosis: view(d) };
    const missing = missingQuestions(d.answers as Answers);
    if (missing.length) throw new BadRequestException(`Faltan ${missing.length} respuestas obligatorias`);
    return { diagnosis: view(await this.db.diagnosis.update({ where: { id: d.id }, data: { completedAt: new Date() } })) };
  }

  @Put('recommendations/:id')
  async decide(@CurrentUser() me: Me, @Param('id') id: string, @Body(new Zod(decisionSchema)) b: RecommendationDecision) {
    const d = await this.db.diagnosis.findFirst({ where: { profileId: me.profileId, completedAt: { not: null } }, orderBy: { version: 'desc' } });
    if (!d) throw new ConflictException('Completa primero el diagnóstico');
    if (!buildRecommendations(d.answers as Answers).some((r) => r.id === id)) throw new NotFoundException('Recomendación no encontrada');
    const decisions = { ...(d.decisions as object), [id]: b } as unknown as P.InputJsonValue;
    return { diagnosis: view(await this.db.diagnosis.update({ where: { id: d.id }, data: { decisions } })) };
  }
}
