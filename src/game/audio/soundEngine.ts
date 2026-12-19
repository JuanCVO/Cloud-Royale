type SfxType =
  | 'step'
  | 'interact'
  | 'correct'
  | 'wrong'
  | 'lambda_strike'
  | 'logic_burst'
  | 'shield'
  | 'dash'
  | 'hit'
  | 'kill'
  | 'heal'
  | 'crystal'
  | 'portal'
  | 'storm_warn'
  | 'victory';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private volume = 0.5;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public play(type: SfxType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.volume * 0.24;

    const tone = (
      freqStart: number,
      freqEnd: number,
      dur: number,
      wave: OscillatorType = 'sine',
      delay = 0,
      gainScale = 1
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      const t0 = now + delay;
      osc.frequency.setValueAtTime(freqStart, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(master * gainScale, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    };

    const jitter = 0.94 + Math.random() * 0.12;

    switch (type) {
      case 'step':
        tone(126 * jitter, 48, 0.115, 'sine', 0, 0.38);
        tone(320 * jitter, 104, 0.055, 'triangle', 0.018, 0.07);
        break;
      case 'interact':
        tone(520, 780, 0.1, 'triangle', 0, 0.7);
        break;
      case 'correct':
        tone(523, 523, 0.11, 'triangle', 0, 0.8);
        tone(659, 659, 0.11, 'triangle', 0.08, 0.8);
        tone(784, 1046, 0.2, 'sine', 0.16, 0.9);
        break;
      case 'wrong':
        tone(280, 170, 0.18, 'sawtooth', 0, 0.6);
        tone(170, 115, 0.22, 'sawtooth', 0.14, 0.55);
        break;
      case 'lambda_strike':
        tone(880 * jitter, 240 * jitter, 0.12, 'sawtooth', 0, 0.55);
        break;
      case 'logic_burst':
        tone(420 * jitter, 95, 0.28, 'sawtooth', 0, 0.9);
        tone(960 * jitter, 320, 0.18, 'triangle', 0.03, 0.7);
        break;
      case 'shield':
        tone(300, 620, 0.22, 'sine', 0, 0.8);
        tone(450, 900, 0.22, 'triangle', 0.05, 0.5);
        break;
      case 'dash':
        tone(640, 180, 0.14, 'triangle', 0, 0.65);
        break;
      case 'hit':
        tone(190 * jitter, 75, 0.12, 'square', 0, 0.6);
        break;
      case 'kill':
        tone(320, 90, 0.3, 'sawtooth', 0, 0.9);
        tone(660, 880, 0.18, 'triangle', 0.1, 0.75);
        break;
      case 'heal':
        tone(440, 660, 0.16, 'sine', 0, 0.7);
        tone(660, 880, 0.2, 'sine', 0.1, 0.65);
        break;
      case 'crystal':
        tone(820 * jitter, 1240 * jitter, 0.14, 'sine', 0, 0.6);
        break;
      case 'portal':
        tone(240, 920, 0.26, 'sine', 0, 0.75);
        break;
      case 'storm_warn':
        tone(440, 390, 0.16, 'square', 0, 0.45);
        tone(440, 390, 0.16, 'square', 0.22, 0.45);
        break;
      case 'victory':
        tone(523, 523, 0.14, 'triangle', 0, 0.85);
        tone(659, 659, 0.14, 'triangle', 0.12, 0.85);
        tone(784, 784, 0.16, 'triangle', 0.24, 0.85);
        tone(1046, 1046, 0.36, 'sine', 0.38, 1.0);
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
