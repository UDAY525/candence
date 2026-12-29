import { z } from 'zod';

export const ProblemDetailSchema = z.object({
  type: z.string().optional(),
  title: z.string().optional(),
  status: z.number().optional(),
  detail: z.string().optional(),
  errorCode: z.string().optional(),
  fieldErrors: z.record(z.string()).optional(),
}).passthrough();

export type ProblemDetail = z.infer<typeof ProblemDetailSchema>;

export const UserProfileSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string(),
  timezone: z.string(),
  workDays: z.number().int().min(1).max(127),
  defaultFocusSec: z.number().int(),
  defaultBreakSec: z.number().int(),
  currentStreak: z.number().int(),
  longestStreak: z.number().int(),
  streakFreezes: z.number().int(),
  lastActiveDate: z.string().nullable(),
  createdAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const AuthResponseSchema = z.object({
  accessToken: z.string(),
  expiresInSeconds: z.number(),
  user: UserProfileSchema,
  personalWorkspaceId: z.string().uuid().nullable(),
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const RegisterFormSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  timezone: z.string().min(1),
});
export type RegisterForm = z.infer<typeof RegisterFormSchema>;

export const LoginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginForm = z.infer<typeof LoginFormSchema>;

export const WorkspaceRoleSchema = z.enum(['OWNER', 'ADMIN', 'MEMBER']);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

export const WorkspaceSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  isPersonal: z.boolean(),
  standupCutoffTime: z.string(),
  myRole: WorkspaceRoleSchema,
  memberCount: z.number().int(),
  createdAt: z.string(),
});
export type WorkspaceSummary = z.infer<typeof WorkspaceSummarySchema>;

export const ActiveFocusPresenceSchema = z.object({
  status: z.string(),
  mode: z.string(),
  label: z.string(),
  expectedEndAt: z.string().nullable(),
  remainingSeconds: z.number(),
});
export type ActiveFocusPresence = z.infer<typeof ActiveFocusPresenceSchema>;

export const WorkspaceMemberSchema = z.object({
  userId: z.string().uuid(),
  displayName: z.string(),
  email: z.string(),
  timezone: z.string(),
  role: WorkspaceRoleSchema,
  joinedAt: z.string(),
  focusPresence: ActiveFocusPresenceSchema.nullable(),
  serverNow: z.string(),
});
export type WorkspaceMember = z.infer<typeof WorkspaceMemberSchema>;

export const InviteResponseSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  token: z.string(),
  inviteUrl: z.string(),
  role: WorkspaceRoleSchema,
  maxUses: z.number(),
  useCount: z.number(),
  expiresAt: z.string(),
});
export type InviteResponse = z.infer<typeof InviteResponseSchema>;

export const AcceptInviteResponseSchema = z.object({
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  role: WorkspaceRoleSchema,
  alreadyMember: z.boolean(),
});
export type AcceptInviteResponse = z.infer<typeof AcceptInviteResponseSchema>;

export const TimerModeSchema = z.enum(['FOCUS', 'SHORT_BREAK', 'LONG_BREAK']);
export type TimerMode = z.infer<typeof TimerModeSchema>;

export const TimerStatusSchema = z.enum([
  'RUNNING',
  'PAUSED',
  'COMPLETED',
  'AUTO_COMPLETED',
  'CANCELLED',
]);
export type TimerStatus = z.infer<typeof TimerStatusSchema>;

export const FocusSessionSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  standupId: z.string().uuid().nullable(),
  planItemId: z.string().nullable(),
  label: z.string(),
  mode: TimerModeSchema,
  status: TimerStatusSchema,
  plannedDurationSec: z.number().int(),
  accumulatedActiveSec: z.number().int(),
  remainingSeconds: z.number(),
  startedAt: z.string(),
  lastResumedAt: z.string().nullable(),
  expectedEndAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  localDate: z.string(),
  serverNow: z.string(),
});
export type FocusSession = z.infer<typeof FocusSessionSchema>;

export const ActiveTimerEnvelopeSchema = z.object({
  session: FocusSessionSchema.nullable(),
  serverNow: z.string(),
});
export type ActiveTimerEnvelope = z.infer<typeof ActiveTimerEnvelopeSchema>;

export const PlanItemSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1, 'Task title required').max(200),
  estimatedPomodoros: z.number().int().min(0).max(20),
  completed: z.boolean(),
});
export type PlanItem = z.infer<typeof PlanItemSchema>;

export const BlockerSeveritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export type BlockerSeverity = z.infer<typeof BlockerSeveritySchema>;

export const BlockerStatusSchema = z.enum(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']);
export type BlockerStatus = z.infer<typeof BlockerStatusSchema>;

export const BlockerSchema = z.object({
  id: z.string().uuid(),
  standupId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  authorId: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  severity: BlockerSeveritySchema,
  status: BlockerStatusSchema,
  assignedTo: z.string().uuid().nullable(),
  resolvedBy: z.string().uuid().nullable(),
  resolutionNote: z.string().nullable(),
  resolvedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Blocker = z.infer<typeof BlockerSchema>;

export const StandupStatusSchema = z.enum(['DRAFT', 'SUBMITTED']);
export type StandupStatus = z.infer<typeof StandupStatusSchema>;

export const StandupSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  userId: z.string().uuid(),
  standupDate: z.string(),
  status: StandupStatusSchema,
  yesterdaySummary: z.string(),
  todayPlan: z.array(PlanItemSchema),
  moodScore: z.number().int().min(1).max(5).nullable(),
  blockers: z.array(BlockerSchema),
  submittedAt: z.string().nullable(),
  editedAt: z.string().nullable(),
  updatedAt: z.string(),
});
export type Standup = z.infer<typeof StandupSchema>;

export const TodayStandupSchema = z.object({
  localDate: z.string(),
  graceWindowActive: z.boolean(),
  standup: StandupSchema.nullable(),
  carryoverTasks: z.array(PlanItemSchema),
  unresolvedBlockers: z.array(BlockerSchema),
});
export type TodayStandup = z.infer<typeof TodayStandupSchema>;

export const AutoFillSchema = z.object({
  standupDate: z.string(),
  suggestedYesterdaySummary: z.string(),
  completedFocusSessionsCount: z.number().int(),
  totalFocusMinutes: z.number().int(),
  sessionHighlights: z.array(z.string()),
  completedPlanItems: z.array(PlanItemSchema),
});
export type AutoFill = z.infer<typeof AutoFillSchema>;

export const StandupFeedSchema = z.object({
  date: z.string(),
  entries: z.array(
    z.object({
      standup: StandupSchema,
      authorDisplayName: z.string(),
      authorEmail: z.string(),
      hasOpenBlockers: z.boolean(),
    }),
  ),
  pendingMembers: z.array(
    z.object({
      userId: z.string().uuid(),
      displayName: z.string(),
      email: z.string(),
    }),
  ),
});
export type StandupFeed = z.infer<typeof StandupFeedSchema>;

export const HeatmapResponseSchema = z.object({
  from: z.string(),
  to: z.string(),
  weeks: z.number(),
  days: z.array(
    z.object({
      date: z.string(),
      focusMinutes: z.number(),
      completedSessions: z.number(),
      standupSubmitted: z.boolean(),
    }),
  ),
});
export type HeatmapResponse = z.infer<typeof HeatmapResponseSchema>;

export const WeeklyRecapSchema = z.object({
  weekStart: z.string(),
  weekEnd: z.string(),
  totalFocusHours: z.number(),
  totalCompletedSessions: z.number(),
  standupsSubmitted: z.number(),
  scheduledWorkDays: z.number(),
  standupConsistencyPct: z.number(),
  bestFocusHour: z.number().nullable(),
  blockersResolved: z.number(),
  currentStreak: z.number(),
  longestStreak: z.number(),
  streakFreezes: z.number(),
  daily: z.array(
    z.object({
      date: z.string(),
      focusMinutes: z.number(),
      completedSessions: z.number(),
      standupSubmitted: z.boolean(),
    }),
  ),
});
export type WeeklyRecap = z.infer<typeof WeeklyRecapSchema>;

export const SseTicketSchema = z.object({
  ticket: z.string(),
  expiresInSeconds: z.number(),
  serverNow: z.string(),
});
export type SseTicket = z.infer<typeof SseTicketSchema>;

export const TimerHistoryPageSchema = z.object({
  content: z.array(FocusSessionSchema),
  totalElements: z.number(),
  totalPages: z.number(),
  number: z.number(),
  size: z.number(),
});
export type TimerHistoryPage = z.infer<typeof TimerHistoryPageSchema>;
