import {
  Bell,
  Download,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {useMemo, useRef, useState} from 'react';
import {
  ALERT_MINUTE_OPTIONS,
  SOUND_OPTIONS,
} from '../data/constants';
import {AppSettings, LessonGroup, SessionLog, SoundType} from '../types';
import {playAlertSound, unlockAudio} from '../utils/audio';
import {clearCustomTone, getCustomToneName, isNative, saveCustomTone} from '../utils/nativeAlerts';
import {formatMonthArabic, formatMonthKey} from '../utils/dateUtils';

interface SettingsViewProps {
  settings: AppSettings;
  groups: LessonGroup[];
  logs: Record<string, SessionLog>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onClearAllData: () => void;
  onRestoreDemoData: () => void;
  onTestFullAlert: () => void;
  onNotify: (message: string) => void;
}

export function SettingsView({
  settings,
  groups,
  logs,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onClearAllData,
  onRestoreDemoData,
  onTestFullAlert,
  onNotify,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const monthKey = formatMonthKey(new Date());
  const monthStats = useMemo(() => {
    let completed = 0;
    let postponed = 0;
    let cancelled = 0;
    let totalMarks = 0;
    let presentMarks = 0;
    for (const log of Object.values(logs)) {
      if (!log.date.startsWith(monthKey)) continue;
      if (log.status === 'completed') completed++;
      if (log.status === 'postponed') postponed++;
      if (log.status === 'cancelled') cancelled++;
      for (const state of Object.values(log.attendance || {})) {
        totalMarks++;
        if (state === 'present') presentMarks++;
      }
    }
    const attendanceRate = totalMarks > 0 ? Math.round((presentMarks / totalMarks) * 100) : null;
    return {completed, postponed, cancelled, attendanceRate};
  }, [logs, monthKey]);

  const handleEnableBrowserNotifications = async () => {
    unlockAudio();
    if (typeof window === 'undefined' || !('Notification' in window)) {
      onNotify('المتصفح الحالي لا يدعم إشعارات النظام');
      return;
    }
    if (settings.browserNotificationsEnabled) {
      onUpdateSettings({browserNotificationsEnabled: false});
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      onUpdateSettings({browserNotificationsEnabled: true});
      onNotify('تم تفعيل إشعارات الهاتف بنجاح');
    } else {
      onNotify('لم يتم منح إذن الإشعارات — يمكنك تفعيله من إعدادات المتصفح');
    }
  };

  const customTone = getCustomToneName();
  const [toneError, setToneError] = useState('');

  const handleCustomTone = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setToneError('الملف أكبر من 10 ميجا');
    try {
      await saveCustomTone(file);
      setToneError('');
      onUpdateSettings({}); // re-registers the alarms with the new tone
    } catch {
      setToneError('تعذّر حفظ الملف، جرّب ملفاً آخر');
    }
  };

  const handleSoundSelect = (soundType: SoundType) => {
    unlockAudio();
    clearCustomTone();
    onUpdateSettings({soundType});
    playAlertSound(soundType);
  };

  const lastBackupLabel = settings.lastBackupAt
    ? new Date(settings.lastBackupAt).toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          التنبيهات والإعدادات والنسخ الاحتياطي
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          كل البيانات محفوظة أوف لاين على هاتفك فقط بدون أي حساب أو إنترنت
        </p>
      </div>

      {/* Alert Settings */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              إعدادات التنبيه الصوتي والبصري
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              unlockAudio();
              onTestFullAlert();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>تجربة التنبيه الآن</span>
          </button>
        </div>

        {/* Default pre-alert time */}
        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            وقت التنبيه الافتراضي قبل بداية كل حصة
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ALERT_MINUTE_OPTIONS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onUpdateSettings({defaultAlertMinutes: mins})}
                className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  settings.defaultAlertMinutes === mins
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {mins === 15 ? '15 د (ربع ساعة)' : `${mins} دقيقة`}
              </button>
            ))}
          </div>
        </div>

        {/* Sound picker */}
        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            نغمة التنبيه (تعمل أوف لاين بدون تحميل ملفات)
          </label>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {SOUND_OPTIONS.map((sound) => {
              const active = !customTone && settings.soundType === sound.id;
              return (
                <button
                  key={sound.id}
                  type="button"
                  onClick={() => handleSoundSelect(sound.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-right transition ${
                    active
                      ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-200'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">{sound.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {sound.description}
                    </p>
                  </div>
                  <Volume2 className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                </button>
              );
            })}
          </div>
          {isNative && (
            <label
              className={`mt-2 block cursor-pointer rounded-xl border px-3.5 py-3 text-sm font-bold ${
                customTone
                  ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                  : 'border-slate-200 text-slate-700 dark:border-slate-800 dark:text-slate-200'
              }`}
            >
              {customTone ? `نغمتك: ${customTone} (اضغط للتغيير)` : 'اختيار نغمة من ملفات الهاتف'}
              <input type="file" accept="audio/*" className="hidden" onChange={(e) => void handleCustomTone(e.target)} />
            </label>
          )}
          {toneError && <p className="mt-1 text-xs text-rose-600">{toneError}</p>}
        </div>

        {/* Toggles */}
        <div className="divide-y divide-slate-100 pt-1 dark:divide-slate-800">
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">تشغيل الصوت</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">إصدار نغمة صوتية واضحة عند حلول وقت التنبيه</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              onClick={() => {
                unlockAudio();
                onUpdateSettings({soundEnabled: !settings.soundEnabled});
              }}
              className={`min-h-[36px] min-w-[68px] rounded-xl px-3 text-xs font-bold transition ${
                settings.soundEnabled
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {settings.soundEnabled ? 'مفعّل' : 'مغلق'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">رنين مستمر 30 ثانية وتكرار كل 5 دقائق</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">إذا لم تضغط «تم الفهم» يتكرر الرنين كل 5 دقائق حتى الإيقاف</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.repeatAlert}
              onClick={() => onUpdateSettings({repeatAlert: !settings.repeatAlert})}
              className={`min-h-[36px] min-w-[68px] rounded-xl px-3 text-xs font-bold transition ${
                settings.repeatAlert
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {settings.repeatAlert ? 'مفعّل' : 'مغلق'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">اهتزاز الهاتف</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">متاح على معظم هواتف أندرويد</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.vibrationEnabled}
              onClick={() => onUpdateSettings({vibrationEnabled: !settings.vibrationEnabled})}
              className={`min-h-[36px] min-w-[68px] rounded-xl px-3 text-xs font-bold transition ${
                settings.vibrationEnabled
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {settings.vibrationEnabled ? 'مفعّل' : 'مغلق'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">إشعارات المتصفح والنظام</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">يظهر إشعار أعلى شاشة الهاتف أثناء عمل التطبيق بالخلفية</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.browserNotificationsEnabled}
              onClick={() => void handleEnableBrowserNotifications()}
              className={`min-h-[36px] min-w-[68px] rounded-xl px-3 text-xs font-bold transition ${
                settings.browserNotificationsEnabled
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {settings.browserNotificationsEnabled ? 'مفعّل' : 'تفعيل'}
            </button>
          </div>
        </div>

      </section>

      {/* Theme */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          المظهر
        </h3>

        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">مظهر التطبيق</span>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => onUpdateSettings({theme: 'light'})}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                settings.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>فاتح</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({theme: 'dark'})}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                settings.theme === 'dark'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>داكن</span>
            </button>
          </div>
        </div>
      </section>

      {/* Monthly Report Snapshot */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          ملخص {formatMonthArabic(monthKey)}
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">حصص مكتملة</span>
            <p className="tabular-nums font-display mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-300">
              {monthStats.completed}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">مؤجلة</span>
            <p className="tabular-nums font-display mt-1 text-xl font-bold text-amber-700 dark:text-amber-300">
              {monthStats.postponed}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">ملغاة</span>
            <p className="tabular-nums font-display mt-1 text-xl font-bold text-rose-700 dark:text-rose-300">
              {monthStats.cancelled}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">نسبة الحضور</span>
            <p className="tabular-nums font-display mt-1 text-xl font-bold text-teal-700 dark:text-teal-300">
              {monthStats.attendanceRate !== null ? `${monthStats.attendanceRate}%` : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* Local Backup & Reset */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          النسخ الاحتياطي وإدارة البيانات
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          احتفظ بنسخة احتياطية على هاتفك لنقل جدولك أو استرجاعه في أي وقت بدون إنترنت.
          {lastBackupLabel ? ` · آخر حفظ: ${lastBackupLabel}` : ''}
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Download className="h-4 w-4" />
            <span>حفظ نسخة احتياطية (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Upload className="h-4 w-4" />
            <span>استرجاع نسخة احتياطية</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportBackup(file);
                e.target.value = '';
              }
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onRestoreDemoData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>تحميل بيانات تجريبية</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>مسح جميع البيانات</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[38px] rounded-lg px-3 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmReset(false);
                }}
                className="min-h-[38px] rounded-lg bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700"
              >
                تأكيد المسح النهائي
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
