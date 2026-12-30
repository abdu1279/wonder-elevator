import { saveManager } from '../state/saveManager';

// Cheerful pentatonic marimba melody (Hz, beats) for offline background music
const MELODY_NOTES: Array<[number, number]> = [
  [523.25, 1], // C5
  [659.25, 1], // E5
  [783.99, 1], // G5
  [659.25, 1], // E5
  [880.0, 1.5], // A5
  [783.99, 0.5], // G5
  [659.25, 2], // E5
  [587.33, 1], // D5
  [659.25, 1], // E5
  [783.99, 1], // G5
  [523.25, 1], // C5
  [587.33, 1.5], // D5
  [523.25, 0.5], // C5
  [392.0, 2], // G4
];

const BASS_NOTES: number[] = [261.63, 196.0, 220.0, 196.0, 174.61, 196.0, 261.63];

class SoundFX {
  private ctx: AudioContext | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private melodyIdx = 0;
  private bassIdx = 0;
  private musicPlaying = false;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureSfxContext(): AudioContext | null {
    if (!saveManager.get().settings.sound) return null;
    return this.getAudioContext();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    endFreq?: number,
    delay = 0,
    isMusic = false,
  ): void {
    const ctx = isMusic
      ? saveManager.get().settings.music
        ? this.getAudioContext()
        : null
      : this.ensureSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public startMusic(): void {
    if (!saveManager.get().settings.music) {
      this.stopMusic();
      return;
    }
    if (this.musicPlaying) return;
    if (typeof window === 'undefined') return;
    this.musicPlaying = true;

    const stepMs = 360;
    this.musicTimer = setInterval(() => {
      if (!saveManager.get().settings.music) {
        this.stopMusic();
        return;
      }
      const [freq, beats] = MELODY_NOTES[this.melodyIdx % MELODY_NOTES.length];
      this.playTone(freq, Math.min(0.45, beats * 0.24), 'triangle', 0.042, undefined, 0, true);
      if (this.melodyIdx % 2 === 0) {
        const bass = BASS_NOTES[this.bassIdx % BASS_NOTES.length];
        this.playTone(bass, 0.34, 'sine', 0.036, undefined, 0, true);
        this.bassIdx++;
      }
      this.melodyIdx++;
    }, stepMs);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public syncMusicWithSettings(): void {
    if (saveManager.get().settings.music) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
  }

  public isMusicActive(): boolean {
    return this.musicPlaying;
  }

  public click(): void {
    this.syncMusicWithSettings();
    this.playTone(540, 0.06, 'triangle', 0.1, 720);
  }

  public bellDing(): void {
    this.playTone(1046.5, 0.28, 'sine', 0.14);
    this.playTone(1567.98, 0.35, 'sine', 0.09, undefined, 0.04);
  }

  public doorSlide(opening: boolean): void {
    this.playTone(opening ? 240 : 320, 0.16, 'sine', 0.06, opening ? 360 : 210);
  }

  public boardPop(): void {
    this.playTone(440, 0.08, 'triangle', 0.1, 620);
  }

  public coinDelivered(combo: number): void {
    const base = 587.33 * Math.pow(1.06, Math.min(combo, 5));
    this.playTone(base, 0.12, 'triangle', 0.14);
    this.playTone(base * 1.25, 0.18, 'triangle', 0.14, undefined, 0.07);
  }

  public warningAlert(): void {
    this.playTone(660, 0.14, 'square', 0.06);
    this.playTone(880, 0.18, 'square', 0.06, undefined, 0.16);
  }

  public pauseToggle(paused: boolean): void {
    this.playTone(paused ? 520 : 380, 0.1, 'triangle', 0.1, paused ? 340 : 560);
  }

  public achievementFanfare(): void {
    this.playTone(523.25, 0.12, 'triangle', 0.13, undefined, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.13, undefined, 0.09);
    this.playTone(783.99, 0.14, 'triangle', 0.13, undefined, 0.18);
    this.playTone(1046.5, 0.28, 'sine', 0.15, undefined, 0.27);
  }

  public gameOverJingle(): void {
    this.playTone(440, 0.18, 'triangle', 0.12, 392, 0);
    this.playTone(349.23, 0.18, 'triangle', 0.12, 311, 0.18);
    this.playTone(261.63, 0.36, 'sawtooth', 0.08, 196, 0.36);
  }

  public strikeAlarm(isLastStrike: boolean): void {
    this.playTone(220, 0.22, 'sawtooth', 0.1, 160);
    if (isLastStrike) {
      this.playTone(190, 0.32, 'sawtooth', 0.12, 110, 0.16);
    }
  }
}

export const soundFX = new SoundFX();
