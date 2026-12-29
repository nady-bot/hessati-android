import {DAY_BY_JS_INDEX, GRADE_MAP} from '../data/constants';
import {LessonGroup, ResolvedOccurrence, ScheduleSlot, SessionLog} from '../types';
import {resolveSlotStartTime} from './prayerTimes';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function formatMonthArabic(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('ar-EG', {month: 'long', year: 'numeric'});
}

export function formatDateArabicLong(date: Date): string {
  return date.toLocaleDateString('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function getSessionKey(groupId: string, slotId: string, dateKey: string): string {
  return `${groupId}__${slotId}__${dateKey}`;
}

export function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatTimeArabic(timeStr: string): string {
  const [rawH, rawM] = timeStr.split(':').map(Number);
  const h = rawH || 0;
  const m = rawM || 0;
  const period = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${pad2(h12)}:${pad2(m)} ${period}`;
}

export function formatEndTimeArabic(startTime: string, durationMinutes: number): string {
  const total = (parseTimeToMinutes(startTime) + durationMinutes) % (24 * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return formatTimeArabic(`${pad2(h)}:${pad2(m)}`);
}

export function formatDurationArabic(minutes: number): string {
  if (minutes < 60) return `${minutes} د`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return h === 1 ? 'ساعة' : h === 2 ? 'ساعتان' : `${h} ساعات`;
  return `${h === 1 ? 'ساعة' : `${h} س`} و${m} د`;
}

export function formatCountdownArabic(minutesRemaining: number): string {
  if (minutesRemaining <= 0) return 'يبدأ الآن';
  if (minutesRemaining === 1) return 'بعد دقيقة واحدة';
  if (minutesRemaining === 2) return 'بعد دقيقتين';
  if (minutesRemaining < 11) return `بعد ${minutesRemaining} دقائق`;
  if (minutesRemaining < 60) return `بعد ${minutesRemaining} دقيقة`;
  const h = Math.floor(minutesRemaining / 60);
  const m = minutesRemaining % 60;
  const hText = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${h} ساعات`;
  if (m === 0) return `بعد ${hText}`;
  return `بعد ${hText} و${m} دقيقة`;
}

export function slotsOverlap(a: ScheduleSlot, b: ScheduleSlot, referenceDate?: Date): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  const dateForDay = referenceDate ?? getDateForDayInCurrentWeek(a.dayOfWeek);
  const aStart = parseTimeToMinutes(resolveSlotStartTime(a, dateForDay));
  const aEnd = aStart + a.durationMinutes;
  const bStart = parseTimeToMinutes(resolveSlotStartTime(b, dateForDay));
  const bEnd = bStart + b.durationMinutes;
  return aStart < bEnd && bStart < aEnd;
}

export function getDateForDayInCurrentWeek(targetDayOfWeek: number, reference = new Date()): Date {
  // Week starts on Saturday (6)
  const ref = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const refOrder = (ref.getDay() + 1) % 7; // Sat=0, Sun=1, ..., Fri=6
  const targetOrder = (targetDayOfWeek + 1) % 7;
  const diff = targetOrder - refOrder;
  ref.setDate(ref.getDate() + diff);
  return ref;
}

export function buildOccurrencesForDate(
  groups: LessonGroup[],
  logs: Record<string, SessionLog>,
  date: Date
): ResolvedOccurrence[] {
  const dow = date.getDay();
  const dateKey = formatDateKey(date);
  const items: ResolvedOccurrence[] = [];

  for (const group of groups) {
    if (!group.active) continue;
    const grade = GRADE_MAP[group.gradeId];
    if (!grade) continue;

    for (const slot of group.scheduleSlots) {
      if (slot.dayOfWeek !== dow) continue;
      const effectiveStartTime = resolveSlotStartTime(slot, date);
      const [h, m] = effectiveStartTime.split(':').map(Number);
      const startDateTime = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h || 0, m || 0, 0, 0);
      const endDateTime = new Date(startDateTime.getTime() + slot.durationMinutes * 60_000);
      const sessionKey = getSessionKey(group.id, slot.id, dateKey);
      const log = logs[sessionKey];

      items.push({
        sessionKey,
        date: dateKey,
        group,
        slot,
        grade,
        effectiveStartTime,
        startDateTime,
        endDateTime,
        log,
        status: log?.status ?? 'scheduled',
        hasConflict: false,
        conflictWithLabels: [],
      });
    }
  }

  // Sort chronologically
  items.sort((a, b) => a.startDateTime.getTime() - b.startDateTime.getTime());

  // Mark time overlaps (ignore cancelled/postponed lessons)
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      if (a.status === 'cancelled' || b.status === 'cancelled') continue;
      if (a.startDateTime < b.endDateTime && b.startDateTime < a.endDateTime) {
        a.hasConflict = true;
        b.hasConflict = true;
        a.conflictWithLabels.push(`${b.grade.shortName} · ${b.group.subject}`);
        b.conflictWithLabels.push(`${a.grade.shortName} · ${a.group.subject}`);
      }
    }
  }

  return items;
}

export function findConflictsForDraftSlot(
  groups: LessonGroup[],
  draftSlot: ScheduleSlot,
  excludeGroupId?: string
): {group: LessonGroup; slot: ScheduleSlot; gradeName: string}[] {
  const conflicts: {group: LessonGroup; slot: ScheduleSlot; gradeName: string}[] = [];
  for (const group of groups) {
    if (!group.active || group.id === excludeGroupId) continue;
    for (const slot of group.scheduleSlots) {
      if (slot.id === draftSlot.id) continue;
      if (slotsOverlap(slot, draftSlot)) {
        conflicts.push({
          group,
          slot,
          gradeName: GRADE_MAP[group.gradeId]?.shortName ?? group.gradeId,
        });
      }
    }
  }
  return conflicts;
}

export function getDayNameArabic(dayOfWeek: number): string {
  return DAY_BY_JS_INDEX[dayOfWeek]?.name ?? '';
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
