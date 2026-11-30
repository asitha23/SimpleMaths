import { Capacitor, registerPlugin } from '@capacitor/core';
import { MathQuestion, OPERATION_META } from '../types/math';

interface NativeTtsPluginInterface {
  speak(options: { text: string; rate?: number; pitch?: number }): Promise<void>;
  stop(): Promise<void>;
}

const NativeTts = registerPlugin<NativeTtsPluginInterface>('NativeTts');

class AudioEngine {
  private ctx: AudioContext | null = null;
  private preferredVoice: SpeechSynthesisVoice | null = null;
  public soundEnabled = true;
  public ttsEnabled = true;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.pickBestFemaleVoice();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.pickBestFemaleVoice();
      });
    }
  }

  /**
   * Selects the warmest, most human-sounding female English voice available
   * across Android WebView, Windows, macOS, and Chrome/Edge.
   */
  private pickBestFemaleVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const english = voices.filter((v) =>
      v.lang.toLowerCase().startsWith('en')
    );
    const pool = english.length > 0 ? english : voices;

    const maleHints = [
      'david',
      'mark',
      'george',
      'guy',
      'andrew',
      'brian',
      'daniel',
      'alex',
      'fred',
      'ryan',
      'christopher',
      'eric',
      'steffan',
      'roger',
      'male',
    ];

    const femaleHints = [
      'aria',
      'jenny',
      'ava',
      'emma',
      'michelle',
      'sonia',
      'libby',
      'clara',
      'natasha',
      'samantha',
      'karen',
      'moira',
      'tessa',
      'serena',
      'fiona',
      'victoria',
      'zira',
      'hazel',
      'susan',
      'female',
      // Android Google TTS natural female voice codes
      'sfg',
      'tpf',
      'iob',
      'gba',
      'rjs',
    ];

    const scoreVoice = (v: SpeechSynthesisVoice): number => {
      const name = v.name.toLowerCase();
      const uri = v.voiceURI.toLowerCase();
      const combined = `${name} ${uri}`;
      let score = 0;

      // Strongly penalize male voices
      if (maleHints.some((m) => combined.includes(m)) && !combined.includes('female')) {
        score -= 100;
      }

      // Strongly prefer natural / neural / online human voices
      if (combined.includes('natural')) score += 60;
      if (combined.includes('neural')) score += 55;
      if (combined.includes('online')) score += 35;
      if (combined.includes('google us english')) score += 50;
      if (combined.includes('google uk english female')) score += 52;
      if (combined.includes('google')) score += 20;

      // Prefer known warm female voices
      if (femaleHints.some((f) => combined.includes(f))) {
        score += 40;
      }

      // Slight preference for en-US / en-GB
      const lang = v.lang.toLowerCase();
      if (lang === 'en-us') score += 10;
      else if (lang === 'en-gb') score += 8;

      return score;
    };

    const sorted = [...pool].sort((a, b) => scoreVoice(b) - scoreVoice(a));
    this.preferredVoice = sorted[0] ?? null;
    return this.preferredVoice;
  }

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

    // On Android/iOS native (Capacitor), Android System WebView does not support
    // window.speechSynthesis — use our built-in native Android TextToSpeech plugin!
    if (Capacitor.isNativePlatform()) {
      NativeTts.speak({ text, rate: 0.94, pitch: 1.02 }).catch(() => {
        // Ignore native TTS errors if device has no TTS engine installed
      });
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const voice = this.preferredVoice ?? this.pickBestFemaleVoice();
      const utter = new SpeechSynthesisUtterance(text);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = 'en-US';
      }

      // Keep pitch natural (1.0) on neural/Google voices so they sound genuinely human
      const isHighQualityVoice =
        voice &&
        /natural|neural|google|samantha|aria|jenny|ava|emma/i.test(voice.name);
      utter.rate = isHighQualityVoice ? 0.96 : 0.92;
      utter.pitch = isHighQualityVoice ? 1.0 : 1.06;
      utter.volume = 1.0;

      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore TTS failures in restricted environments
    }
  }

  public speakEquation(question: MathQuestion, withAnswer: boolean): void {
    const opWord = OPERATION_META[question.operation].spoken;
    const text = withAnswer
      ? `${question.a} ${opWord} ${question.b}, equals ${question.answer}!`
      : `What is ${question.a} ${opWord} ${question.b}?`;
    this.speak(text);
  }

  public stopSpeech(): void {
    if (Capacitor.isNativePlatform()) {
      NativeTts.stop().catch(() => {});
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export const audioEngine = new AudioEngine();
