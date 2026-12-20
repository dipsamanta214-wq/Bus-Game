// Procedural Web Audio synthesizer for Valley Coach Bus Simulator
// Features a smooth deep diesel bus hum, authentic sustained DUAL-TONE AIR HORN, tire rolling hum, soft bumps, and UI clicks.

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Diesel engine hum
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Tire roll / wind rush
  private roadFilter: BiquadFilterNode | null = null;
  private roadGain: GainNode | null = null;

  // Sustained dual-tone coach Air Horn
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornOscC: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private hornActive = false;

  private muted = false;
  private unlocked = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.48, this.ctx.currentTime, 0.04);
    }
    if (muted) this.setHorn(false);
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.48;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Noise buffer for smooth tire/road hum
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.04 * w) / 1.04;
        data[i] = Math.max(-1, Math.min(1, last * 3.2));
      }

      // Smooth warm bus diesel purr
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 160;
      engineFilter.Q.value = 1.4;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 46;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 92;

      const subMix = ctx.createGain();
      subMix.gain.value = 0.4;

      osc1.connect(engineFilter);
      osc2.connect(subMix);
      subMix.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      osc1.start();
      osc2.start();
      this.engineOsc = osc1;
      this.engineSubOsc = osc2;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      // Tire roll / ambient breeze
      const roadSrc = ctx.createBufferSource();
      roadSrc.buffer = buf;
      roadSrc.loop = true;
      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'bandpass';
      roadFilter.frequency.value = 340;
      roadFilter.Q.value = 0.9;
      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;
      roadSrc.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(master);
      roadSrc.start();
      this.roadFilter = roadFilter;
      this.roadGain = roadGain;

      // Authentic Coach Bus Dual-Tone Air Horn (C#4 / F#4 / A#4 warm brass chord interval)
      const hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'bandpass';
      hornFilter.frequency.value = 690;
      hornFilter.Q.value = 0.85;

      const hornGain = ctx.createGain();
      hornGain.gain.value = 0;

      const hA = ctx.createOscillator();
      hA.type = 'sawtooth';
      hA.frequency.value = 261.63; // C4

      const hB = ctx.createOscillator();
      hB.type = 'sawtooth';
      hB.frequency.value = 329.63; // E4

      const hC = ctx.createOscillator();
      hC.type = 'square';
      hC.frequency.value = 196.0; // G3 low body punch
      const cMix = ctx.createGain();
      cMix.gain.value = 0.24;

      hA.connect(hornFilter);
      hB.connect(hornFilter);
      hC.connect(cMix);
      cMix.connect(hornFilter);
      hornFilter.connect(hornGain);
      hornGain.connect(master);

      hA.start();
      hB.start();
      hC.start();

      this.hornOscA = hA;
      this.hornOscB = hB;
      this.hornOscC = hC;
      this.hornGain = hornGain;

      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  public setHorn(active: boolean): void {
    if (this.hornActive === active) return;
    this.hornActive = active;
    if (!this.ctx || !this.hornGain) return;
    const now = this.ctx.currentTime;
    if (active && !this.muted) {
      // Crisp air-pressure attack & subtle pitch lift like a real bus air horn
      this.hornOscA?.frequency.setValueAtTime(256, now);
      this.hornOscA?.frequency.linearRampToValueAtTime(261.63, now + 0.045);
      this.hornOscB?.frequency.setValueAtTime(322, now);
      this.hornOscB?.frequency.linearRampToValueAtTime(329.63, now + 0.045);
      this.hornGain.gain.cancelScheduledValues(now);
      this.hornGain.gain.setTargetAtTime(0.42, now, 0.025);
    } else {
      this.hornGain.gain.cancelScheduledValues(now);
      this.hornGain.gain.setTargetAtTime(0, now, 0.055);
    }
  }

  public updateContinuous(active: boolean, speedNorm: number, braking: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.engineFilter) return;
    const now = this.ctx.currentTime;

    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.roadGain?.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const baseFreq = 44 + speedNorm * 62;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.07);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.07);
    this.engineFilter.frequency.setTargetAtTime(140 + speedNorm * 320, now, 0.07);
    this.engineGain.gain.setTargetAtTime(0.055 + speedNorm * 0.065, now, 0.08);

    if (this.roadGain && this.roadFilter) {
      this.roadFilter.frequency.setTargetAtTime(280 + speedNorm * 620 + (braking ? 180 : 0), now, 0.06);
      this.roadGain.gain.setTargetAtTime(speedNorm * 0.14 + (braking ? 0.05 : 0), now, 0.06);
    }
  }

  public playBump(intensity = 0.6): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const amp = Math.max(0.15, Math.min(1, intensity));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 + amp * 50, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    gain.gain.setValueAtTime(0.28 * amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playSoftClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.05);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playPickupChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25]; // C5 -> E5 friendly bus stop chime
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playPayoutFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6 rewarding fare earned!
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.hornOscA?.stop();
      this.hornOscB?.stop();
      this.hornOscC?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
  }
}
