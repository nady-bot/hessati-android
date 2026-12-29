import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  Clock,
  MapPin,
  Plus,
  Users,
  XCircle,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {DAYS_ORDER, STATUS_META} from '../data/constants';
import {LessonGroup, ResolvedOccurrence, SessionLog, SessionStatus} from '../types';
import {
  buildOccurrencesForDate,
  formatCountdownArabic,
  formatDateArabicLong,
  formatDateKey,
  formatDurationArabic,
  formatEndTimeArabic,
  formatMonthKey,
  formatTimeArabic,
  getDateForDayInCurrentWeek,
} from '../utils/dateUtils';
import {
  PRAYER_ANCHOR_OPTIONS,
  getCairoPrayerTimes,
  getSlotAnchorShortLabel,
} from '../utils/prayerTimes';

interface TodayViewProps {
  groups: LessonGroup[];
  logs: Record<string, SessionLog>;
  nowTick: Date;
  defaultAlertMinutes: number;
  isDemoData: boolean;
  onSelectSession: (occurrence: ResolvedOccurrence) => void;
  onQuickStatus: (occurrence: ResolvedOccurrence, status: SessionStatus) => void;
  onAddGroup: (prefillDay?: number) => void;
  onClearDemoData: () => void;
  onTestAlert: (occurrence: ResolvedOccurrence) => void;
}

export function TodayView({
  groups,
  logs,
  nowTick,
  defaultAlertMinutes,
  isDemoData,
  onSelectSession,
  onQuickStatus,
  onAddGroup,
  onClearDemoData,
  onTestAlert,
}: TodayViewProps) {
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<number>(() => new Date().getDay());

  const todayKey = formatDateKey(nowTick);
  const selectedDate = useMemo(
    () => getDateForDayInCurrentWeek(selectedDayOfWeek, nowTick),
    [selectedDayOfWeek, nowTick]
  );
  const selectedDateKey = formatDateKey(selectedDate);
  const isViewingToday = selectedDateKey === todayKey;
  const selectedDayPrayerTimes = useMemo(
    () => getCairoPrayerTimes(selectedDate, 10),
    [selectedDate]
  );

  const todayOccurrences = useMemo(
    () => buildOccurrencesForDate(groups, logs, nowTick),
    [groups, logs, nowTick]
  );

  const dayOccurrences = useMemo(
    () => buildOccurrencesForDate(groups, logs, selectedDate),
    [groups, logs, selectedDate]
  );

  // Determine next upcoming lesson starting from now (check today then next 6 days)
  const nextUpcoming = useMemo(() => {
    for (let offset = 0; offset < 7; offset++) {
      const d = new Date(nowTick.getFullYear(), nowTick.getMonth(), nowTick.getDate() + offset);
      const list = buildOccurrencesForDate(groups, logs, d);
      for (const occ of list) {
        if (occ.status !== 'scheduled') continue;
        if (occ.endDateTime.getTime() > nowTick.getTime()) {
          const minutesUntilStart = Math.ceil((occ.startDateTime.getTime() - nowTick.getTime()) / 60_000);
          return {occurrence: occ, minutesUntilStart, isToday: offset === 0};
        }
      }
    }
    return null;
  }, [groups, logs, nowTick]);

  // Day lesson count for week strip
  const weekDayCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const day of DAYS_ORDER) {
      let c = 0;
      for (const g of groups) {
        if (!g.active) continue;
        c += g.scheduleSlots.filter((s) => s.dayOfWeek === day.dayOfWeek).length;
      }
      counts[day.dayOfWeek] = c;
    }
    return counts;
  }, [groups]);

  // Monthly & today summary stats
  const monthKey = formatMonthKey(nowTick);
  const monthlyStats = useMemo(() => {
    let completed = 0;
    let postponedOrCancelled = 0;
    for (const log of Object.values(logs)) {
      if (!log.date.startsWith(monthKey)) continue;
      if (log.status === 'completed') completed++;
      if (log.status === 'cancelled' || log.status === 'postponed') postponedOrCancelled++;
    }
    const todayStudentsTotal = todayOccurrences
      .filter((o) => o.status !== 'cancelled')
      .reduce((acc, o) => acc + o.group.students.length, 0);
    return {completed, postponedOrCancelled, todayStudentsTotal};
  }, [logs, monthKey, todayOccurrences]);

  const conflictCount = dayOccurrences.filter((o) => o.hasConflict).length;

  return (
    <div className="space-y-6">
      {/* Gentle demo data bar when starter examples are active */}
      {isDemoData && groups.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <span>هذه بيانات تجريبية توضيحية يمكنك تعديلها أو حذفها والبدء بجدولك الحقيقي.</span>
          <button
            type="button"
            onClick={onClearDemoData}
            className="font-semibold text-rose-700 underline-offset-4 hover:underline dark:text-rose-300 whitespace-nowrap shrink-0"
          >
            مسح البيانات التجريبية
          </button>
        </div>
      )}

      {/* Main focal hero + compact stats side-by-side on desktop */}
      <div className="grid gap-4 lg:grid-cols-3 lg:items-stretch">
        {/* Next Lesson Focal Hero */}
        <section className="rounded-3xl bg-teal-800 p-5 text-white shadow-sm dark:bg-teal-900 lg:col-span-2 lg:p-6">
          {nextUpcoming ? (
            <div className="flex h-full flex-col justify-between gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-teal-100">
                    {nextUpcoming.isToday
                      ? `الحصة القادمة · ${formatCountdownArabic(nextUpcoming.minutesUntilStart)}`
                      : `الحصة القادمة · ${formatDateArabicLong(nextUpcoming.occurrence.startDateTime)}`}
                  </p>
                  <h2 className="font-display text-2xl font-bold leading-tight sm:text-3xl">
                    {nextUpcoming.occurrence.group.subject}
                  </h2>
                  <p className="text-sm text-teal-100/95">
                    {nextUpcoming.occurrence.grade.name}
                    {nextUpcoming.occurrence.group.groupName
                      ? ` · ${nextUpcoming.occurrence.group.groupName}`
                      : ''}
                    {nextUpcoming.occurrence.group.location
                      ? ` · ${nextUpcoming.occurrence.group.location}`
                      : ''}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/15 px-4 py-2.5 text-center">
                  <p className="tabular-nums font-display text-xl font-bold leading-none">
                    {formatTimeArabic(nextUpcoming.occurrence.effectiveStartTime)}
                  </p>
                  {getSlotAnchorShortLabel(nextUpcoming.occurrence.slot) && (
                    <p className="mt-1 text-[11px] font-medium text-teal-50">
                      {getSlotAnchorShortLabel(nextUpcoming.occurrence.slot)} (+10 د)
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-teal-100">
                    تنبيه قبل {nextUpcoming.occurrence.group.alertMinutesBefore || defaultAlertMinutes} د
                  </p>
                </div>
              </div>

              {/* Multi-student quick preview */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs text-teal-100">
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {nextUpcoming.occurrence.group.students.length} طلاب:{' '}
                      {nextUpcoming.occurrence.group.students.length > 0
                        ? nextUpcoming.occurrence.group.students
                            .slice(0, 4)
                            .map((s) => s.name)
                            .join('، ') +
                          (nextUpcoming.occurrence.group.students.length > 4
                            ? ` +${nextUpcoming.occurrence.group.students.length - 4}`
                            : '')
                        : 'لم تتم إضافة الأسماء بعد'}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectSession(nextUpcoming.occurrence)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-teal-900 transition hover:bg-teal-50 whitespace-nowrap shrink-0"
                  >
                    <span>فتح كشف الحضور</span>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onTestAlert(nextUpcoming.occurrence)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/25 whitespace-nowrap shrink-0"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>تجربة التنبيه</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-start justify-center gap-3 py-4">
              <h2 className="font-display text-2xl font-bold">لا توجد حصص مجدولة بعد</h2>
              <p className="max-w-md text-sm text-teal-100">
                أضف أول مرحلة ومادة ومواعيدها الأسبوعية مع أسماء الطلاب وسيبدأ التطبيق بتنبيهك صوتياً وبصرياً قبل كل حصة بربع ساعة.
              </p>
              <button
                type="button"
                onClick={() => onAddGroup()}
                className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-teal-900 transition hover:bg-teal-50"
              >
                <CalendarPlus className="h-4 w-4" />
                <span>إضافة مجموعة وحصص جديدة</span>
              </button>
            </div>
          )}
        </section>

        {/* Summary KPI Strip */}
        <section className="grid grid-cols-3 gap-3 lg:grid-cols-1">
          <div className="flex flex-col justify-center rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs text-slate-500 dark:text-slate-400">حصص اليوم</span>
            <p className="tabular-nums font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {todayOccurrences.length}
            </p>
          </div>
          <div className="flex flex-col justify-center rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs text-slate-500 dark:text-slate-400">طلاب اليوم</span>
            <p className="tabular-nums font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {monthlyStats.todayStudentsTotal}
            </p>
          </div>
          <div className="flex flex-col justify-center rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs text-slate-500 dark:text-slate-400">المنجز هذا الشهر</span>
            <p className="tabular-nums font-display mt-1 text-2xl font-bold text-teal-700 dark:text-teal-300">
              {monthlyStats.completed}
            </p>
          </div>
        </section>
      </div>

      {/* Horizontal Week Day Selector (Arab week: Sat -> Fri) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {isViewingToday ? 'حصص اليوم' : `حصص ${formatDateArabicLong(selectedDate)}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {dayOccurrences.length} {dayOccurrences.length === 1 ? 'حصة' : 'حصص'}
              {conflictCount > 0 ? ` · تنبيه: يوجد تعارض في ${conflictCount} حصص` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddGroup(selectedDayOfWeek)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            <span>حصة لهذا اليوم</span>
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 overflow-x-auto pb-1 sm:gap-2">
          {DAYS_ORDER.map((day) => {
            const isSelected = day.dayOfWeek === selectedDayOfWeek;
            const isToday = day.dayOfWeek === nowTick.getDay();
            const dObj = getDateForDayInCurrentWeek(day.dayOfWeek, nowTick);
            const count = weekDayCounts[day.dayOfWeek] || 0;

            return (
              <button
                key={day.dayOfWeek}
                type="button"
                onClick={() => setSelectedDayOfWeek(day.dayOfWeek)}
                className={`flex min-h-[68px] flex-col items-center justify-center rounded-2xl border px-1 py-2 text-center transition ${
                  isSelected
                    ? 'border-teal-700 bg-teal-700 text-white shadow-sm dark:border-teal-500 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className={`text-[11px] font-medium ${isSelected ? 'text-teal-50 dark:text-slate-900' : 'text-slate-500 dark:text-slate-400'}`}>
                  {day.short}
                </span>
                <span className="tabular-nums font-display mt-0.5 text-base font-bold leading-tight">
                  {dObj.getDate()}
                </span>
                <span
                  className={`mt-0.5 text-[10px] font-medium ${
                    isSelected
                      ? 'text-teal-100 dark:text-slate-900/80'
                      : isToday
                      ? 'text-teal-700 dark:text-teal-300'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {count > 0 ? `${count} ح` : '—'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Daily auto-calculated Cairo post-Adhan (+10m) lesson times */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            مواعيد ما بعد الأذان بتوقيت القاهرة (+10 د):
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {PRAYER_ANCHOR_OPTIONS.map((opt) => (
              <span key={opt.id} className="inline-flex items-baseline gap-1">
                <span className="text-slate-500 dark:text-slate-400">{opt.shortLabel}</span>
                <span className="tabular-nums font-bold text-teal-700 dark:text-teal-300">
                  {formatTimeArabic(selectedDayPrayerTimes[opt.id])}
                </span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Lessons List for Selected Day */}
      <section className="space-y-3">
        {dayOccurrences.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900/60">
            <Clock className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
            <h3 className="font-display mt-3 text-base font-bold text-slate-900 dark:text-white">
              لا توجد حصص في هذا اليوم
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              يوم راحة، أو يمكنك إضافة حصة جديدة لهذا اليوم مباشرة.
            </p>
            <button
              type="button"
              onClick={() => onAddGroup(selectedDayOfWeek)}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة حصة</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {dayOccurrences.map((occ) => {
              const statusInfo = STATUS_META[occ.status];
              const attendanceValues = occ.log ? Object.values(occ.log.attendance) : [];
              const presentCount = attendanceValues.filter((v) => v === 'present').length;
              const isPastMuted = occ.status === 'cancelled';

              return (
                <article
                  key={occ.sessionKey}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-4 transition hover:border-teal-300 dark:bg-slate-900 dark:hover:border-teal-700 ${
                    occ.hasConflict
                      ? 'border-rose-300 dark:border-rose-800'
                      : 'border-slate-200 dark:border-slate-800'
                  } ${isPastMuted ? 'opacity-70' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSession(occ)}
                    className="w-full text-right"
                  >
                    {/* Unboxed metadata header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatTimeArabic(occ.effectiveStartTime)} —{' '}
                        {formatEndTimeArabic(occ.effectiveStartTime, occ.slot.durationMinutes)}
                        {getSlotAnchorShortLabel(occ.slot) && (
                          <span className="font-semibold text-teal-700 dark:text-teal-300">
                            {' '}· {getSlotAnchorShortLabel(occ.slot)}
                          </span>
                        )}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {' '}· {formatDurationArabic(occ.slot.durationMinutes)}
                        </span>
                      </span>
                      <span className={`font-semibold ${statusInfo.textClass}`}>
                        {statusInfo.label}
                      </span>
                    </div>

                    <div className="mt-2.5">
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {occ.group.subject}
                        <span className="mr-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                          {occ.grade.shortName}
                        </span>
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {[
                          occ.group.groupName,
                          occ.group.location && occ.group.location,
                          `${occ.group.students.length} طلاب`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>

                    {/* Students inline summary */}
                    {occ.group.students.length > 0 && (
                      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">الطلاب: </span>
                        {occ.group.students.map((s) => s.name).join('، ')}
                      </p>
                    )}

                    {/* Attendance / Location / Postpone info */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      {occ.group.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{occ.group.location}</span>
                        </span>
                      )}
                      {attendanceValues.length > 0 && (
                        <span className="tabular-nums text-emerald-700 dark:text-emerald-300">
                          حضور: {presentCount}/{occ.group.students.length}
                        </span>
                      )}
                      {occ.log?.postponedTo && occ.status === 'postponed' && (
                        <span className="text-amber-700 dark:text-amber-300">
                          {occ.log.postponedTo}
                        </span>
                      )}
                    </div>

                    {occ.hasConflict && (
                      <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>تعارض في الوقت مع: {occ.conflictWithLabels.join('، ')}</span>
                      </div>
                    )}
                  </button>

                  {/* Fast action row (min 44px touch ergonomics) */}
                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onQuickStatus(occ, occ.status === 'completed' ? 'scheduled' : 'completed')
                        }
                        className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                          occ.status === 'completed'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>تمت</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickStatus(occ, occ.status === 'cancelled' ? 'scheduled' : 'cancelled')
                        }
                        className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                          occ.status === 'cancelled'
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-rose-950/60 dark:hover:text-rose-300'
                        }`}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>ملغاة</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectSession(occ)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/60"
                    >
                      <span>الحضور والتفاصيل</span>
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
