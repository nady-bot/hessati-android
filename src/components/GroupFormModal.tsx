import {AlertTriangle, Plus, Trash2, UserPlus, Users, X} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  ALERT_MINUTE_OPTIONS,
  DAYS_ORDER,
  DURATION_OPTIONS,
  GRADES,
  SUBJECT_SUGGESTIONS,
} from '../data/constants';
import {GroupStudent, LessonGroup, PrayerSlotAnchor, ScheduleSlot} from '../types';
import {
  findConflictsForDraftSlot,
  formatTimeArabic,
  generateId,
  getDateForDayInCurrentWeek,
} from '../utils/dateUtils';
import {
  PRAYER_ANCHOR_OPTIONS,
  getCairoPrayerTimes,
  isPrayerAnchor,
  resolveSlotStartTime,
} from '../utils/prayerTimes';

interface GroupFormModalProps {
  existingGroups: LessonGroup[];
  editingGroup: LessonGroup | null;
  prefillDay?: number;
  prefillGradeId?: string;
  defaultAlertMinutes: number;
  currency: string;
  onSave: (group: LessonGroup) => void;
  onClose: () => void;
}

export function GroupFormModal({
  existingGroups,
  editingGroup,
  prefillDay,
  prefillGradeId,
  defaultAlertMinutes,
  currency,
  onSave,
  onClose,
}: GroupFormModalProps) {
  const [gradeId, setGradeId] = useState(editingGroup?.gradeId ?? prefillGradeId ?? 'sec-3');
  const [subject, setSubject] = useState(editingGroup?.subject ?? '');
  const [groupName, setGroupName] = useState(editingGroup?.groupName ?? '');
  const [location, setLocation] = useState(editingGroup?.location ?? '');
  const [feePerStudent, setFeePerStudent] = useState(
    editingGroup?.feePerStudent ? String(editingGroup.feePerStudent) : ''
  );
  const [alertMinutesBefore, setAlertMinutesBefore] = useState(
    editingGroup?.alertMinutesBefore ?? defaultAlertMinutes
  );
  const [notes, setNotes] = useState(editingGroup?.notes ?? '');

  const [slots, setSlots] = useState<ScheduleSlot[]>(() => {
    if (editingGroup && editingGroup.scheduleSlots.length > 0) {
      return editingGroup.scheduleSlots.map((s) => ({...s}));
    }
    return [
      {
        id: generateId('sl'),
        dayOfWeek: prefillDay ?? new Date().getDay(),
        startTime: '16:00',
        durationMinutes: 60,
      },
    ];
  });

  const [students, setStudents] = useState<GroupStudent[]>(() =>
    editingGroup ? editingGroup.students.map((s) => ({...s, paidMonths: {...s.paidMonths}})) : []
  );

  // Single student quick add
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentPhone, setNewStudentPhone] = useState('');
  // Bulk paste mode for adding multiple students at once
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [formError, setFormError] = useState('');

  // Live conflict check across all draft slots
  const slotConflicts = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const s of slots) {
      const hits = findConflictsForDraftSlot(existingGroups, s, editingGroup?.id);
      if (hits.length > 0) {
        map[s.id] = hits.map((h) => {
          const refDate = getDateForDayInCurrentWeek(h.slot.dayOfWeek);
          const resolved = resolveSlotStartTime(h.slot, refDate);
          return `${h.gradeName} · ${h.group.subject} (${formatTimeArabic(resolved)})`;
        });
      }
    }
    return map;
  }, [slots, existingGroups, editingGroup?.id]);

  const handleAddSlot = () => {
    const prev = slots[slots.length - 1];
    const lastDay = prev?.dayOfWeek ?? 6;
    const nextDay = (lastDay + 2) % 7;
    const nextMode = prev?.timeMode ?? 'fixed';
    const nextDate = getDateForDayInCurrentWeek(nextDay);
    const nextTime = isPrayerAnchor(nextMode)
      ? getCairoPrayerTimes(nextDate, 10)[nextMode]
      : prev?.startTime ?? '16:00';

    setSlots((list) => [
      ...list,
      {
        id: generateId('sl'),
        dayOfWeek: nextDay,
        startTime: nextTime,
        timeMode: nextMode,
        durationMinutes: prev?.durationMinutes ?? 60,
      },
    ]);
  };

  const handleUpdateSlot = (id: string, patch: Partial<ScheduleSlot>) => {
    setSlots((prev) => prev.map((s) => (s.id === id ? {...s, ...patch} : s)));
  };

  const handleRemoveSlot = (id: string) => {
    if (slots.length <= 1) return;
    setSlots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleAddSingleStudent = () => {
    const trimmed = newStudentName.trim();
    if (!trimmed) return;
    setStudents((prev) => [
      ...prev,
      {
        id: generateId('st'),
        name: trimmed,
        parentPhone: newStudentPhone.trim() || undefined,
        paidMonths: {},
      },
    ]);
    setNewStudentName('');
    setNewStudentPhone('');
  };

  const handleBulkAddStudents = () => {
    const names = bulkText
      .split(/[\n,،]+/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setStudents((prev) => [
      ...prev,
      ...names.map((name) => ({
        id: generateId('st'),
        name,
        paidMonths: {},
      })),
    ]);
    setBulkText('');
    setShowBulkPaste(false);
  };

  const handleRemoveStudent = (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      setFormError('من فضلك أدخل اسم المادة');
      return;
    }
    if (slots.length === 0) {
      setFormError('أضف موعداً أسبوعياً واحداً على الأقل');
      return;
    }
    setFormError('');

    // Auto-include pending student name if user typed it and forgot to press Add
    const finalStudents = [...students];
    if (newStudentName.trim()) {
      finalStudents.push({
        id: generateId('st'),
        name: newStudentName.trim(),
        parentPhone: newStudentPhone.trim() || undefined,
        paidMonths: {},
      });
    }

    const saved: LessonGroup = {
      id: editingGroup?.id ?? generateId('grp'),
      gradeId,
      subject: subject.trim(),
      groupName: groupName.trim(),
      location: location.trim(),
      feePerStudent: Number(feePerStudent) > 0 ? Number(feePerStudent) : 0,
      alertMinutesBefore,
      scheduleSlots: slots,
      students: finalStudents,
      notes: notes.trim(),
      active: editingGroup?.active ?? true,
      createdAt: editingGroup?.createdAt ?? new Date().toISOString(),
    };

    onSave(saved);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-rise flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle (mobile) + Header */}
        <div className="shrink-0 border-b border-slate-100 px-5 pb-3 pt-2 sm:py-4 dark:border-slate-800">
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {editingGroup ? 'تعديل المجموعة والمواعيد' : 'إضافة مجموعة / مادة جديدة'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {formError && (
              <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                {formError}
              </div>
            )}

            {/* Grade & Subject */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  الصف الدراسي
                </label>
                <select
                  value={gradeId}
                  onChange={(e) => setGradeId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {GRADES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  المادة
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="مثال: رياضيات أو فيزياء"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            {/* Subject quick picks */}
            <div className="flex flex-wrap gap-1.5">
              {SUBJECT_SUGGESTIONS.slice(0, 10).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubject(sub)}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    subject === sub
                      ? 'border-teal-700 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>

            {/* Group name, Location, Fee, Alert */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  اسم المجموعة (اختياري)
                </label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="مثال: مجموعة الأوائل"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  المكان (اختياري)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="السنتر / المنزل / أونلاين"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  قيمة الاشتراك لكل طالب ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={feePerStudent}
                  onChange={(e) => setFeePerStudent(e.target.value)}
                  placeholder="مثال: 250"
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  وقت التنبيه قبل الحصة
                </label>
                <select
                  value={alertMinutesBefore}
                  onChange={(e) => setAlertMinutesBefore(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {ALERT_MINUTE_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m === 15 ? 'قبل 15 دقيقة (ربع ساعة)' : `قبل ${m} دقيقة`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Multiple Weekly Schedule Slots */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  المواعيد الأسبوعية ({slots.length})
                </h3>
                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>موعد إضافي</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {slots.map((slot) => {
                  const conflicts = slotConflicts[slot.id] || [];
                  const activeMode = isPrayerAnchor(slot.timeMode) ? slot.timeMode : 'fixed';
                  const slotDayDate = getDateForDayInCurrentWeek(slot.dayOfWeek);
                  const cairoTimes = getCairoPrayerTimes(slotDayDate, 10);
                  const resolvedTime = resolveSlotStartTime(slot, slotDayDate);

                  const handleDayChange = (newDay: number) => {
                    if (isPrayerAnchor(slot.timeMode)) {
                      const d = getDateForDayInCurrentWeek(newDay);
                      handleUpdateSlot(slot.id, {
                        dayOfWeek: newDay,
                        startTime: getCairoPrayerTimes(d, 10)[slot.timeMode],
                      });
                    } else {
                      handleUpdateSlot(slot.id, {dayOfWeek: newDay});
                    }
                  };

                  const handleModeChange = (value: string) => {
                    if (value === 'fixed') {
                      handleUpdateSlot(slot.id, {
                        timeMode: 'fixed',
                        startTime: resolvedTime,
                      });
                    } else if (isPrayerAnchor(value)) {
                      const anchor: PrayerSlotAnchor = value;
                      handleUpdateSlot(slot.id, {
                        timeMode: anchor,
                        startTime: cairoTimes[anchor],
                      });
                    }
                  };

                  return (
                    <div
                      key={slot.id}
                      className={`rounded-2xl border p-3 space-y-2.5 ${
                        conflicts.length > 0
                          ? 'border-rose-300 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/20'
                          : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/40'
                      }`}
                    >
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                        <select
                          value={slot.dayOfWeek}
                          onChange={(e) => handleDayChange(Number(e.target.value))}
                          className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          {DAYS_ORDER.map((d) => (
                            <option key={d.dayOfWeek} value={d.dayOfWeek}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={slot.durationMinutes}
                          onChange={(e) =>
                            handleUpdateSlot(slot.id, {durationMinutes: Number(e.target.value)})
                          }
                          className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          {DURATION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(slot.id)}
                          disabled={slots.length <= 1}
                          aria-label="حذف الموعد"
                          className="col-span-2 flex h-[40px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-35 sm:col-span-1 sm:h-[42px] sm:w-[42px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <select
                          value={activeMode}
                          onChange={(e) => handleModeChange(e.target.value)}
                          aria-label="نوع التوقيت"
                          className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          <option value="fixed">وقت محدد (ساعة ثابتة)</option>
                          {PRAYER_ANCHOR_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label} — {formatTimeArabic(cairoTimes[opt.id])}
                            </option>
                          ))}
                        </select>

                        {activeMode === 'fixed' ? (
                          <input
                            type="time"
                            value={slot.startTime}
                            onChange={(e) =>
                              handleUpdateSlot(slot.id, {
                                timeMode: 'fixed',
                                startTime: e.target.value,
                              })
                            }
                            className="tabular-nums min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        ) : (
                          <div className="flex min-h-[42px] items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 text-xs dark:border-teal-800 dark:bg-teal-950/40">
                            <span className="tabular-nums font-bold text-teal-800 dark:text-teal-200">
                              {formatTimeArabic(resolvedTime)}
                            </span>
                            <span className="text-[11px] text-teal-700 dark:text-teal-300">
                              تلقائي بتوقيت القاهرة
                            </span>
                          </div>
                        )}
                      </div>

                      {conflicts.length > 0 && (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>يتعارض مع: {conflicts.join('، ')}</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Multiple Students Roster Manager */}
            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    طلاب المجموعة ({students.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBulkPaste((v) => !v)}
                  className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-300"
                >
                  {showBulkPaste ? 'إخفاء اللصق السريع' : 'إضافة عدة أسماء دفعة واحدة'}
                </button>
              </div>

              {showBulkPaste ? (
                <div className="space-y-2 rounded-2xl border border-teal-200 bg-teal-50/50 p-3 dark:border-teal-800 dark:bg-teal-950/30">
                  <textarea
                    rows={3}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder="اكتب أسماء الطلاب، كل اسم في سطر أو افصل بينها بفاصلة..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleBulkAddStudents}
                    className="min-h-[40px] rounded-xl bg-teal-700 px-4 text-xs font-bold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                  >
                    إضافة الأسماء للقائمة
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSingleStudent();
                      }
                    }}
                    placeholder="اسم الطالب"
                    className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    value={newStudentPhone}
                    onChange={(e) => setNewStudentPhone(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSingleStudent();
                      }
                    }}
                    placeholder="هاتف ولي الأمر (اختياري)"
                    className="tabular-nums min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none sm:w-44 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddSingleStudent}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white transition hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-950"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>إضافة</span>
                  </button>
                </div>
              )}

              {students.length > 0 && (
                <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {students.map((st, idx) => (
                    <div key={st.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900 dark:text-white">
                          {idx + 1}. {st.name}
                        </span>
                        {st.parentPhone && (
                          <span
                            className="mr-2 tabular-nums text-xs text-slate-500 dark:text-slate-400"
                            dir="ltr"
                          >
                            {st.parentPhone}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveStudent(st.id)}
                        aria-label={`حذف ${st.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                ملاحظات عامة للمجموعة (اختياري)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثال: المنهج المطلوب أو مكان التجمع..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {/* Sticky Bottom Save Bar */}
          <div className="flex shrink-0 items-center gap-2.5 border-t border-slate-100 bg-white px-5 py-3.5 pb-safe dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="min-h-[46px] flex-[2] rounded-xl bg-teal-700 text-sm font-bold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              {editingGroup ? 'حفظ التعديلات' : 'حفظ المجموعة والمواعيد'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
