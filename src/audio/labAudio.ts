/**
 * Zero-dependency Web Audio synthesizer for EsterLab AR.
 * Generates soft pouring, sizzling/boiling, bubbling, and reaction-complete chimes.
 */
export class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private boilGain: GainNode | null = null;
  private boilFilter: BiquadFilterNode | null = null;
  private enabled = true;
  private lastBubbleAt = 0;

  setEnabled(value: boolean) {
    this.enabled = value;
    if (!value && this.boilGain && this.ctx) {
      this.boilGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  unlock() {
    if (!this.enabled) return;
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.setupBoilLoop(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay restriction ignored until next user gesture
      });
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupBoilLoop(ctx: AudioContext) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.boilFilter = filter;
    this.boilGain = gain;
  }

  playPour(durationSec = 0.55) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1180, now + durationSec * 0.65);
    filter.frequency.exponentialRampToValueAtTime(760, now + durationSec);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + durationSec + 0.04);
  }

  playStir() {
    if (!this.enabled || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.35);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.4);
  }

  updateAmbient(temperatureC: number, bubbleIntensity: number, volumeMl: number) {
    if (!this.ctx || !this.boilGain || !this.boilFilter || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (!this.enabled || volumeMl <= 0) {
      this.boilGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    const heatFactor = temperatureC >= 52 ? Math.min(1, (temperatureC - 52) / 30) : 0;
    const targetGain = heatFactor * 0.038 + bubbleIntensity * 0.012;
    this.boilGain.gain.setTargetAtTime(Math.min(0.055, targetGain), now, 0.15);
    this.boilFilter.frequency.setTargetAtTime(900 + heatFactor * 1400, now, 0.2);

    // Subtle procedural popping bubble pings
    const popChance = Math.max(heatFactor * 0.65, bubbleIntensity * 0.5);
    const minIntervalMs = 180 + (1 - popChance) * 420;
    const nowMs = performance.now();
    if (popChance > 0.22 && nowMs - this.lastBubbleAt > minIntervalMs) {
      this.lastBubbleAt = nowMs;
      this.playBubblePop(popChance);
    }
  }

  private playBubblePop(intensity: number) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const base = 360 + Math.random() * 280;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.07);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.014 * intensity, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playCompleteChime() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99]; // C5 E5 G5 soft major triad
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.linearRampToValueAtTime(0.055, now + idx * 0.09 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.5);
    });
  }

  playSuccessPing() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(698.46, now);
    osc.frequency.setValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {
        // ignore close error
      });
      this.ctx = null;
      this.boilGain = null;
      this.boilFilter = null;
    }
  }
}
