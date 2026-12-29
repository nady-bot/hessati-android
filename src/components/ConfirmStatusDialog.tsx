import {CheckCircle2, RotateCcw, X, XCircle} from 'lucide-react';
import {useEffect} from 'react';
import {ResolvedOccurrence, SessionStatus} from '../types';
import {formatDateArabicLong, formatTimeArabic} from '../utils/dateUtils';
import {getSlotAnchorShortLabel} from '../utils/prayerTimes';

interface ConfirmStatusDialogProps {
  occurrence: ResolvedOccurrence;
  targetStatus: SessionStatus;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmStatusDialog({
  occurrence,
  targetStatus,
  onConfirm,
  onCancel,
}: ConfirmStatusDialogProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const {group, grade, slot, startDateTime} = occurrence;

  const config =
    targetStatus === 'completed'
      ? {
          title: 'تأكيد إتمام الحصة',
          message: 'سيتم تسجيل هذه الحصة كمكتملة وإضافتها إلى إحصائيات الشهر.',
          confirmLabel: 'نعم، تأكيد «تمت»',
          iconWrap: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
          confirmBtn: 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950',
          Icon: CheckCircle2,
        }
      : targetStatus === 'cancelled'
      ? {
          title: 'تأكيد إلغاء الحصة',
          message: 'سيتم تسجيل الحصة كملغاة وإيقاف تنبيهها قبل الموعد لهذا اليوم.',
          confirmLabel: 'نعم، تأكيد الإلغاء',
          iconWrap: 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300',
          confirmBtn: 'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500 dark:text-white',
          Icon: XCircle,
        }
      : {
          title: 'إعادة الحصة إلى مجدولة',
          message: 'ستعود الحصة إلى وضع الانتظار وسيعمل تنبيهها المعتاد قبل الموعد.',
          confirmLabel: 'نعم، إعادة الجدولة',
          iconWrap: 'bg-teal-100 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300',
          confirmBtn: 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950',
          Icon: RotateCcw,
        };

  const {Icon} = config;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-status-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 p-4 backdrop-blur-sm sm:items-center"
      onClick={(e) => {
        e.stopPropagation();
        onCancel();
      }}
    >
      <div
        className="animate-modal-rise w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${config.iconWrap}`}>
            <Icon className="h-6 w-6" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h3 id="confirm-status-title" className="font-display mt-4 text-lg font-bold text-slate-900 dark:text-white">
          {config.title}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {config.message}
        </p>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200">
          <p className="font-bold text-slate-900 dark:text-white">
            حصة {group.subject} · {grade.shortName}
            {group.groupName ? ` (${group.groupName})` : ''}
          </p>
          <p className="tabular-nums mt-1 text-slate-500 dark:text-slate-400">
            {formatDateArabicLong(startDateTime)} · {formatTimeArabic(occurrence.effectiveStartTime)}
            {getSlotAnchorShortLabel(slot) ? ` (${getSlotAnchorShortLabel(slot)})` : ''} ·{' '}
            {group.students.length} طلاب
          </p>
        </div>

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            تراجع
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[46px] flex-[1.4] rounded-xl px-4 text-sm font-bold transition active:scale-[0.99] ${config.confirmBtn}`}
          >
            {config.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
