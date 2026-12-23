// Procedural Web Audio API sound synthesizer for realistic wooden chess acoustics.
// Zero external MP3 dependencies.

class ChessSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.2);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playWoodImpact(time: number, intensity: number, pitchScale = 1) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;

    // 1. Resonant woody body knock (short bandpass noise burst)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520 * pitchScale, time);
    filter.frequency.exponentialRampToValueAtTime(240 * pitchScale, time + 0.055);
    filter.Q.setValueAtTime(4.2, time);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, time);
    nGain.gain.linearRampToValueAtTime(0.55 * intensity, time + 0.002);
    nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(time);
    noise.stop(time + 0.075);

    // 2. Crisp contact transient (higher woody click)
    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(980 * pitchScale, time);
    click.frequency.exponentialRampToValueAtTime(190 * pitchScale, time + 0.028);

    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.0001, time);
    cGain.gain.linearRampToValueAtTime(0.28 * intensity, time + 0.0015);
    cGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);

    click.connect(cGain);
    cGain.connect(ctx.destination);
    click.start(time);
    click.stop(time + 0.038);

    // 3. Low table resonance thud
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(165 * pitchScale, time);
    body.frequency.exponentialRampToValueAtTime(72 * pitchScale, time + 0.09);

    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.0001, time);
    bGain.gain.linearRampToValueAtTime(0.32 * intensity, time + 0.004);
    bGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);

    body.connect(bGain);
    bGain.connect(ctx.destination);
    body.start(time);
    body.stop(time + 0.12);
  }

  public playMove() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    this.playWoodImpact(now, 0.72, jitter);
  }

  public playCapture() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavier low wooden thud + secondary clack
    this.playWoodImpact(now, 1.05, 0.78);
    this.playWoodImpact(now + 0.038, 0.55, 1.18);
  }

  public playCastle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Double wooden clack (King then Rook)
    this.playWoodImpact(now, 0.76, 0.92);
    this.playWoodImpact(now + 0.125, 0.72, 1.1);
  }

  public playSelect() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.03);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playChatPing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(987.77, now + 0.06);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCheck() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Subtle crisp champagne-brass chime
    const freqs = [587.33, 880]; // D5 -> A5
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.055 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.45);
    });
  }

  public playGameOver() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Warm noble chord cadence
    const notes = [293.66, 369.99, 440, 587.33]; // D major
    notes.forEach((freq, i) => {
      const start = now + i * 0.075;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.0);
    });
  }
}

export const soundEngine = new ChessSoundEngine();
