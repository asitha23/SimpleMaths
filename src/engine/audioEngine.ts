import { MathQuestion, OPERATION_META } from '../types/math';

class AudioEngine {
  private ctx: AudioContext | null = null;
  public soundEnabled = true;
  public ttsEnabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.soundEnabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.16,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playTap(): void {
    this.playTone(540, 0.06, 'triangle', 0.1);
  }

  public playCountPop(step: number): void {
    // Cheerful C-major pentatonic scale ascending with each crystal
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    const idx = Math.min(scale.length - 1, (step - 1) % scale.length);
    const octaveBoost = step > scale.length ? 1.12 : 1;
    this.playTone(scale[idx] * octaveBoost, 0.18, 'sine', 0.14);
  }

  public playCorrect(): void {
    this.playTone(523.25, 0.16, 'triangle', 0.16, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.16, 0.09);
    this.playTone(783.99, 0.22, 'triangle', 0.18, 0.18);
    this.playTone(1046.5, 0.34, 'sine', 0.18, 0.27);
  }

  public playWrong(): void {
    // Soft, gentle descending bubble tone (never harsh for kids)
    this.playTone(340, 0.18, 'sine', 0.14, 0);
    this.playTone(260, 0.26, 'sine', 0.14, 0.14);
  }

  public playUnlockFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, i) => {
      this.playTone(n, 0.28, 'triangle', 0.17, i * 0.09);
    });
  }

  public speak(text: string): void {
    if (!this.ttsEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 0.94;
      utter.pitch = 1.12;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore TTS failures in restricted environments
    }
  }

  public speakEquation(question: MathQuestion, withAnswer: boolean): void {
    const opWord = OPERATION_META[question.operation].spoken;
    const text = withAnswer
      ? `${question.a} ${opWord} ${question.b} equals ${question.answer}`
      : `What is ${question.a} ${opWord} ${question.b}?`;
    this.speak(text);
  }

  public stopSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export const audioEngine = new AudioEngine();
