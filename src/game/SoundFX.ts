import { saveManager } from '../state/saveManager';

class SoundFX {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (!saveManager.get().settings.sound) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    endFreq?: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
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

  public click(): void {
    this.playTone(540, 0.06, 'triangle', 0.1, 720);
  }

  public bellDing(): void {
    this.playTone(1046.5, 0.28, 'sine', 0.14);
    this.playTone(1567.98, 0.35, 'sine', 0.09, undefined, 0.04);
  }

  public doorSlide(opening: boolean): void {
    this.playTone(opening ? 240 : 320, 0.16, 'sine', 0.06, opening ? 360 : 210);
  }

  public coinDelivered(combo: number): void {
    const base = 587.33 * Math.pow(1.06, Math.min(combo, 5));
    this.playTone(base, 0.12, 'triangle', 0.14);
    this.playTone(base * 1.25, 0.18, 'triangle', 0.14, undefined, 0.07);
  }

  public strikeAlarm(isLastStrike: boolean): void {
    this.playTone(220, 0.22, 'sawtooth', 0.1, 160);
    if (isLastStrike) {
      this.playTone(190, 0.32, 'sawtooth', 0.12, 110, 0.16);
    }
  }
}

export const soundFX = new SoundFX();
