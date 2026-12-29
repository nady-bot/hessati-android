import {AppSettings, LessonGroup, SessionLog} from '../types';
import {formatDateKey, formatMonthKey, getSessionKey} from '../utils/dateUtils';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultAlertMinutes: 15,
  soundEnabled: true,
  soundType: 'chime',
  repeatAlert: true,
  vibrationEnabled: true,
  browserNotificationsEnabled: false,
  theme: 'light',
  currency: 'ج.م',
  isDemoData: true,
};

function offsetMinutesFromNow(mins: number): {dayOfWeek: number; startTime: string} {
  const target = new Date(Date.now() + mins * 60_000);
  const h = String(target.getHours()).padStart(2, '0');
  const m = String(target.getMinutes()).padStart(2, '0');
  return {dayOfWeek: target.getDay(), startTime: `${h}:${m}`};
}

export function createSeedData(): {groups: LessonGroup[]; logs: Record<string, SessionLog>} {
  const now = new Date();
  const todayDow = now.getDay();
  const monthKey = formatMonthKey(now);
  const todayKey = formatDateKey(now);

  // Place one sample group later today so the teacher sees a live countdown card right away
  const nextSoon = offsetMinutesFromNow(75);
  const laterDay = nextSoon.dayOfWeek === todayDow ? nextSoon : {dayOfWeek: todayDow, startTime: '18:30'};
  const altDay1 = (todayDow + 2) % 7;
  const altDay2 = (todayDow + 4) % 7;

  const groups: LessonGroup[] = [
    {
      id: 'grp-sec3-physics',
      gradeId: 'sec-3',
      subject: 'فيزياء',
      groupName: 'مجموعة الأوائل',
      location: 'السنتر — قاعة 2',
      feePerStudent: 350,
      alertMinutesBefore: 15,
      scheduleSlots: [
        {id: 'sl-sec3-1', dayOfWeek: laterDay.dayOfWeek, startTime: laterDay.startTime, durationMinutes: 90},
        {id: 'sl-sec3-2', dayOfWeek: altDay1, startTime: '16:00', durationMinutes: 90},
      ],
      students: [
        {id: 'st-1', name: 'يوسف محمود', parentPhone: '01012345678', paidMonths: {[monthKey]: true}},
        {id: 'st-2', name: 'منة الله خالد', parentPhone: '01098765432', paidMonths: {[monthKey]: true}},
        {id: 'st-3', name: 'عبدالرحمن طارق', parentPhone: '01122334455', paidMonths: {[monthKey]: false}},
        {id: 'st-4', name: 'سلمى إبراهيم', parentPhone: '01233445566', paidMonths: {[monthKey]: true}},
        {id: 'st-5', name: 'أحمد سامي', parentPhone: '01544556677', paidMonths: {[monthKey]: false}},
      ],
      notes: 'حل أسئلة الفصل الثاني — التيار الكهربائي',
      active: true,
      createdAt: now.toISOString(),
    },
    {
      id: 'grp-prep3-math',
      gradeId: 'prep-3',
      subject: 'رياضيات',
      groupName: 'مجموعة العصر',
      location: 'المنزل',
      feePerStudent: 250,
      alertMinutesBefore: 15,
      scheduleSlots: [
        {id: 'sl-prep3-1', dayOfWeek: todayDow, startTime: '14:00', durationMinutes: 60},
        {id: 'sl-prep3-2', dayOfWeek: altDay1, startTime: '14:00', durationMinutes: 60},
        {id: 'sl-prep3-3', dayOfWeek: altDay2, startTime: '14:00', durationMinutes: 60},
      ],
      students: [
        {id: 'st-6', name: 'عمر حسن', parentPhone: '01055667788', paidMonths: {[monthKey]: true}},
        {id: 'st-7', name: 'ملك وليد', parentPhone: '01166778899', paidMonths: {[monthKey]: true}},
        {id: 'st-8', name: 'زياد أشرف', parentPhone: '01277889900', paidMonths: {[monthKey]: true}},
        {id: 'st-9', name: 'نور الهدى محمد', parentPhone: '01033221100', paidMonths: {[monthKey]: false}},
      ],
      notes: 'مراجعة الهندسة التحليلية',
      active: true,
      createdAt: now.toISOString(),
    },
    {
      id: 'grp-prim5-english',
      gradeId: 'prim-5',
      subject: 'لغة إنجليزية',
      groupName: 'مجموعة براعم',
      location: 'السنتر — قاعة 1',
      feePerStudent: 200,
      alertMinutesBefore: 15,
      scheduleSlots: [
        {id: 'sl-prim5-1', dayOfWeek: (todayDow + 1) % 7, startTime: '17:00', durationMinutes: 60},
        {id: 'sl-prim5-2', dayOfWeek: altDay2, startTime: '17:00', durationMinutes: 60},
      ],
      students: [
        {id: 'st-10', name: 'حبيبة ياسر', parentPhone: '01011223344', paidMonths: {[monthKey]: true}},
        {id: 'st-11', name: 'آدم مصطفى', parentPhone: '01144332211', paidMonths: {[monthKey]: false}},
        {id: 'st-12', name: 'جنى كريم', parentPhone: '01255443322', paidMonths: {[monthKey]: true}},
        {id: 'st-13', name: 'مازن علي', parentPhone: '01088776655', paidMonths: {[monthKey]: true}},
      ],
      notes: 'الوحدة الرابعة — قراءة ومفردات',
      active: true,
      createdAt: now.toISOString(),
    },
    {
      id: 'grp-prim2-arabic',
      gradeId: 'prim-2',
      subject: 'تأسيس',
      groupName: 'مجموعة الصباح',
      location: 'المنزل',
      feePerStudent: 180,
      alertMinutesBefore: 15,
      scheduleSlots: [
        {id: 'sl-prim2-1', dayOfWeek: 6, startTime: '10:30', durationMinutes: 60},
        {id: 'sl-prim2-2', dayOfWeek: 2, startTime: '10:30', durationMinutes: 60},
      ],
      students: [
        {id: 'st-14', name: 'ريتال شريف', paidMonths: {[monthKey]: true}},
        {id: 'st-15', name: 'إياد أحمد', paidMonths: {[monthKey]: true}},
        {id: 'st-16', name: 'لارا محمد', paidMonths: {[monthKey]: false}},
      ],
      notes: 'تدريبات إملاء وقراءة متصلة',
      active: true,
      createdAt: now.toISOString(),
    },
    {
      id: 'grp-sec1-math',
      gradeId: 'sec-1',
      subject: 'رياضيات',
      groupName: 'مجموعة النخبة',
      location: 'السنتر — قاعة 3',
      feePerStudent: 300,
      alertMinutesBefore: 15,
      scheduleSlots: [
        {id: 'sl-sec1-1', dayOfWeek: (todayDow + 1) % 7, startTime: '19:30', durationMinutes: 90},
        {id: 'sl-sec1-2', dayOfWeek: (todayDow + 3) % 7, startTime: '19:30', durationMinutes: 90},
      ],
      students: [
        {id: 'st-17', name: 'فارس عماد', parentPhone: '01099887766', paidMonths: {[monthKey]: true}},
        {id: 'st-18', name: 'شهد ناصر', parentPhone: '01155664433', paidMonths: {[monthKey]: true}},
        {id: 'st-19', name: 'باسم سعيد', parentPhone: '01266554433', paidMonths: {[monthKey]: false}},
        {id: 'st-20', name: 'تسنيم علاء', parentPhone: '01077441122', paidMonths: {[monthKey]: true}},
        {id: 'st-21', name: 'كريم هاني', parentPhone: '01522334455', paidMonths: {[monthKey]: true}},
        {id: 'st-22', name: 'دينا حسام', parentPhone: '01044119988', paidMonths: {[monthKey]: true}},
      ],
      notes: 'الجبر وحساب المثلثات',
      active: true,
      createdAt: now.toISOString(),
    },
  ];

  // Mark one earlier sample session today as completed if 14:00 is already past
  const logs: Record<string, SessionLog> = {};
  if (now.getHours() >= 15) {
    const key = getSessionKey('grp-prep3-math', 'sl-prep3-1', todayKey);
    logs[key] = {
      key,
      groupId: 'grp-prep3-math',
      slotId: 'sl-prep3-1',
      date: todayKey,
      status: 'completed',
      attendance: {
        'st-6': 'present',
        'st-7': 'present',
        'st-8': 'absent',
        'st-9': 'present',
      },
      lessonNotes: 'تم شرح درس الميل وحل 5 تمارين',
      updatedAt: now.toISOString(),
    };
  }

  return {groups, logs};
}
