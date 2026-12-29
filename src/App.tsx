import {CalendarDays, GraduationCap, Home, Plus, Settings} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {AlertOverlayModal} from './components/AlertOverlayModal';
import {ConfirmStatusDialog} from './components/ConfirmStatusDialog';
import {GradesView} from './components/GradesView';
import {GroupFormModal} from './components/GroupFormModal';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {ScheduleView} from './components/ScheduleView';
import {SessionDetailSheet} from './components/SessionDetailSheet';
import {SettingsView} from './components/SettingsView';
import {TodayView} from './components/TodayView';
import {DEFAULT_SETTINGS, createSeedData} from './data/seedData';
import {useLessonAlerts} from './hooks/useLessonAlerts';
import {
  AppSettings,
  LessonGroup,
  ResolvedOccurrence,
  SessionLog,
  SessionStatus,
  TabId,
} from './types';
import {unlockAudio} from './utils/audio';
import {buildOccurrencesForDate, formatDateKey, getSessionKey} from './utils/dateUtils';
import {resolveSlotStartTime} from './utils/prayerTimes';
import {
  exportBackupJSON,
  loadAppData,
  parseBackupJSON,
  saveGroups,
  saveLogs,
  saveSettings,
} from './utils/storage';
import {isNative, syncNativeAlerts, testAlarm} from './utils/nativeAlerts';

const NAV_ITEMS: {id: TabId; label: string; icon: typeof Home}[] = [
  {id: 'today', label: 'اليوم', icon: Home},
  {id: 'schedule', label: 'الجدول', icon: CalendarDays},
  {id: 'grades', label: 'المراحل', icon: GraduationCap},
  {id: 'settings', label: 'التنبيهات', icon: Settings},
];

export default function App() {
  const [initial] = useState(() => loadAppData());
  const [groups, setGroups] = useState<LessonGroup[]>(initial.groups);
  const [logs, setLogs] = useState<Record<string, SessionLog>>(initial.logs);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);
  const [activeTab, setActiveTab] = useState<TabId>('today');

  // Modals state
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<LessonGroup | null>(null);
  const [prefillDay, setPrefillDay] = useState<number | undefined>(undefined);
  const [prefillGradeId, setPrefillGradeId] = useState<string | undefined>(undefined);
  const [selectedSession, setSelectedSession] = useState<ResolvedOccurrence | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    occurrence: ResolvedOccurrence;
    status: SessionStatus;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist to localStorage immediately on every mutation (100% offline)
  useEffect(() => {
    saveGroups(groups);
  }, [groups]);

  useEffect(() => {
    saveLogs(logs);
  }, [logs]);

  useEffect(() => {
    saveSettings(settings);
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', settings.theme === 'dark' ? '#0B1219' : '#0F766E');
    }
  }, [settings]);

  // Re-register system alarms on every change and whenever the app comes back
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') syncNativeAlerts(groups, logs, settings);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [groups, logs, settings]);

  // Ask browser/Android to keep offline storage persistent against eviction
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
      void navigator.storage.persist().catch(() => {});
    }
  }, []);

  // Unlock Web Audio cleanly on first interaction so scheduled offline alerts can chime
  useEffect(() => {
    const onFirstTap = () => {
      unlockAudio();
      window.removeEventListener('pointerdown', onFirstTap);
      window.removeEventListener('keydown', onFirstTap);
    };
    window.addEventListener('pointerdown', onFirstTap);
    window.addEventListener('keydown', onFirstTap);
    return () => {
      window.removeEventListener('pointerdown', onFirstTap);
      window.removeEventListener('keydown', onFirstTap);
    };
  }, []);

  const {activeAlert, ringState, nowTick, dismissAlert, snoozeAlert, triggerTestAlert, restartRing} =
    useLessonAlerts(
    groups,
    logs,
    // the native alarm does the ringing inside the Android app
    isNative ? {...settings, soundEnabled: false, vibrationEnabled: false} : settings
  );

  // Handlers
  const handleOpenAddGroup = (day?: number, gradeId?: string) => {
    setEditingGroup(null);
    setPrefillDay(day);
    setPrefillGradeId(gradeId);
    setGroupModalOpen(true);
  };

  const handleOpenEditGroup = (group: LessonGroup) => {
    setEditingGroup(group);
    setPrefillDay(undefined);
    setPrefillGradeId(undefined);
    setSelectedSession(null);
    setGroupModalOpen(true);
  };

  const handleSaveGroup = (group: LessonGroup) => {
    setGroups((prev) => {
      const exists = prev.some((g) => g.id === group.id);
      return exists ? prev.map((g) => (g.id === group.id ? group : g)) : [...prev, group];
    });
    setSettings((prev) => ({
      ...prev,
      isDemoData: false,
      lastScheduleUpdatedAt: new Date().toISOString(),
    }));
    setGroupModalOpen(false);
    setEditingGroup(null);
    notify('تم حفظ المجموعة والمواعيد بنجاح');
  };

  const handleDeleteGroup = (groupId: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setSettings((prev) => ({
      ...prev,
      isDemoData: false,
      lastScheduleUpdatedAt: new Date().toISOString(),
    }));
    notify('تم حذف المجموعة');
  };

  const handleSaveSessionLog = (log: SessionLog) => {
    setLogs((prev) => ({...prev, [log.key]: log}));
  };

  const applyQuickStatus = (occ: ResolvedOccurrence, status: SessionStatus) => {
    const existing = logs[occ.sessionKey];
    const nextLog: SessionLog = {
      key: occ.sessionKey,
      groupId: occ.group.id,
      slotId: occ.slot.id,
      date: occ.date,
      status,
      attendance: existing?.attendance ?? {},
      postponedTo: existing?.postponedTo,
      lessonNotes: existing?.lessonNotes,
      updatedAt: new Date().toISOString(),
    };
    setLogs((prev) => ({...prev, [occ.sessionKey]: nextLog}));
    notify(status === 'completed' ? 'تم تسجيل الحصة كمكتملة' : status === 'cancelled' ? 'تم إلغاء الحصة' : 'تمت إعادة جدولة الحصة');
  };

  const handleQuickStatus = (occ: ResolvedOccurrence, status: SessionStatus) => {
    setPendingStatusChange({occurrence: occ, status});
  };

  const handleToggleStudentPaid = (groupId: string, studentId: string, monthKey: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        return {
          ...g,
          students: g.students.map((st) => {
            if (st.id !== studentId) return st;
            const current = Boolean(st.paidMonths?.[monthKey]);
            return {
              ...st,
              paidMonths: {...st.paidMonths, [monthKey]: !current},
            };
          }),
        };
      })
    );
    // Keep open session sheet synced
    setSelectedSession((prev) => {
      if (!prev || prev.group.id !== groupId) return prev;
      return {
        ...prev,
        group: {
          ...prev.group,
          students: prev.group.students.map((st) => {
            if (st.id !== studentId) return st;
            const current = Boolean(st.paidMonths?.[monthKey]);
            return {...st, paidMonths: {...st.paidMonths, [monthKey]: !current}};
          }),
        },
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({...prev, ...patch}));
  };

  const handleExportBackup = () => {
    const nowIso = new Date().toISOString();
    const nextSettings = {...settings, lastBackupAt: nowIso};
    setSettings(nextSettings);
    exportBackupJSON({groups, logs, settings: nextSettings});
    notify('تم حفظ نسخة احتياطية في مجلد التنزيلات');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseBackupJSON(text);
      if (!parsed) {
        notify('الملف غير صالح — اختر نسخة احتياطية بصيغة JSON');
        return;
      }
      setGroups(parsed.groups);
      setLogs(parsed.logs);
      setSettings(parsed.settings);
      notify('تم استرجاع جميع البيانات بنجاح');
    } catch {
      notify('تعذر قراءة الملف');
    }
  };

  const handleClearAllData = () => {
    setGroups([]);
    setLogs({});
    setSettings((prev) => ({...prev, isDemoData: false}));
    notify('تم مسح البيانات — يمكنك الآن إضافة جدولك الخاص');
  };

  const handleRestoreDemoData = () => {
    const seed = createSeedData();
    setGroups(seed.groups);
    setLogs(seed.logs);
    setSettings((prev) => ({...DEFAULT_SETTINGS, theme: prev.theme, isDemoData: true}));
    notify('تم تحميل البيانات التجريبية');
  };

  const handleTestFullAlertFromSettings = () => {
    const now = new Date();
    const list = buildOccurrencesForDate(groups, logs, now);
    if (list.length > 0) {
      triggerTestAlert(list[0]);
      return;
    }
    // Check any group across the week
    for (const g of groups) {
      if (g.scheduleSlots.length === 0) continue;
      const slot = g.scheduleSlots[0];
      const dateKey = formatDateKey(now);
      const occ: ResolvedOccurrence = {
        sessionKey: getSessionKey(g.id, slot.id, dateKey),
        date: dateKey,
        group: g,
        slot,
        grade: {
          id: g.gradeId,
          stage: 'secondary',
          name: 'حصة تجريبية',
          shortName: 'تجربة',
          order: 1,
        },
        effectiveStartTime: resolveSlotStartTime(slot, now),
        startDateTime: new Date(Date.now() + settings.defaultAlertMinutes * 60_000),
        endDateTime: new Date(Date.now() + (settings.defaultAlertMinutes + slot.durationMinutes) * 60_000),
        status: 'scheduled',
        hasConflict: false,
        conflictWithLabels: [],
      };
      triggerTestAlert(occ);
      return;
    }
    notify('أضف حصة واحدة على الأقل لتجربة التنبيه ببيانات الطلاب');
  };

  return (
    <div className="min-h-screen bg-[#F7F9FA] text-[#0F172A] dark:bg-[#0B1219] dark:text-[#EEF3F7]">
      {/* Compact Sticky Header: 3-zone Top Bar Contract on Desktop, ultra-slim on mobile */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1219]/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="font-display text-xl font-extrabold tracking-tight text-teal-800 whitespace-nowrap shrink-0 dark:text-teal-300"
          >
            حصتي
          </button>

          {/* Zone 2: Desktop single-line nav links */}
          <nav className="hidden items-center gap-6 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-2 text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-teal-700 text-teal-800 dark:border-teal-400 dark:text-teal-300'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              {!isNative && <PWAInstallButton variant="compact" />}
            </div>
            <button
              type="button"
              onClick={() => handleOpenAddGroup()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة حصة</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 md:pb-12 md:pt-7">
        {activeTab === 'today' && (
          <TodayView
            groups={groups}
            logs={logs}
            nowTick={nowTick}
            defaultAlertMinutes={settings.defaultAlertMinutes}
            isDemoData={settings.isDemoData}
            onSelectSession={setSelectedSession}
            onQuickStatus={handleQuickStatus}
            onAddGroup={(day) => handleOpenAddGroup(day)}
            onClearDemoData={handleClearAllData}
            onTestAlert={triggerTestAlert}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView
            groups={groups}
            logs={logs}
            onSelectSession={setSelectedSession}
            onAddGroup={handleOpenAddGroup}
          />
        )}

        {activeTab === 'grades' && (
          <GradesView
            groups={groups}
            currency={settings.currency}
            onAddGroup={handleOpenAddGroup}
            onEditGroup={handleOpenEditGroup}
            onDeleteGroup={handleDeleteGroup}
            onToggleStudentPaid={handleToggleStudentPaid}
          />
        )}

        {activeTab === 'settings' && isNative && (
          <button
            type="button"
            className="mb-4 w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white"
            onClick={async () => {
              try {
                notify(await testAlarm(settings));
              } catch (e) {
                notify(`تعذّر تسجيل المنبه: ${e instanceof Error ? e.message : e}`);
              }
            }}
          >
            تجربة تنبيه والتطبيق مقفول
          </button>
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            groups={groups}
            logs={logs}
            onUpdateSettings={handleUpdateSettings}
            onExportBackup={handleExportBackup}
            onImportBackup={(f) => void handleImportBackup(f)}
            onClearAllData={handleClearAllData}
            onRestoreDemoData={handleRestoreDemoData}
            onTestFullAlert={handleTestFullAlertFromSettings}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb-zone navigation) */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-[#0B1219]/95 md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                  active
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline status notice */}
      <OfflineIndicator />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="animate-modal-rise fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg whitespace-nowrap dark:bg-slate-100 dark:text-slate-950 md:bottom-6"
        >
          {toast}
        </div>
      )}

      {/* Group Add / Edit Modal */}
      {groupModalOpen && (
        <GroupFormModal
          existingGroups={groups}
          editingGroup={editingGroup}
          prefillDay={prefillDay}
          prefillGradeId={prefillGradeId}
          defaultAlertMinutes={settings.defaultAlertMinutes}
          currency={settings.currency}
          onSave={handleSaveGroup}
          onClose={() => {
            setGroupModalOpen(false);
            setEditingGroup(null);
          }}
        />
      )}

      {/* Session Detail & Multi-Student Attendance Sheet */}
      {selectedSession && (
        <SessionDetailSheet
          occurrence={selectedSession}
          currency={settings.currency}
          onSaveLog={handleSaveSessionLog}
          onToggleStudentPaid={handleToggleStudentPaid}
          onEditGroup={() => handleOpenEditGroup(selectedSession.group)}
          onClose={() => setSelectedSession(null)}
          onNotify={notify}
        />
      )}

      {/* Full-Screen Visual + Audio Pre-Lesson Alert */}
      {activeAlert && (
        <AlertOverlayModal
          alert={activeAlert}
          ringState={ringState}
          onDismiss={() => dismissAlert(activeAlert.occurrence.sessionKey, activeAlert.isTest)}
          onSnooze={() => snoozeAlert(activeAlert.occurrence.sessionKey, 5, activeAlert.isTest)}
          onOpenSession={() => {
            const occ = activeAlert.occurrence;
            dismissAlert(occ.sessionKey, activeAlert.isTest);
            setSelectedSession(occ);
          }}
          onReplaySound={() => {
            unlockAudio();
            restartRing();
          }}
        />
      )}
      {/* Confirmation Dialog for Completed / Cancelled quick actions */}
      {pendingStatusChange && (
        <ConfirmStatusDialog
          occurrence={pendingStatusChange.occurrence}
          targetStatus={pendingStatusChange.status}
          onConfirm={() => {
            applyQuickStatus(pendingStatusChange.occurrence, pendingStatusChange.status);
            setPendingStatusChange(null);
          }}
          onCancel={() => setPendingStatusChange(null)}
        />
      )}
    </div>
  );
}
