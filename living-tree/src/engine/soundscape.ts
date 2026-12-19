import { SCENE_MOODS } from "@/config/lacquer";
import type { SceneMoodId } from "@/types/lacquer";

/**
 * Pure Web Audio API solemn temple-chime & distant mountain waterfall ambience.
 */
export class LacquerSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = false;

  public setEnabled(next: boolean, mood: SceneMoodId): boolean {
    this.enabled = next;
    if (!next) {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3);
      }
      return false;
    }

    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) {
        this.enabled = false;
        return false;
      }

      const ctx = new AudioCtor();
      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);

      // Soft distant waterfall pink-filtered wash
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + white * 0.03;
        b1 = 0.984 * b1 + white * 0.032;
        b2 = 0.945 * b2 + white * 0.045;
        data[i] = (b0 + b1 + b2) * 0.38;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 520;

      const waterGain = ctx.createGain();
      waterGain.gain.value = 0.08;

      noise.connect(filter);
      filter.connect(waterGain);
      waterGain.connect(master);
      noise.start();

      this.ctx = ctx;
      this.masterGain = master;
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.45);
      this.playTempleBell(mood);
    }

    return true;
  }

  public playTempleBell(mood: SceneMoodId): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const baseHz = SCENE_MOODS[mood].chimeBaseHz;

    const partials = [
      { ratio: 0.5, gain: 0.13, decay: 4.0 },
      { ratio: 1.0, gain: 0.1, decay: 3.4 },
      { ratio: 1.5, gain: 0.05, decay: 2.6 },
      { ratio: 2.0, gain: 0.035, decay: 2.1 },
    ];

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseHz * p.ratio, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(p.gain, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.1);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
