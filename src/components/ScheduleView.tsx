import {AlertTriangle, Plus, Users} from 'lucide-react';
import {useMemo, useState} from 'react';
import {DAYS_ORDER, GRADES, GRADE_MAP, STAGES} from '../data/constants';
import {LessonGroup, ResolvedOccurrence, SessionLog, StageId} from '../types';
import {
  buildOccurrencesForDate,
  formatDurationArabic,
  formatTimeArabic,
  getDateForDayInCurrentWeek,
} from '../utils/dateUtils';
import {getSlotAnchorShortLabel} from '../utils/prayerTimes';

interface ScheduleViewProps {
  groups: LessonGroup[];
  logs: Record<string, SessionLog>;
  onSelectSession: (occurrence: ResolvedOccurrence) => void;
  onAddGroup: (prefillDay?: number, prefillGradeId?: string) => void;
}

export function ScheduleView({
  groups,
  logs,
  onSelectSession,
  onAddGroup,
}: ScheduleViewProps) {
  const [stageFilter, setStageFilter] = useState<'all' | StageId>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');

  const visibleGrades = useMemo(() => {
    if (stageFilter === 'all') return GRADES;
    return GRADES.filter((g) => g.stage === stageFilter);
  }, [stageFilter]);

  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      if (!g.active) return false;
      const grade = GRADE_MAP[g.gradeId];
      if (!grade) return false;
      if (stageFilter !== 'all' && grade.stage !== stageFilter) return false;
      if (gradeFilter !== 'all' && g.gradeId !== gradeFilter) return false;
      return true;
    });
  }, [groups, stageFilter, gradeFilter]);

  const weekColumns = useMemo(() => {
    const now = new Date();
    return DAYS_ORDER.map((day) => {
      const dateObj = getDateForDayInCurrentWeek(day.dayOfWeek, now);
      const items = buildOccurrencesForDate(filteredGroups, logs, dateObj);
      return {day, dateObj, items};
    });
  }, [filteredGroups, logs]);

  const totalWeeklyLessons = weekColumns.reduce((sum, col) => sum + col.items.length, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            الجدول الأسبوعي الكامل
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {totalWeeklyLessons} حصة أسبوعياً · من 1 ابتدائي حتى 3 ثانوي
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAddGroup(undefined, gradeFilter !== 'all' ? gradeFilter : undefined)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-slate-950"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة حصة</span>
        </button>
      </div>

      {/* Stage & Grade Filter Bar */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setStageFilter('all');
              setGradeFilter('all');
            }}
            className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              stageFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            كل المراحل
          </button>
          {STAGES.map((stage) => (
            <button
              key={stage.id}
              type="button"
              onClick={() => {
                setStageFilter(stage.id);
                setGradeFilter('all');
              }}
              className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                stageFilter === stage.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {stage.shortName}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setGradeFilter('all')}
            className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
              gradeFilter === 'all'
                ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-slate-950'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            الكل
          </button>
          {visibleGrades.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGradeFilter(g.id)}
              className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                gradeFilter === g.id
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {g.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Weekly Timetable */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {weekColumns.map(({day, items}) => (
          <section
            key={day.dayOfWeek}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <div className="flex items-baseline gap-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {day.name}
                </h3>
                <span className="tabular-nums text-xs text-slate-400 dark:text-slate-500">
                  {items.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onAddGroup(day.dayOfWeek, gradeFilter !== 'all' ? gradeFilter : undefined)}
                aria-label={`إضافة حصة يوم ${day.name}`}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-300"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 divide-y divide-slate-100 p-2 dark:divide-slate-800">
              {items.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                  لا توجد حصص
                </p>
              ) : (
                items.map((occ) => (
                  <button
                    key={occ.sessionKey}
                    type="button"
                    onClick={() => onSelectSession(occ)}
                    className="block w-full rounded-xl p-2.5 text-right transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="tabular-nums font-bold text-teal-700 dark:text-teal-300">
                        {formatTimeArabic(occ.effectiveStartTime)}
                        {getSlotAnchorShortLabel(occ.slot) && (
                          <span className="mr-1 font-medium text-[11px] text-slate-500 dark:text-slate-400">
                            · {getSlotAnchorShortLabel(occ.slot)}
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        {formatDurationArabic(occ.slot.durationMinutes)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                      {occ.group.subject}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {occ.grade.shortName}
                      {occ.group.groupName ? ` · ${occ.group.groupName}` : ''}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        <span>{occ.group.students.length} طلاب</span>
                      </span>
                      {occ.hasConflict && (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                          <AlertTriangle className="h-3 w-3" />
                          <span>تعارض</span>
                        </span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
