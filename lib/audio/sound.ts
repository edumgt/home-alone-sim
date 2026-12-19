class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    slideTo?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, slideTo),
        now + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playStep() {
    const pitch = 135 + (Math.random() - 0.5) * 24;
    this.tone(pitch, 0.05, 'triangle', 0.03, 0, pitch * 0.7);
  }

  playSit() {
    this.tone(330, 0.12, 'sine', 0.06, 0, 440);
    this.tone(440, 0.14, 'triangle', 0.04, 0.07);
  }

  playTvToggle(on: boolean) {
    if (on) {
      this.tone(440, 0.07, 'square', 0.035, 0);
      this.tone(660, 0.1, 'sine', 0.05, 0.06);
    } else {
      this.tone(360, 0.09, 'sine', 0.04, 0, 180);
    }
  }

  playTroubleAlert() {
    this.tone(587.33, 0.11, 'triangle', 0.07, 0);
    this.tone(440, 0.16, 'triangle', 0.07, 0.11);
  }

  playFixTick(progress: number) {
    const base = 340 + progress * 260;
    this.tone(base, 0.06, 'sine', 0.04);
  }

  playReward() {
    this.tone(523.25, 0.11, 'sine', 0.07, 0);
    this.tone(659.25, 0.11, 'sine', 0.07, 0.08);
    this.tone(783.99, 0.14, 'sine', 0.08, 0.16);
    this.tone(1046.5, 0.22, 'triangle', 0.07, 0.24);
  }

  playPlace() {
    this.tone(190, 0.08, 'triangle', 0.07, 0, 110);
    this.tone(380, 0.06, 'sine', 0.04, 0.03);
  }

  playUpgrade() {
    this.tone(440, 0.1, 'triangle', 0.07, 0);
    this.tone(554.37, 0.1, 'triangle', 0.07, 0.08);
    this.tone(659.25, 0.12, 'triangle', 0.07, 0.16);
    this.tone(880, 0.25, 'sine', 0.09, 0.24);
  }

  playMoveHouse() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.24, 'triangle', 0.075, idx * 0.09);
    });
  }

  playError() {
    this.tone(210, 0.12, 'sawtooth', 0.035, 0, 150);
  }

  playDisasterAlert() {
    this.tone(660, 0.12, 'sawtooth', 0.045, 0, 520);
    this.tone(520, 0.16, 'sawtooth', 0.045, 0.14, 420);
  }

  playThunder() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Short filtered noise rumble for procedural thunder
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.75);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, 1.5);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + 0.7);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.75);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  playRepairHit(progress: number) {
    const freq = 230 + progress * 160;
    this.tone(freq, 0.065, 'square', 0.045, 0, freq * 0.65);
    this.tone(freq * 1.5, 0.04, 'triangle', 0.03, 0.02);
  }

  playRepairComplete() {
    this.tone(440, 0.1, 'triangle', 0.065, 0);
    this.tone(587.33, 0.12, 'triangle', 0.07, 0.08);
    this.tone(880, 0.2, 'sine', 0.08, 0.17);
  }

  playWorkoutRep(progress: number) {
    const base = 280 + progress * 180;
    this.tone(base, 0.06, 'sine', 0.045, 0, base * 1.15);
  }

  playWorkoutComplete(leveledUp: boolean) {
    this.tone(523.25, 0.09, 'triangle', 0.07, 0);
    this.tone(659.25, 0.1, 'triangle', 0.07, 0.07);
    this.tone(783.99, 0.12, 'sine', 0.08, 0.14);
    if (leveledUp) {
      this.tone(1046.5, 0.18, 'triangle', 0.085, 0.22);
      this.tone(1318.5, 0.26, 'sine', 0.09, 0.31);
    }
  }
}

export const soundManager = new SoundManager();
