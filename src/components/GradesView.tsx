import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Plus,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {GRADES, STAGES} from '../data/constants';
import {LessonGroup, StageId} from '../types';
import {
  formatMonthArabic,
  formatMonthKey,
  formatTimeArabic,
  getDateForDayInCurrentWeek,
  getDayNameArabic,
} from '../utils/dateUtils';
import {getSlotAnchorShortLabel, resolveSlotStartTime} from '../utils/prayerTimes';

interface GradesViewProps {
  groups: LessonGroup[];
  currency: string;
  onAddGroup: (prefillDay?: number, prefillGradeId?: string) => void;
  onEditGroup: (group: LessonGroup) => void;
  onDeleteGroup: (groupId: string) => void;
  onToggleStudentPaid: (groupId: string, studentId: string, monthKey: string) => void;
}

export function GradesView({
  groups,
  currency,
  onAddGroup,
  onEditGroup,
  onDeleteGroup,
  onToggleStudentPaid,
}: GradesViewProps) {
  const [stageFilter, setStageFilter] = useState<'all' | StageId>('all');
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [onlyActiveGrades, setOnlyActiveGrades] = useState(false);

  const monthKey = useMemo(() => formatMonthKey(new Date()), []);
  const monthLabel = useMemo(() => formatMonthArabic(monthKey), [monthKey]);

  const groupsByGrade = useMemo(() => {
    const map: Record<string, LessonGroup[]> = {};
    for (const g of groups) {
      if (!map[g.gradeId]) map[g.gradeId] = [];
      map[g.gradeId].push(g);
    }
    return map;
  }, [groups]);

  const visibleGrades = useMemo(() => {
    return GRADES.filter((grade) => {
      if (stageFilter !== 'all' && grade.stage !== stageFilter) return false;
      if (onlyActiveGrades && !(groupsByGrade[grade.id]?.length > 0)) return false;
      return true;
    });
  }, [stageFilter, onlyActiveGrades, groupsByGrade]);

  // Overall monthly fee summary across all groups
  const feeSummary = useMemo(() => {
    let totalStudents = 0;
    let paidStudents = 0;
    let collectedAmount = 0;
    let expectedAmount = 0;
    for (const g of groups) {
      for (const s of g.students) {
        totalStudents++;
        expectedAmount += g.feePerStudent || 0;
        if (s.paidMonths?.[monthKey]) {
          paidStudents++;
          collectedAmount += g.feePerStudent || 0;
        }
      }
    }
    return {totalStudents, paidStudents, collectedAmount, expectedAmount};
  }, [groups, monthKey]);

  return (
    <div className="space-y-5">
      {/* Header + Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            المراحل والمجموعات والطلاب
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {groups.length} مجموعات · {feeSummary.totalStudents} طالب · اشتراكات {monthLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAddGroup()}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-slate-950"
        >
          <Plus className="h-4 w-4" />
          <span>مجموعة جديدة</span>
        </button>
      </div>

      {/* Compact Monthly Payments Overview */}
      {feeSummary.totalStudents > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">الطلاب المسددون</span>
            <p className="tabular-nums font-display mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-300">
              {feeSummary.paidStudents}/{feeSummary.totalStudents}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">المحصل</span>
            <p className="tabular-nums font-display mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {feeSummary.collectedAmount.toLocaleString('ar-EG')} {currency}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">المتبقي</span>
            <p className="tabular-nums font-display mt-1 text-lg font-bold text-amber-700 dark:text-amber-300">
              {Math.max(0, feeSummary.expectedAmount - feeSummary.collectedAmount).toLocaleString('ar-EG')} {currency}
            </p>
          </div>
        </div>
      )}

      {/* Stage Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-1 items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              stageFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            الكل (12)
          </button>
          {STAGES.map((stage) => (
            <button
              key={stage.id}
              type="button"
              onClick={() => setStageFilter(stage.id)}
              className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                stageFilter === stage.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {stage.shortName}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setOnlyActiveGrades((v) => !v)}
          className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
            onlyActiveGrades
              ? 'border-teal-700 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          السنوات التي بها حصص فقط
        </button>
      </div>

      {/* Grades List */}
      <div className="space-y-4">
        {visibleGrades.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
            لا توجد مجموعات مضافة في هذه المرحلة حتى الآن.
          </div>
        ) : (
          visibleGrades.map((grade) => {
            const gradeGroups = groupsByGrade[grade.id] || [];
            const gradeStudentTotal = gradeGroups.reduce((acc, g) => acc + g.students.length, 0);

            return (
              <section
                key={grade.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {grade.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {gradeGroups.length === 0
                        ? 'لا توجد مواد مضافة بعد'
                        : `${gradeGroups.length} ${gradeGroups.length === 1 ? 'مجموعة' : 'مجموعات'} · ${gradeStudentTotal} طالب`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddGroup(undefined, grade.id)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-teal-950/60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة مادة</span>
                  </button>
                </div>

                {gradeGroups.length > 0 && (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {gradeGroups.map((group) => {
                      const isExpanded = expandedGroupId === group.id;
                      const paidCount = group.students.filter((s) => s.paidMonths?.[monthKey]).length;

                      return (
                        <div key={group.id} className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                              className="min-w-0 flex-1 text-right"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                                  {group.subject}
                                </span>
                                {group.groupName && (
                                  <span className="text-xs font-medium text-teal-700 dark:text-teal-300">
                                    · {group.groupName}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                {group.scheduleSlots
                                  .map((s) => {
                                    const refDate = getDateForDayInCurrentWeek(s.dayOfWeek);
                                    const resolved = resolveSlotStartTime(s, refDate);
                                    const anchor = getSlotAnchorShortLabel(s);
                                    return `${getDayNameArabic(s.dayOfWeek)} ${formatTimeArabic(resolved)}${
                                      anchor ? ` (${anchor})` : ''
                                    }`;
                                  })
                                  .join(' · ')}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                                <span className="inline-flex items-center gap-1">
                                  <Users className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                                  <span>{group.students.length} طلاب</span>
                                </span>
                                {group.feePerStudent > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <Wallet className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                                    <span className="tabular-nums">
                                      {group.feePerStudent} {currency} · سدد {paidCount}/{group.students.length}
                                    </span>
                                  </span>
                                )}
                                {group.location && <span>{group.location}</span>}
                              </div>
                            </button>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                                aria-label={isExpanded ? 'إخفاء الطلاب' : 'عرض الطلاب'}
                                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditGroup(group)}
                                aria-label="تعديل المجموعة"
                                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteGroup(group.id)}
                                aria-label="حذف المجموعة"
                                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/60"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {/* Expandable Multi-Student Roster + Quick Monthly Payment Toggle */}
                          {isExpanded && (
                            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                              <div className="mb-2 flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                  قائمة الطلاب وسداد {monthLabel}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onEditGroup(group)}
                                  className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-300"
                                >
                                  إدارة الأسماء والمواعيد
                                </button>
                              </div>

                              {group.students.length === 0 ? (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  لا يوجد طلاب مضافون لهذه المجموعة بعد.
                                </p>
                              ) : (
                                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                                  {group.students.map((student, idx) => {
                                    const isPaid = Boolean(student.paidMonths?.[monthKey]);
                                    return (
                                      <div
                                        key={student.id}
                                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                                      >
                                        <div className="min-w-0">
                                          <p className="font-medium text-slate-900 dark:text-white">
                                            {idx + 1}. {student.name}
                                          </p>
                                          {student.parentPhone && (
                                            <a
                                              href={`tel:${student.parentPhone}`}
                                              className="tabular-nums text-xs text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                                              dir="ltr"
                                            >
                                              {student.parentPhone}
                                            </a>
                                          )}
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => onToggleStudentPaid(group.id, student.id, monthKey)}
                                          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                                            isPaid
                                              ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200'
                                              : 'bg-slate-100 text-slate-700 hover:bg-amber-50 hover:text-amber-800 dark:bg-slate-800 dark:text-slate-300'
                                          }`}
                                        >
                                          {isPaid ? 'تم السداد' : 'لم يسدد بعد'}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
