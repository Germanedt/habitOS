-- CreateEnum
CREATE TYPE "Frequency" AS ENUM ('DAILY', 'WEEKLY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "HabitStatus" AS ENUM ('ACTIVE', 'PAUSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "LogStatus" AS ENUM ('COMPLETE', 'PARTIAL', 'NOT_DONE');

-- CreateEnum
CREATE TYPE "GoalStatus" AS ENUM ('ACTIVE', 'ACHIEVED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "FocusStatus" AS ENUM ('RUNNING', 'COMPLETED', 'PARTIAL', 'ABANDONED');

-- CreateEnum
CREATE TYPE "ReviewType" AS ENUM ('DAILY', 'WEEKLY');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "displayName" TEXT NOT NULL,
    "identityStatement" TEXT NOT NULL DEFAULT '',
    "timezone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PersonalProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Diagnosis" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "questionnaireVersion" TEXT NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "decisions" JSONB NOT NULL DEFAULT '{}',
    "currentSection" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Diagnosis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Goal" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "identity" TEXT NOT NULL DEFAULT '',
    "area" TEXT NOT NULL DEFAULT '',
    "priority" BOOLEAN NOT NULL DEFAULT false,
    "status" "GoalStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Goal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Habit" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "identity" TEXT NOT NULL DEFAULT '',
    "cue" TEXT NOT NULL DEFAULT '',
    "context" TEXT NOT NULL DEFAULT '',
    "craving" TEXT NOT NULL DEFAULT '',
    "reward" TEXT NOT NULL DEFAULT '',
    "targetAction" TEXT NOT NULL,
    "minimumAction" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT '',
    "obstacles" TEXT NOT NULL DEFAULT '',
    "alternative" TEXT NOT NULL DEFAULT '',
    "frequency" "Frequency" NOT NULL,
    "scheduledDays" INTEGER[],
    "timesPerWeek" INTEGER NOT NULL DEFAULT 3,
    "status" "HabitStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Habit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HabitSchedule" (
    "habitId" UUID NOT NULL,
    "effectiveFrom" TEXT NOT NULL,
    "frequency" "Frequency" NOT NULL,
    "scheduledDays" INTEGER[],
    "timesPerWeek" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL,
    CONSTRAINT "HabitSchedule_pkey" PRIMARY KEY ("habitId", "effectiveFrom")
);

-- CreateTable
CREATE TABLE "GoalHabit" (
    "goalId" UUID NOT NULL,
    "habitId" UUID NOT NULL,
    CONSTRAINT "GoalHabit_pkey" PRIMARY KEY ("goalId", "habitId")
);

-- CreateTable
CREATE TABLE "HabitLog" (
    "id" UUID NOT NULL,
    "habitId" UUID NOT NULL,
    "date" TEXT NOT NULL,
    "status" "LogStatus" NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "HabitLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FocusSession" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "task" TEXT NOT NULL,
    "blocker" TEXT NOT NULL DEFAULT '',
    "firstAction" TEXT NOT NULL,
    "plannedMinutes" INTEGER NOT NULL,
    "actualMinutes" INTEGER,
    "status" "FocusStatus" NOT NULL DEFAULT 'RUNNING',
    "notes" TEXT NOT NULL DEFAULT '',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    CONSTRAINT "FocusSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyReview" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "date" TEXT NOT NULL,
    "type" "ReviewType" NOT NULL DEFAULT 'DAILY',
    "energyLevel" INTEGER,
    "mood" TEXT NOT NULL DEFAULT '',
    "achievements" TEXT NOT NULL DEFAULT '',
    "obstacles" TEXT NOT NULL DEFAULT '',
    "improvements" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DailyReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE UNIQUE INDEX "PersonalProfile_userId_key" ON "PersonalProfile"("userId");

CREATE UNIQUE INDEX "Diagnosis_profileId_version_key" ON "Diagnosis"("profileId", "version");

CREATE INDEX "Goal_profileId_idx" ON "Goal"("profileId");

CREATE INDEX "Habit_profileId_idx" ON "Habit"("profileId");

CREATE UNIQUE INDEX "HabitLog_habitId_date_key" ON "HabitLog"("habitId", "date");

CREATE INDEX "FocusSession_profileId_startedAt_idx" ON "FocusSession"("profileId", "startedAt");

CREATE UNIQUE INDEX "DailyReview_profileId_date_type_key" ON "DailyReview"("profileId", "date", "type");

ALTER TABLE "PersonalProfile" ADD CONSTRAINT "PersonalProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Diagnosis" ADD CONSTRAINT "Diagnosis_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PersonalProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Goal" ADD CONSTRAINT "Goal_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PersonalProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Habit" ADD CONSTRAINT "Habit_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PersonalProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "HabitSchedule" ADD CONSTRAINT "HabitSchedule_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GoalHabit" ADD CONSTRAINT "GoalHabit_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GoalHabit" ADD CONSTRAINT "GoalHabit_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "HabitLog" ADD CONSTRAINT "HabitLog_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FocusSession" ADD CONSTRAINT "FocusSession_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PersonalProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DailyReview" ADD CONSTRAINT "DailyReview_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PersonalProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
