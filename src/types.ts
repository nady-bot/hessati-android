export type StageId = 'primary' | 'prep' | 'secondary';

export interface GradeInfo {
  id: string;
  stage: StageId;
  name: string;
  shortName: string;
  order: number;
}

export type PrayerSlotAnchor = 'after_dhuhr' | 'after_asr' | 'after_maghrib' | 'after_isha';

export interface ScheduleSlot {
  id: string;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday (JS Date.getDay convention)
  startTime: string; // "HH:mm" 24-hour format (fallback / fixed time)
  timeMode?: 'fixed' | PrayerSlotAnchor;
  durationMinutes: number;
}

export interface GroupStudent {
  id: string;
  name: string;
  parentPhone?: string;
  notes?: string;
  paidMonths: Record<string, boolean>; // key: "YYYY-MM"
}

export interface LessonGroup {
  id: string;
  gradeId: string;
  subject: string;
  groupName: string;
  location: string;
  feePerStudent: number;
  alertMinutesBefore: number;
  scheduleSlots: ScheduleSlot[];
  students: GroupStudent[];
  notes: string;
  active: boolean;
  createdAt: string;
}

export type SessionStatus = 'scheduled' | 'completed' | 'postponed' | 'cancelled';
export type AttendanceState = 'present' | 'absent' | 'excused';

export interface SessionLog {
  key: string; // `${groupId}__${slotId}__${YYYY-MM-DD}`
  groupId: string;
  slotId: string;
  date: string; // "YYYY-MM-DD"
  status: SessionStatus;
  attendance: Record<string, AttendanceState>;
  postponedTo?: string;
  lessonNotes?: string;
  updatedAt: string;
}

export type SoundType = 'chime' | 'bell' | 'gentle' | 'alarm';

export interface AppSettings {
  defaultAlertMinutes: number;
  soundEnabled: boolean;
  soundType: SoundType;
  repeatAlert: boolean;
  vibrationEnabled: boolean;
  browserNotificationsEnabled: boolean;
  theme: 'light' | 'dark';
  currency: string;
  isDemoData: boolean;
  lastBackupAt?: string;
  lastScheduleUpdatedAt?: string;
}

export interface ResolvedOccurrence {
  sessionKey: string;
  date: string; // "YYYY-MM-DD"
  group: LessonGroup;
  slot: ScheduleSlot;
  grade: GradeInfo;
  effectiveStartTime: string; // resolved "HH:mm" for this specific date (Cairo prayer + 10m if anchored)
  startDateTime: Date;
  endDateTime: Date;
  log?: SessionLog;
  status: SessionStatus;
  hasConflict: boolean;
  conflictWithLabels: string[];
}

export interface ActiveAlert {
  occurrence: ResolvedOccurrence;
  minutesRemaining: number;
  isTest?: boolean;
}

export type TabId = 'today' | 'schedule' | 'grades' | 'settings';
