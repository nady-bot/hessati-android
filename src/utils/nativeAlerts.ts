import {Capacitor, registerPlugin} from '@capacitor/core';
import {Directory, Encoding, Filesystem} from '@capacitor/filesystem';
import {LocalNotifications} from '@capacitor/local-notifications';
import {Share} from '@capacitor/share';
import {AppSettings, LessonGroup, SessionLog} from '../types';
import {buildOccurrencesForDate, formatTimeArabic} from './dateUtils';

export const isNative = Capacitor.isNativePlatform();

const DAYS_AHEAD = 30;
const MAX_PENDING = 400; // Android allows about 500 alarms per app

interface AlarmItem {id: number; at: number; title: string; body: string; sound: boolean; vibrate: boolean; tone: string}
type Permission = 'fullScreen' | 'overlay';

/** Native full screen alarm, source in android-src/ */
const Alarm = registerPlugin<{
  sync(options: {alarms: AlarmItem[]}): Promise<void>;
  test(options: {tone: string}): Promise<void>;
  status(): Promise<Record<Permission, boolean>>;
  openSettings(options: {kind: Permission}): Promise<void>;
}>('Alarm');

let lastCount = 0;

const CUSTOM_KEY = 'hessati_custom_tone';
export const getCustomToneName = (): string => localStorage.getItem(CUSTOM_KEY) || '';
export const clearCustomTone = (): void => localStorage.removeItem(CUSTOM_KEY);
const toneFor = (settings: AppSettings): string => (getCustomToneName() ? 'custom' : settings.soundType);

/** Copies the picked audio file into the app, where the native alarm reads it. */
export async function saveCustomTone(file: File): Promise<void> {
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  await Filesystem.writeFile({path: 'custom_tone', data: url.slice(url.indexOf(',') + 1), directory: Directory.Data});
  localStorage.setItem(CUSTOM_KEY, file.name);
}

async function prepare(): Promise<boolean> {
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
  // Remove notifications registered by the previous version
  const old = (await LocalNotifications.getPending()).notifications;
  if (old.length) await LocalNotifications.cancel({notifications: old.map(({id}) => ({id}))});
  return perm.display === 'granted';
}

async function run(groups: LessonGroup[], logs: Record<string, SessionLog>, settings: AppSettings) {
  await prepare();
  const now = new Date();
  const list: AlarmItem[] = [];
  for (let offset = 0; offset <= DAYS_AHEAD && list.length < MAX_PENDING; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    for (const occ of buildOccurrencesForDate(groups, logs, day)) {
      if (occ.status !== 'scheduled') continue;
      const before = occ.group.alertMinutesBefore || settings.defaultAlertMinutes;
      const times = [before]; // repeating every 5 minutes is handled natively
      for (const mins of times) {
        const at = new Date(occ.startDateTime.getTime() - mins * 60_000);
        if (list.length >= MAX_PENDING) break;
        let fireAt = at;
        if (at <= now) {
          // Lesson added inside its alert window: ring once, shortly, instead of never
          const key = `hessati_late_${occ.sessionKey}`;
          if (mins !== before || occ.startDateTime <= now) continue;
          const saved = Number(localStorage.getItem(key)) || now.getTime() + 15_000;
          localStorage.setItem(key, String(saved));
          if (saved <= now.getTime()) continue;
          fireAt = new Date(saved);
        }
        list.push({
          id: list.length + 1,
          at: fireAt.getTime(),
          title: `حصة ${occ.group.subject} (${occ.grade.shortName}) ${at <= now ? 'تبدأ قريباً' : `بعد ${mins} دقيقة`}`,
          body: `الساعة ${formatTimeArabic(occ.effectiveStartTime)} ${occ.group.location}`,
          sound: settings.soundEnabled,
          vibrate: settings.vibrationEnabled,
          tone: toneFor(settings),
        });
      }
    }
  }
  await Alarm.sync({alarms: list});
  lastCount = list.length;
}

let queue: Promise<void> = Promise.resolve();

/** Rebuilds all system alarms; calls are serialized so they never overlap. */
export function syncNativeAlerts(groups: LessonGroup[], logs: Record<string, SessionLog>, settings: AppSettings) {
  if (!isNative) return;
  queue = queue.then(() => run(groups, logs, settings)).catch((e) => console.error(e));
}

/** Returns the message to show. Opens the missing permission screen first, one at a time. */
export async function testAlarm(settings: AppSettings): Promise<string> {
  if (!(await prepare())) return 'فعّل إذن الإشعارات من إعدادات الهاتف';
  const status = await Alarm.status();
  const missing = (['fullScreen', 'overlay'] as const).find((k) => !status[k] && !localStorage.getItem(`hessati_asked_${k}`));
  if (missing) {
    localStorage.setItem(`hessati_asked_${missing}`, '1');
    await Alarm.openSettings({kind: missing});
    return 'فعّل الإذن لتطبيق حصتي ثم ارجع واضغط الزر مرة أخرى';
  }
  await Alarm.test({tone: toneFor(settings)});
  await queue;
  return `المنبهات المسجّلة: ${lastCount}. اقفل الشاشة، التجربة بعد دقيقة`;
}

/** Downloads do not work inside the Android WebView, so share the file instead. */
export async function shareTextFile(name: string, data: string): Promise<void> {
  const {uri} = await Filesystem.writeFile({path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8});
  await Share.share({title: name, files: [uri]}).catch(() => {});
}
