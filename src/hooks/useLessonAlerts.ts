import {useCallback, useEffect, useRef, useState} from 'react';
import {ActiveAlert, AppSettings, LessonGroup, ResolvedOccurrence, SessionLog} from '../types';
import {playContinuousAlertBurst, stopAlertSound} from '../utils/audio';
import {buildOccurrencesForDate, formatTimeArabic} from '../utils/dateUtils';
import {getSlotAnchorShortLabel} from '../utils/prayerTimes';
import {loadDismissedAlerts, saveDismissedAlerts} from '../utils/storage';

const RING_DURATION_SECONDS = 30;
const REPEAT_INTERVAL_SECONDS = 5 * 60; // 5 minutes

export interface AlertRingState {
  isRinging: boolean;
  ringSecondsLeft: number;
  nextRepeatSecondsLeft: number | null;
}

async function sendSystemNotification(occurrence: ResolvedOccurrence, minutesRemaining: number) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const studentNames =
    occurrence.group.students.length > 0
      ? occurrence.group.students.map((s) => s.name).join('، ')
      : 'لا يوجد طلاب مضافون';

  const title = `حصة ${occurrence.group.subject} (${occurrence.grade.shortName}) ${
    minutesRemaining <= 0 ? 'تبدأ الآن' : `خلال ${minutesRemaining} دقيقة`
  }`;
  const anchorLabel = getSlotAnchorShortLabel(occurrence.slot);
  const body = `الموعد: ${formatTimeArabic(occurrence.effectiveStartTime)}${
    anchorLabel ? ` (${anchorLabel})` : ''
  } · ${occurrence.group.location || 'بدون مكان محدد'}\nالطلاب (${
    occurrence.group.students.length
  }): ${studentNames}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: occurrence.sessionKey,
          requireInteraction: true,
        });
        return;
      }
    }
    new Notification(title, {body, icon: '/pwa-192x192.png', tag: occurrence.sessionKey});
  } catch {
    // Fallback ignored silently if blocked
  }
}

export function useLessonAlerts(
  groups: LessonGroup[],
  logs: Record<string, SessionLog>,
  settings: AppSettings
) {
  const [activeAlert, setActiveAlert] = useState<ActiveAlert | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [ringState, setRingState] = useState<AlertRingState>({
    isRinging: false,
    ringSecondsLeft: 0,
    nextRepeatSecondsLeft: null,
  });

  const dismissedRef = useRef<Record<string, number>>(loadDismissedAlerts());
  const snoozeRef = useRef<Record<string, number>>({});
  const notifiedKeyRef = useRef<Set<string>>(new Set());
  const repeatCountdownTimerRef = useRef<number | null>(null);
  const repeatCycleKeyRef = useRef<string | null>(null);

  const clearRepeatTimers = useCallback(() => {
    if (repeatCountdownTimerRef.current !== null) {
      window.clearInterval(repeatCountdownTimerRef.current);
      repeatCountdownTimerRef.current = null;
    }
  }, []);

  const stopAllAlertAudio = useCallback(() => {
    clearRepeatTimers();
    stopAlertSound();
    setRingState({isRinging: false, ringSecondsLeft: 0, nextRepeatSecondsLeft: null});
  }, [clearRepeatTimers]);

  const startRingBurstRef = useRef<() => void>(() => {});

  const startRingBurst = useCallback(() => {
    if (!settings.soundEnabled && !settings.vibrationEnabled) {
      setRingState({isRinging: false, ringSecondsLeft: 0, nextRepeatSecondsLeft: null});
      return;
    }
    clearRepeatTimers();
    setRingState({
      isRinging: true,
      ringSecondsLeft: RING_DURATION_SECONDS,
      nextRepeatSecondsLeft: null,
    });

    playContinuousAlertBurst({
      soundType: settings.soundType,
      durationSeconds: RING_DURATION_SECONDS,
      soundEnabled: settings.soundEnabled,
      vibrationEnabled: settings.vibrationEnabled,
      onTick: (left) => {
        setRingState((prev) => ({...prev, isRinging: left > 0, ringSecondsLeft: left}));
      },
      onEnd: () => {
        if (!settings.repeatAlert) {
          setRingState({isRinging: false, ringSecondsLeft: 0, nextRepeatSecondsLeft: null});
          return;
        }
        // Start 5-minute countdown before repeating another 30-second continuous burst
        const nextAt = Date.now() + REPEAT_INTERVAL_SECONDS * 1000;
        setRingState({
          isRinging: false,
          ringSecondsLeft: 0,
          nextRepeatSecondsLeft: REPEAT_INTERVAL_SECONDS,
        });
        clearRepeatTimers();
        repeatCountdownTimerRef.current = window.setInterval(() => {
          const remaining = Math.max(0, Math.ceil((nextAt - Date.now()) / 1000));
          if (remaining <= 0) {
            clearRepeatTimers();
            startRingBurstRef.current();
          } else {
            setRingState({
              isRinging: false,
              ringSecondsLeft: 0,
              nextRepeatSecondsLeft: remaining,
            });
          }
        }, 1000);
      },
    });
  }, [clearRepeatTimers, settings.repeatAlert, settings.soundEnabled, settings.soundType, settings.vibrationEnabled]);

  useEffect(() => {
    startRingBurstRef.current = startRingBurst;
  }, [startRingBurst]);

  // Start the 30s burst cycle whenever a new alert becomes active
  const activeKey = activeAlert
    ? `${activeAlert.occurrence.sessionKey}:${activeAlert.isTest ? 'test' : 'real'}`
    : null;

  useEffect(() => {
    if (!activeKey) {
      repeatCycleKeyRef.current = null;
      stopAllAlertAudio();
      return;
    }
    if (repeatCycleKeyRef.current !== activeKey) {
      repeatCycleKeyRef.current = activeKey;
      startRingBurst();
    }
    return () => {
      // Stop sound only when unmounting completely or activeKey changes to null
    };
  }, [activeKey, startRingBurst, stopAllAlertAudio]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllAlertAudio();
    };
  }, [stopAllAlertAudio]);

  const checkUpcomingAlerts = useCallback(() => {
    const now = new Date();
    setNowTick(now);

    const todayOccs = buildOccurrencesForDate(groups, logs, now);
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const candidates = [...todayOccs, ...buildOccurrencesForDate(groups, logs, tomorrow)];

    let found: ActiveAlert | null = null;
    for (const occ of candidates) {
      if (occ.status === 'cancelled' || occ.status === 'completed' || occ.status === 'postponed') {
        continue;
      }
      const diffMs = occ.startDateTime.getTime() - now.getTime();
      const diffMinutes = Math.ceil(diffMs / 60_000);
      const alertWindow = occ.group.alertMinutesBefore || settings.defaultAlertMinutes;

      if (diffMinutes <= alertWindow && diffMinutes >= -5) {
        if (dismissedRef.current[occ.sessionKey]) continue;
        const snoozeUntil = snoozeRef.current[occ.sessionKey];
        if (snoozeUntil && now.getTime() < snoozeUntil) continue;

        found = {occurrence: occ, minutesRemaining: Math.max(0, diffMinutes)};
        break;
      }
    }

    if (found) {
      const key = found.occurrence.sessionKey;
      const isNew = !notifiedKeyRef.current.has(key);
      setActiveAlert((prev) => {
        if (prev?.isTest) return prev;
        if (prev?.occurrence.sessionKey === key) {
          return {...prev, minutesRemaining: found!.minutesRemaining, occurrence: found!.occurrence};
        }
        return found;
      });
      if (isNew) {
        notifiedKeyRef.current.add(key);
        if (settings.browserNotificationsEnabled) {
          void sendSystemNotification(found.occurrence, found.minutesRemaining);
        }
      }
    } else {
      setActiveAlert((prev) => (prev?.isTest ? prev : null));
    }
  }, [groups, logs, settings.browserNotificationsEnabled, settings.defaultAlertMinutes]);

  useEffect(() => {
    checkUpcomingAlerts();
    const interval = window.setInterval(checkUpcomingAlerts, 10_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkUpcomingAlerts();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [checkUpcomingAlerts]);

  const dismissAlert = useCallback(
    (sessionKey?: string, isTest?: boolean) => {
      stopAllAlertAudio();
      if (!isTest && sessionKey) {
        dismissedRef.current[sessionKey] = Date.now();
        saveDismissedAlerts(dismissedRef.current);
      }
      setActiveAlert(null);
    },
    [stopAllAlertAudio]
  );

  const snoozeAlert = useCallback(
    (sessionKey: string, minutes = 5, isTest?: boolean) => {
      stopAllAlertAudio();
      if (!isTest) {
        snoozeRef.current[sessionKey] = Date.now() + minutes * 60_000;
        notifiedKeyRef.current.delete(sessionKey);
      }
      setActiveAlert(null);
    },
    [stopAllAlertAudio]
  );

  const triggerTestAlert = useCallback(
    (sampleOccurrence: ResolvedOccurrence) => {
      const testAlert: ActiveAlert = {
        occurrence: sampleOccurrence,
        minutesRemaining: settings.defaultAlertMinutes || 15,
        isTest: true,
      };
      repeatCycleKeyRef.current = null;
      setActiveAlert(testAlert);
    },
    [settings.defaultAlertMinutes]
  );

  return {
    activeAlert,
    ringState,
    nowTick,
    dismissAlert,
    snoozeAlert,
    triggerTestAlert,
    restartRing: startRingBurst,
  };
}
