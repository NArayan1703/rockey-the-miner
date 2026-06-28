class SoundEffects {
  private ctx: AudioContext | null = null;
  public muted = false;

  private init() {
    if (!this.ctx) {
      // @ts-expect-error - Webkit Audio Context for legacy browser support
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  playJump() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'square'; // 8-bit feel
      const t = this.ctx.currentTime;
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(600, t + 0.15);

      gain.gain.setValueAtTime(0.08, t);
      gain.gain.linearRampToValueAtTime(0.01, t + 0.15);

      osc.start(t);
      osc.stop(t + 0.15);
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playMine() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'triangle';
      const t = this.ctx.currentTime;
      osc.frequency.setValueAtTime(100, t);
      osc.frequency.linearRampToValueAtTime(30, t + 0.1);

      gain.gain.setValueAtTime(0.12, t);
      gain.gain.linearRampToValueAtTime(0.01, t + 0.1);

      osc.start(t);
      osc.stop(t + 0.1);
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playCollect() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;

      const t = this.ctx.currentTime;
      
      const playTone = (freq: number, start: number, duration: number) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.06, start);
        gain.gain.linearRampToValueAtTime(0.005, start + duration);
        osc.start(start);
        osc.stop(start + duration);
      };

      playTone(523.25, t, 0.08); // C5
      playTone(659.25, t + 0.06, 0.15); // E5
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playHurt() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'sawtooth';
      const t = this.ctx.currentTime;
      osc.frequency.setValueAtTime(90, t);
      osc.frequency.linearRampToValueAtTime(10, t + 0.35);

      gain.gain.setValueAtTime(0.18, t);
      gain.gain.linearRampToValueAtTime(0.01, t + 0.35);

      osc.start(t);
      osc.stop(t + 0.35);
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playVictory() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;

      const t = this.ctx.currentTime;
      const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
      
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t + idx * 0.12);
        gain.gain.setValueAtTime(0.06, t + idx * 0.12);
        gain.gain.linearRampToValueAtTime(0.005, t + idx * 0.12 + 0.15);
        osc.start(t + idx * 0.12);
        osc.stop(t + idx * 0.12 + 0.18);
      });
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playExplosion() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      
      const t = this.ctx.currentTime;
      
      // WHITE NOISE GENERATOR
      const bufferSize = this.ctx.sampleRate * 0.4;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      
      const noiseNode = this.ctx.createBufferSource();
      noiseNode.buffer = buffer;
      
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(300, t);
      filter.frequency.exponentialRampToValueAtTime(10, t + 0.4);
      
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
      
      noiseNode.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      
      noiseNode.start(t);
      noiseNode.stop(t + 0.4);
      
      // Heavy pitch oscillator drop
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(100, t);
      osc.frequency.exponentialRampToValueAtTime(20, t + 0.35);
      
      oscGain.gain.setValueAtTime(0.15, t);
      oscGain.gain.exponentialRampToValueAtTime(0.01, t + 0.35);
      
      osc.start(t);
      osc.stop(t + 0.35);
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playFuse() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = 'square';
      osc.frequency.setValueAtTime(800, t);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.linearRampToValueAtTime(0.001, t + 0.05);
      osc.start(t);
      osc.stop(t + 0.05);
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }
}

export const sfx = new SoundEffects();
