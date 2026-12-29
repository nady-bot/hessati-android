import {PrayerSlotAnchor, ScheduleSlot} from '../types';

const CAIRO_LAT = 30.0444;
const CAIRO_LNG = 31.2357;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export const PRAYER_ANCHOR_OPTIONS: {
  id: PrayerSlotAnchor;
  label: string;
  shortLabel: string;
}[] = [
  {id: 'after_dhuhr', label: 'بعد الظهر (+10 د)', shortLabel: 'بعد الظهر'},
  {id: 'after_asr', label: 'بعد العصر (+10 د)', shortLabel: 'بعد العصر'},
  {id: 'after_maghrib', label: 'بعد المغرب (+10 د)', shortLabel: 'بعد المغرب'},
  {id: 'after_isha', label: 'بعد العشاء (+10 د)', shortLabel: 'بعد العشاء'},
];

export const PRAYER_ANCHOR_MAP: Record<PrayerSlotAnchor, {label: string; shortLabel: string}> =
  Object.fromEntries(
    PRAYER_ANCHOR_OPTIONS.map((o) => [o.id, {label: o.label, shortLabel: o.shortLabel}])
  ) as Record<PrayerSlotAnchor, {label: string; shortLabel: string}>;

export function getCairoTimezoneOffsetHours(date: Date): number {
  try {
    // Parse exact Africa/Cairo offset (handles Egypt DST: UTC+2 winter / UTC+3 summer automatically)
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+2';
    const match = tzPart.match(/GMT([+-]\d+(?::\d+)?)/);
    if (!match) return 2;
    const [hStr, mStr] = match[1].split(':');
    const sign = hStr.startsWith('-') ? -1 : 1;
    const hours = Math.abs(parseInt(hStr, 10));
    const mins = mStr ? parseInt(mStr, 10) : 0;
    return sign * (hours + mins / 60);
  } catch {
    return 2;
  }
}

function julianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function fixAngle(a: number): number {
  return ((a % 360) + 360) % 360;
}

function fixHour(h: number): number {
  return ((h % 24) + 24) % 24;
}

function sunPosition(jd: number): {declination: number; eqTimeHours: number} {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(g * DEG2RAD) + 0.02 * Math.sin(2 * g * DEG2RAD));
  const e = 23.439 - 0.00000036 * D;

  const RA =
    Math.atan2(Math.cos(e * DEG2RAD) * Math.sin(L * DEG2RAD), Math.cos(L * DEG2RAD)) *
    RAD2DEG /
    15;
  const decl = Math.asin(Math.sin(e * DEG2RAD) * Math.sin(L * DEG2RAD)) * RAD2DEG;
  const eqt = q / 15 - fixHour(RA);
  // Normalize eqt into [-12, 12]
  const normalizedEqt = eqt > 12 ? eqt - 24 : eqt < -12 ? eqt + 24 : eqt;

  return {declination: decl, eqTimeHours: normalizedEqt};
}

function hourAngleOffset(angleDeg: number, declinationDeg: number): number {
  const latRad = CAIRO_LAT * DEG2RAD;
  const decRad = declinationDeg * DEG2RAD;
  const cosH =
    (-Math.sin(angleDeg * DEG2RAD) - Math.sin(latRad) * Math.sin(decRad)) /
    (Math.cos(latRad) * Math.cos(decRad));
  const clamped = Math.max(-1, Math.min(1, cosH));
  return (Math.acos(clamped) * RAD2DEG) / 15;
}

function asrOffset(factor: number, declinationDeg: number): number {
  const latRad = CAIRO_LAT * DEG2RAD;
  const decRad = declinationDeg * DEG2RAD;
  const angle = -Math.atan(1 / (factor + Math.tan(Math.abs(latRad - decRad)))) * RAD2DEG;
  return hourAngleOffset(angle, declinationDeg);
}

function hoursToHHmm(hours: number, addMinutes = 0): string {
  const totalMinutes = Math.round(fixHour(hours) * 60) + addMinutes;
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface CairoPrayerTimes {
  // Exact Adhan times ("HH:mm")
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  // Lesson times = Adhan + 10 minutes ("HH:mm")
  after_dhuhr: string;
  after_asr: string;
  after_maghrib: string;
  after_isha: string;
  offsetHours: number;
}

/**
 * Offline Cairo prayer time calculation using the Egyptian General Authority of Survey method:
 * - Coordinates: 30.0444° N, 31.2357° E
 * - Asr: Standard (Shafi, shadow factor = 1)
 * - Sunset/Maghrib: 0.833° horizon dip
 * - Isha: 17.5° below horizon
 * - Timezone: Africa/Cairo (automatic winter UTC+2 / summer DST UTC+3)
 * - Lesson anchor times add +10 minutes after each Adhan.
 */
export function getCairoPrayerTimes(date: Date, addMinutes = 10): CairoPrayerTimes {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const tzOffset = getCairoTimezoneOffsetHours(new Date(Date.UTC(year, month - 1, day, 12, 0, 0)));

  // Evaluate sun position near solar noon in Cairo
  const jd = julianDay(year, month, day) + 0.5 - tzOffset / 24;
  const {declination, eqTimeHours} = sunPosition(jd);

  const dhuhrHours = 12 + tzOffset - CAIRO_LNG / 15 - eqTimeHours;
  const asrHours = dhuhrHours + asrOffset(1, declination);
  const maghribHours = dhuhrHours + hourAngleOffset(0.833, declination);
  const ishaHours = dhuhrHours + hourAngleOffset(17.5, declination);

  return {
    dhuhr: hoursToHHmm(dhuhrHours, 0),
    asr: hoursToHHmm(asrHours, 0),
    maghrib: hoursToHHmm(maghribHours, 0),
    isha: hoursToHHmm(ishaHours, 0),
    after_dhuhr: hoursToHHmm(dhuhrHours, addMinutes),
    after_asr: hoursToHHmm(asrHours, addMinutes),
    after_maghrib: hoursToHHmm(maghribHours, addMinutes),
    after_isha: hoursToHHmm(ishaHours, addMinutes),
    offsetHours: tzOffset,
  };
}

export function isPrayerAnchor(mode?: string): mode is PrayerSlotAnchor {
  return (
    mode === 'after_dhuhr' ||
    mode === 'after_asr' ||
    mode === 'after_maghrib' ||
    mode === 'after_isha'
  );
}

export function resolveSlotStartTime(slot: ScheduleSlot, date: Date): string {
  if (isPrayerAnchor(slot.timeMode)) {
    const times = getCairoPrayerTimes(date, 10);
    return times[slot.timeMode];
  }
  return slot.startTime;
}

export function getSlotAnchorShortLabel(slot: ScheduleSlot): string | null {
  if (isPrayerAnchor(slot.timeMode)) {
    return PRAYER_ANCHOR_MAP[slot.timeMode].shortLabel;
  }
  return null;
}
