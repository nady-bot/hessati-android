import {GradeInfo, SoundType, StageId} from '../types';

export const STAGES: {id: StageId; name: string; shortName: string}[] = [
  {id: 'primary', name: 'المرحلة الابتدائية', shortName: 'ابتدائي'},
  {id: 'prep', name: 'المرحلة الإعدادية', shortName: 'إعدادي'},
  {id: 'secondary', name: 'المرحلة الثانوية', shortName: 'ثانوي'},
];

export const GRADES: GradeInfo[] = [
  {id: 'prim-1', stage: 'primary', name: 'الصف الأول الابتدائي', shortName: '1 ابتدائي', order: 1},
  {id: 'prim-2', stage: 'primary', name: 'الصف الثاني الابتدائي', shortName: '2 ابتدائي', order: 2},
  {id: 'prim-3', stage: 'primary', name: 'الصف الثالث الابتدائي', shortName: '3 ابتدائي', order: 3},
  {id: 'prim-4', stage: 'primary', name: 'الصف الرابع الابتدائي', shortName: '4 ابتدائي', order: 4},
  {id: 'prim-5', stage: 'primary', name: 'الصف الخامس الابتدائي', shortName: '5 ابتدائي', order: 5},
  {id: 'prim-6', stage: 'primary', name: 'الصف السادس الابتدائي', shortName: '6 ابتدائي', order: 6},
  {id: 'prep-1', stage: 'prep', name: 'الصف الأول الإعدادي', shortName: '1 إعدادي', order: 7},
  {id: 'prep-2', stage: 'prep', name: 'الصف الثاني الإعدادي', shortName: '2 إعدادي', order: 8},
  {id: 'prep-3', stage: 'prep', name: 'الصف الثالث الإعدادي', shortName: '3 إعدادي', order: 9},
  {id: 'sec-1', stage: 'secondary', name: 'الصف الأول الثانوي', shortName: '1 ثانوي', order: 10},
  {id: 'sec-2', stage: 'secondary', name: 'الصف الثاني الثانوي', shortName: '2 ثانوي', order: 11},
  {id: 'sec-3', stage: 'secondary', name: 'الصف الثالث الثانوي', shortName: '3 ثانوي', order: 12},
];

export const GRADE_MAP: Record<string, GradeInfo> = Object.fromEntries(
  GRADES.map((grade) => [grade.id, grade])
);

// Arab week order: Saturday (6) through Friday (5)
export const DAYS_ORDER = [
  {dayOfWeek: 6, name: 'السبت', short: 'سبت'},
  {dayOfWeek: 0, name: 'الأحد', short: 'أحد'},
  {dayOfWeek: 1, name: 'الاثنين', short: 'اثنين'},
  {dayOfWeek: 2, name: 'الثلاثاء', short: 'ثلاثاء'},
  {dayOfWeek: 3, name: 'الأربعاء', short: 'أربعاء'},
  {dayOfWeek: 4, name: 'الخميس', short: 'خميس'},
  {dayOfWeek: 5, name: 'الجمعة', short: 'جمعة'},
];

export const DAY_BY_JS_INDEX: Record<number, (typeof DAYS_ORDER)[number]> = Object.fromEntries(
  DAYS_ORDER.map((day) => [day.dayOfWeek, day])
);

export const SUBJECT_SUGGESTIONS: string[] = [
  'رياضيات',
  'لغة عربية',
  'لغة إنجليزية',
  'علوم',
  'فيزياء',
  'كيمياء',
  'أحياء',
  'دراسات اجتماعية',
  'تاريخ',
  'جغرافيا',
  'فرنساوي',
  'ألماني',
  'فلسفة ومنطق',
  'تأسيس',
];

export const ALERT_MINUTE_OPTIONS = [5, 10, 15, 20, 30, 45, 60];

export const DURATION_OPTIONS = [
  {value: 45, label: '45 دقيقة'},
  {value: 60, label: 'ساعة'},
  {value: 90, label: 'ساعة ونصف'},
  {value: 120, label: 'ساعتان'},
  {value: 150, label: 'ساعتان ونصف'},
];

export const SOUND_OPTIONS: {id: SoundType; name: string; description: string}[] = [
  {id: 'chime', name: 'نغمة دافئة', description: 'نغمة متصاعدة واضحة ومريحة للأذن'},
  {id: 'bell', name: 'جرس الحصة', description: 'رنين جرس مزدوج شبيه بجرس المدرسة'},
  {id: 'gentle', name: 'تنبيه هادئ', description: 'نغمة ناعمة للتنبيه داخل الفصل'},
  {id: 'alarm', name: 'منبه قوي', description: 'إيقاع متكرر واضح لضمان الانتباه'},
];

export const CURRENCY_OPTIONS = ['ج.م'];

export const STORAGE_KEYS = {
  groups: 'hessati_groups_v1',
  logs: 'hessati_logs_v1',
  settings: 'hessati_settings_v1',
  dismissedAlerts: 'hessati_dismissed_alerts_v1',
};

export const STATUS_META: Record<
  string,
  {label: string; textClass: string; bgClass: string}
> = {
  scheduled: {
    label: 'مجدولة',
    textClass: 'text-teal-700 dark:text-teal-300',
    bgClass: 'bg-teal-50 dark:bg-teal-950/60',
  },
  completed: {
    label: 'تمت',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/60',
  },
  postponed: {
    label: 'مؤجلة',
    textClass: 'text-amber-700 dark:text-amber-300',
    bgClass: 'bg-amber-50 dark:bg-amber-950/60',
  },
  cancelled: {
    label: 'ملغاة',
    textClass: 'text-rose-700 dark:text-rose-300',
    bgClass: 'bg-rose-50 dark:bg-rose-950/60',
  },
};
