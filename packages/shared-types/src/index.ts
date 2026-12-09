export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7; // ISO: 1 = lunes
export type Frequency = 'DAILY' | 'WEEKLY' | 'CUSTOM';
export type HabitStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
export type LogStatus = 'COMPLETE' | 'PARTIAL' | 'NOT_DONE';
export type GoalStatus = 'ACTIVE' | 'ACHIEVED' | 'ARCHIVED';
export type FocusStatus = 'RUNNING' | 'COMPLETED' | 'PARTIAL' | 'ABANDONED';
export type ReviewType = 'DAILY' | 'WEEKLY';
export type DimensionCode = 'D01' | 'D02' | 'D03' | 'D04' | 'D05' | 'D06';

export interface Profile { id: string; displayName: string; identityStatement: string; timezone: string }
export interface Goal { id: string; title: string; description: string; identity: string; area: string; priority: boolean; status: GoalStatus }

export interface HabitInput {
  name: string; description: string; identity: string;
  cue: string; context: string; craving: string; reward: string;
  targetAction: string; minimumAction: string; unit: string;
  obstacles: string; alternative: string;
  frequency: Frequency; scheduledDays: Weekday[]; timesPerWeek: number;
  goalIds: string[];
}
export interface HabitLog { date: string; status: LogStatus; notes: string }
export interface ScheduleVersion { effectiveFrom: string; frequency: Frequency; scheduledDays: number[]; timesPerWeek: number; active: boolean }
export interface ConsistencyStats {
  opportunities: number; complete: number; partial: number; missed: number;
  consistency: number | null; // 0..1; null si aún no hay oportunidades
  interruptions: number; recoveries: number;
}
export interface Habit extends HabitInput { id: string; status: HabitStatus }
export interface TodayHabit extends Habit { scheduledToday: boolean; todayLog: HabitLog | null; weekDone: number; stats: ConsistencyStats }

export type AnswerValue = string | string[] | number;
export type Answers = Record<string, AnswerValue>;
export interface Question {
  id: string; dimension: DimensionCode; text: string; help?: string;
  type: 'single' | 'multi' | 'scale' | 'text';
  options?: { value: string; label: string }[];
  scaleLabels?: [string, string];
  optional?: boolean;
}
export interface Dimension { code: DimensionCode; title: string; description: string }
export interface Recommendation {
  id: string; title: string; action: string; because: string[]; principle: string;
  suggestedHabit?: Partial<HabitInput>;
}
export interface RecommendationDecision { status: 'ACCEPTED' | 'DISMISSED' | 'PENDING'; customAction?: string }
export interface Diagnosis {
  id: string; version: number; questionnaireVersion: string; answers: Answers;
  currentSection: number; completedAt: string | null;
  decisions: Record<string, RecommendationDecision>; recommendations: Recommendation[];
}
export interface FocusSession {
  id: string; task: string; blocker: string; firstAction: string; plannedMinutes: number;
  actualMinutes: number | null; status: FocusStatus; startedAt: string; endedAt: string | null; notes: string;
}
export interface Review {
  id: string; date: string; type: ReviewType; energyLevel: number | null; mood: string;
  achievements: string; obstacles: string; improvements: string;
}
