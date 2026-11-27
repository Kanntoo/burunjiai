class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playTone(freq: number, duration = 0.08, type: OscillatorType = 'sine', volume = 0.06, slideTo?: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playPostPop() {
    this.playTone(420, 0.07, 'triangle', 0.06, 680);
  }

  public playViralChime() {
    this.playTone(523.25, 0.09, 'sine', 0.06);
    setTimeout(() => this.playTone(659.25, 0.1, 'sine', 0.06), 65);
    setTimeout(() => this.playTone(783.99, 0.14, 'sine', 0.06), 130);
  }

  public playDramaAlert() {
    this.playTone(260, 0.12, 'sawtooth', 0.04, 180);
  }

  public playMessageBlip() {
    this.playTone(580, 0.06, 'sine', 0.05, 720);
  }

  public playDayTransition() {
    this.playTone(392, 0.12, 'triangle', 0.05);
    setTimeout(() => this.playTone(523.25, 0.18, 'triangle', 0.05), 90);
  }
}

export const sound = new SoundEngine();
