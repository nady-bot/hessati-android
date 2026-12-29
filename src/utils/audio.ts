import {SoundType} from '../types';

let sharedAudioCtx: AudioContext | null = null;
let activeBurstInterval: number | null = null;
let activeTickInterval: number | null = null;
let activeStopTimeout: number | null = null;
let activeOscillators: Set<OscillatorNode> = new Set();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAudio(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
    return true;
  } catch {
    return false;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakVolume = 0.28
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakVolume, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  activeOscillators.add(osc);
  osc.onended = () => {
    activeOscillators.delete(osc);
  };

  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function getPatternIntervalMs(soundType: SoundType): number {
  switch (soundType) {
    case 'chime':
      return 1250;
    case 'bell':
      return 1350;
    case 'gentle':
      return 1200;
    case 'alarm':
      return 1250;
  }
}

export function playAlertSound(soundType: SoundType): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (soundType) {
      case 'chime':
        playTone(ctx, 523.25, 0.0, 0.35, 'triangle', 0.26); // C5
        playTone(ctx, 659.25, 0.18, 0.4, 'triangle', 0.28); // E5
        playTone(ctx, 783.99, 0.36, 0.65, 'sine', 0.32); // G5
        break;
      case 'bell':
        playTone(ctx, 880, 0.0, 0.55, 'sine', 0.3);
        playTone(ctx, 1760, 0.0, 0.35, 'sine', 0.12);
        playTone(ctx, 880, 0.52, 0.65, 'sine', 0.32);
        playTone(ctx, 1760, 0.52, 0.4, 'sine', 0.12);
        break;
      case 'gentle':
        playTone(ctx, 440, 0.0, 0.45, 'sine', 0.22);
        playTone(ctx, 554.37, 0.3, 0.6, 'sine', 0.24);
        break;
      case 'alarm':
        for (let i = 0; i < 3; i++) {
          const offset = i * 0.38;
          playTone(ctx, 987.77, offset, 0.16, 'square', 0.14);
          playTone(ctx, 1174.66, offset + 0.16, 0.16, 'square', 0.14);
        }
        break;
    }
  } catch {
    // Audio playback blocked before user interaction
  }
}

export function stopVibration(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

export function triggerVibration(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([320, 160, 320, 160, 420]);
    } catch {
      // Vibration unavailable
    }
  }
}

export function stopAlertSound(): void {
  if (activeBurstInterval !== null) {
    window.clearInterval(activeBurstInterval);
    activeBurstInterval = null;
  }
  if (activeTickInterval !== null) {
    window.clearInterval(activeTickInterval);
    activeTickInterval = null;
  }
  if (activeStopTimeout !== null) {
    window.clearTimeout(activeStopTimeout);
    activeStopTimeout = null;
  }
  for (const osc of activeOscillators) {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // Oscillator already ended
    }
  }
  activeOscillators.clear();
  stopVibration();
}

export function playContinuousAlertBurst(options: {
  soundType: SoundType;
  durationSeconds?: number;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  onTick?: (secondsLeft: number) => void;
  onEnd?: () => void;
}): () => void {
  const {
    soundType,
    durationSeconds = 30,
    soundEnabled,
    vibrationEnabled,
    onTick,
    onEnd,
  } = options;

  stopAlertSound();

  const endAt = Date.now() + durationSeconds * 1000;
  onTick?.(durationSeconds);

  const playCycle = () => {
    if (soundEnabled) playAlertSound(soundType);
    if (vibrationEnabled) triggerVibration();
  };

  playCycle();
  const intervalMs = getPatternIntervalMs(soundType);
  activeBurstInterval = window.setInterval(playCycle, intervalMs);

  activeTickInterval = window.setInterval(() => {
    const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    onTick?.(left);
  }, 1000);

  activeStopTimeout = window.setTimeout(() => {
    stopAlertSound();
    onTick?.(0);
    onEnd?.();
  }, durationSeconds * 1000);

  return () => stopAlertSound();
}
