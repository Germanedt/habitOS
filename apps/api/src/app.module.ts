import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountController } from './account.controller';
import { SupabaseAuth } from './auth';
import { AuthGuard, PrismaModule } from './common';
import { DiagnosisController } from './diagnosis.controller';
import { FocusController } from './focus.controller';
import { HabitsController } from './habits.controller';

@Module({
  imports: [PrismaModule],
  controllers: [AccountController, DiagnosisController, HabitsController, FocusController],
  providers: [SupabaseAuth, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
