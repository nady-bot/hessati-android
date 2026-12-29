import {BellRing, Clock, MapPin, Users, Volume2, X} from 'lucide-react';
import {AlertRingState} from '../hooks/useLessonAlerts';
import {ActiveAlert} from '../types';
import {formatDurationArabic, formatTimeArabic} from '../utils/dateUtils';
import {getSlotAnchorShortLabel} from '../utils/prayerTimes';

interface AlertOverlayModalProps {
  alert: ActiveAlert;
  ringState?: AlertRingState;
  onDismiss: () => void;
  onSnooze: () => void;
  onOpenSession: () => void;
  onReplaySound: () => void;
}

function formatMmSs(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AlertOverlayModal({
  alert,
  ringState,
  onDismiss,
  onSnooze,
  onOpenSession,
  onReplaySound,
}: AlertOverlayModalProps) {
  const {occurrence, minutesRemaining, isTest} = alert;
  const {group, grade, slot} = occurrence;

  const countdownLabel =
    minutesRemaining <= 0
      ? 'موعد بداية الحصة الآن'
      : minutesRemaining === 1
      ? 'متبقي دقيقة واحدة على الحصة'
      : minutesRemaining === 2
      ? 'متبقي دقيقتان على الحصة'
      : `متبقي ${minutesRemaining} دقيقة على الحصة`;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="lesson-alert-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
    >
      <div className="animate-modal-rise w-full max-w-md overflow-hidden rounded-3xl border border-amber-300/60 bg-white shadow-2xl dark:border-amber-600/50 dark:bg-slate-900">
        {/* High-contrast Alert Header */}
        <div className="bg-amber-500 px-6 pb-5 pt-5 text-slate-950">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950/15">
                <BellRing className={`h-6 w-6 ${ringState?.isRinging ? 'animate-bell-ring' : ''}`} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-950/80">
                  {isTest ? 'تجربة التنبيه الصوتي والبصري' : 'تنبيه موعد حصة'}
                </p>
                <h2 id="lesson-alert-title" className="font-display text-xl font-bold leading-snug">
                  {countdownLabel}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="إغلاق التنبيه"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-950/80 transition hover:bg-slate-950/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {ringState?.isRinging && (
            <p className="tabular-nums mt-3 rounded-xl bg-slate-950/12 px-3 py-1.5 text-center text-xs font-bold text-slate-950">
              جاري الرنين المستمر… باقي {ringState.ringSecondsLeft} ثانية
            </p>
          )}
          {!ringState?.isRinging && ringState?.nextRepeatSecondsLeft != null && (
            <p className="tabular-nums mt-3 rounded-xl bg-slate-950/12 px-3 py-1.5 text-center text-xs font-bold text-slate-950">
              سيتكرر الرنين تلقائياً خلال {formatMmSs(ringState.nextRepeatSecondsLeft)} حتى تضغط «تم الفهم»
            </p>
          )}
        </div>

        {/* Lesson & Multi-student Details */}
        <div className="space-y-4 p-6">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
              {grade.name}
              {group.groupName ? ` · ${group.groupName}` : ''}
            </p>
            <h3 className="font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              حصة {group.subject}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Clock className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">وقت البداية</p>
                <p className="tabular-nums font-semibold">
                  {formatTimeArabic(occurrence.effectiveStartTime)} · {formatDurationArabic(slot.durationMinutes)}
                </p>
                {getSlotAnchorShortLabel(slot) && (
                  <p className="text-[11px] font-medium text-teal-700 dark:text-teal-300">
                    {getSlotAnchorShortLabel(slot)} (+10 د)
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <MapPin className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">المكان</p>
                <p className="truncate font-semibold">{group.location || 'غير محدد'}</p>
              </div>
            </div>
          </div>

          {/* Multi-student roster */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Users className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                <span>الطلاب المشاركون في الحصة ({group.students.length})</span>
              </div>
              <button
                type="button"
                onClick={onReplaySound}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-teal-700 transition hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/60"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>إعادة الصوت</span>
              </button>
            </div>
            {group.students.length > 0 ? (
              <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
                {group.students.map((st, idx) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100"
                  >
                    <span className="font-medium">
                      {idx + 1}. {st.name}
                    </span>
                    {st.parentPhone && (
                      <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400" dir="ltr">
                        {st.parentPhone}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-slate-200 p-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                لم يتم إضافة أسماء الطلاب لهذه المجموعة بعد.
              </p>
            )}
          </div>

          {/* Primary Actions */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-teal-800 active:scale-[0.99] dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              تم الفهم وإيقاف التنبيه
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onSnooze}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                غفوة 5 دقائق
              </button>
              <button
                type="button"
                onClick={onOpenSession}
                className="min-h-[44px] rounded-xl border border-teal-200 bg-teal-50 px-3 py-2.5 text-sm font-semibold text-teal-800 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200 dark:hover:bg-teal-900/60"
              >
                فتح كشف الحضور
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
