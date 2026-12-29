import {
  CheckCheck,
  Clock,
  Edit3,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {STATUS_META} from '../data/constants';
import {AttendanceState, ResolvedOccurrence, SessionLog, SessionStatus} from '../types';
import {
  formatDateArabicLong,
  formatDurationArabic,
  formatEndTimeArabic,
  formatMonthKey,
  formatTimeArabic,
} from '../utils/dateUtils';
import {getSlotAnchorShortLabel} from '../utils/prayerTimes';
import {ConfirmStatusDialog} from './ConfirmStatusDialog';

interface SessionDetailSheetProps {
  occurrence: ResolvedOccurrence;
  currency: string;
  onSaveLog: (log: SessionLog) => void;
  onToggleStudentPaid: (groupId: string, studentId: string, monthKey: string) => void;
  onEditGroup: () => void;
  onClose: () => void;
  onNotify: (message: string) => void;
}

const STATUS_BUTTONS: SessionStatus[] = ['scheduled', 'completed', 'postponed', 'cancelled'];

export function SessionDetailSheet({
  occurrence,
  currency,
  onSaveLog,
  onToggleStudentPaid,
  onEditGroup,
  onClose,
  onNotify,
}: SessionDetailSheetProps) {
  const {group, grade, slot, log, date, sessionKey} = occurrence;
  const [status, setStatus] = useState<SessionStatus>(log?.status ?? 'scheduled');
  const [attendance, setAttendance] = useState<Record<string, AttendanceState>>(
    () => ({...(log?.attendance ?? {})})
  );
  const [postponedTo, setPostponedTo] = useState(log?.postponedTo ?? '');
  const [lessonNotes, setLessonNotes] = useState(log?.lessonNotes ?? '');
  const [pendingStatus, setPendingStatus] = useState<SessionStatus | null>(null);

  useEffect(() => {
    setStatus(log?.status ?? 'scheduled');
    setAttendance({...(log?.attendance ?? {})});
    setPostponedTo(log?.postponedTo ?? '');
    setLessonNotes(log?.lessonNotes ?? '');
  }, [sessionKey, log]);

  const monthKey = formatMonthKey(occurrence.startDateTime);

  const handleMarkAllPresent = () => {
    const next: Record<string, AttendanceState> = {};
    for (const st of group.students) {
      next[st.id] = 'present';
    }
    setAttendance(next);
    if (status === 'scheduled') setStatus('completed');
  };

  const handleSetAttendance = (studentId: string, value: AttendanceState) => {
    setAttendance((prev) => ({...prev, [studentId]: value}));
  };

  const handleSave = () => {
    onSaveLog({
      key: sessionKey,
      groupId: group.id,
      slotId: slot.id,
      date,
      status,
      attendance,
      postponedTo: status === 'postponed' ? postponedTo.trim() : undefined,
      lessonNotes: lessonNotes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    onNotify('تم حفظ حالة الحصة والحضور');
    onClose();
  };

  const presentCount = Object.values(attendance).filter((v) => v === 'present').length;
  const absentCount = Object.values(attendance).filter((v) => v === 'absent').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-rise flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-slate-100 px-5 pb-3 pt-2 sm:py-4 dark:border-slate-800">
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
                {grade.name}
                {group.groupName ? ` · ${group.groupName}` : ''}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                حصة {group.subject}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  <span className="tabular-nums">
                    {formatDateArabicLong(occurrence.startDateTime)} ·{' '}
                    {formatTimeArabic(occurrence.effectiveStartTime)} —{' '}
                    {formatEndTimeArabic(occurrence.effectiveStartTime, slot.durationMinutes)} (
                    {formatDurationArabic(slot.durationMinutes)})
                    {getSlotAnchorShortLabel(slot) ? ` · ${getSlotAnchorShortLabel(slot)}` : ''}
                  </span>
                </span>
                {group.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{group.location}</span>
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Status selector */}
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              حالة الحصة
            </label>
            <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {STATUS_BUTTONS.map((st) => {
                const info = STATUS_META[st];
                const active = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      if (st === status) return;
                      if (st === 'completed' || st === 'cancelled') {
                        setPendingStatus(st);
                      } else {
                        setStatus(st);
                      }
                    }}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-bold transition ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {info.label}
                  </button>
                );
              })}
            </div>

            {status === 'postponed' && (
              <input
                type="text"
                value={postponedTo}
                onChange={(e) => setPostponedTo(e.target.value)}
                placeholder="إلى متى تأجلت؟ مثال: الخميس الساعة 6 م"
                className="mt-2.5 min-h-[42px] w-full rounded-xl border border-amber-300 bg-amber-50/50 px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none dark:border-amber-700 dark:bg-amber-950/30 dark:text-white"
              />
            )}
          </div>

          {/* Multi-student Attendance + Monthly Fee Status */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Users className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                <span>
                  كشف حضور الطلاب ({group.students.length})
                  {presentCount > 0 || absentCount > 0
                    ? ` · حاضر ${presentCount} / غائب ${absentCount}`
                    : ''}
                </span>
              </div>
              {group.students.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>تحديد الكل حاضر</span>
                </button>
              )}
            </div>

            {group.students.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                لا يوجد طلاب مضافون لهذه المجموعة بعد. اضغط «تعديل المجموعة» لإضافة الأسماء.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {group.students.map((student, idx) => {
                  const state = attendance[student.id];
                  const isPaid = Boolean(student.paidMonths?.[monthKey]);

                  return (
                    <div key={student.id} className="space-y-2 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {idx + 1}. {student.name}
                          </p>
                          {student.parentPhone && (
                            <a
                              href={`tel:${student.parentPhone}`}
                              className="tabular-nums text-[11px] text-slate-500 hover:text-teal-700 dark:text-slate-400"
                              dir="ltr"
                            >
                              ولي الأمر: {student.parentPhone}
                            </a>
                          )}
                        </div>
                        {group.feePerStudent > 0 && (
                          <button
                            type="button"
                            onClick={() => onToggleStudentPaid(group.id, student.id, monthKey)}
                            className={`min-h-[30px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                              isPaid
                                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {isPaid ? `دفع (${group.feePerStudent} ${currency})` : 'لم يدفع'}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            {id: 'present', label: 'حاضر', active: 'bg-emerald-600 text-white'},
                            {id: 'absent', label: 'غائب', active: 'bg-rose-600 text-white'},
                            {id: 'excused', label: 'بعذر', active: 'bg-amber-500 text-slate-950'},
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSetAttendance(student.id, opt.id)}
                            className={`min-h-[36px] rounded-xl text-xs font-semibold transition ${
                              state === opt.id
                                ? opt.active
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Lesson notes */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              ملاحظات الحصة أو الواجب (اختياري)
            </label>
            <textarea
              rows={2}
              value={lessonNotes}
              onChange={(e) => setLessonNotes(e.target.value)}
              placeholder="مثال: شرح الفصل الثالث + واجب ص 45"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {/* Quick secondary utility */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onEditGroup}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>تعديل المجموعة والطلاب</span>
            </button>
          </div>
        </div>

        {/* Sticky Save Footer */}
        <div className="flex shrink-0 items-center gap-2.5 border-t border-slate-100 bg-white px-5 py-3.5 pb-safe dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[46px] flex-[2] rounded-xl bg-teal-700 text-sm font-bold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
          >
            حفظ الحصة والحضور
          </button>
        </div>
      </div>

      {pendingStatus && (
        <ConfirmStatusDialog
          occurrence={occurrence}
          targetStatus={pendingStatus}
          onConfirm={() => {
            setStatus(pendingStatus);
            setPendingStatus(null);
          }}
          onCancel={() => setPendingStatus(null)}
        />
      )}
    </div>
  );
}
