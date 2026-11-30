package com.simplemaths.kids;

import android.os.Build;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@CapacitorPlugin(name = "NativeTts")
public class NativeTtsPlugin extends Plugin implements TextToSpeech.OnInitListener {

    private TextToSpeech tts;
    private boolean isReady = false;
    private String pendingText = null;
    private float pendingRate = 0.94f;
    private float pendingPitch = 1.02f;

    @Override
    public void load() {
        super.load();
        tts = new TextToSpeech(getContext(), this);
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            isReady = true;
            tts.setLanguage(Locale.US);
            selectBestFemaleEnglishVoice();

            if (pendingText != null) {
                String textToSpeak = pendingText;
                float rate = pendingRate;
                float pitch = pendingPitch;
                pendingText = null;
                speakInternal(textToSpeak, rate, pitch);
            }
        }
    }

    private void selectBestFemaleEnglishVoice() {
        if (tts == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) {
            return;
        }
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null || voices.isEmpty()) {
                return;
            }

            Voice bestVoice = null;
            int bestScore = Integer.MIN_VALUE;

            String[] femaleCodes = {
                "tpf", "sfg", "iob", "iog", "gba", "gbc", "rjs", "sfs",
                "female", "aria", "jenny", "samantha", "emma", "ava",
                "f00", "f01", "f02", "wavenet-c", "wavenet-e", "wavenet-f"
            };
            String[] maleCodes = {
                "tpd", "iol", "iom", "gbb", "gbd", "rja", "male",
                "m00", "m01", "m02", "david", "mark", "daniel", "george"
            };

            for (Voice v : voices) {
                if (v == null || v.getLocale() == null) continue;
                String lang = v.getLocale().getLanguage();
                if (!"en".equalsIgnoreCase(lang)) continue;

                String name = v.getName() != null ? v.getName().toLowerCase(Locale.US) : "";
                int score = 0;

                // Prefer US / UK English
                String country = v.getLocale().getCountry();
                if ("US".equalsIgnoreCase(country)) score += 20;
                else if ("GB".equalsIgnoreCase(country)) score += 16;
                else score += 5;

                // Strongly prefer offline-capable local voices so kids' app works without Wi-Fi
                if (!v.isNetworkConnectionRequired()) {
                    score += 30;
                }

                // Prefer higher voice quality (neural / local high-quality)
                int quality = v.getQuality();
                if (quality >= Voice.QUALITY_VERY_HIGH) score += 25;
                else if (quality >= Voice.QUALITY_HIGH) score += 18;
                else if (quality >= Voice.QUALITY_NORMAL) score += 8;

                // Penalize known male voices
                for (String m : maleCodes) {
                    if (name.contains(m) && !name.contains("female")) {
                        score -= 120;
                        break;
                    }
                }

                // Reward known warm female voices
                for (String f : femaleCodes) {
                    if (name.contains(f)) {
                        score += 65;
                        break;
                    }
                }

                if (score > bestScore) {
                    bestScore = score;
                    bestVoice = v;
                }
            }

            if (bestVoice != null) {
                tts.setVoice(bestVoice);
            }
        } catch (Exception ignored) {
            // Fall back cleanly to default Locale.US voice
        }
    }

    private void speakInternal(String text, float rate, float pitch) {
        if (tts == null || text == null || text.trim().isEmpty()) return;
        tts.setSpeechRate(rate);
        tts.setPitch(pitch);
        String utteranceId = UUID.randomUUID().toString();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId);
        } else {
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null);
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        Float rate = call.getFloat("rate", 0.94f);
        Float pitch = call.getFloat("pitch", 1.02f);

        float safeRate = rate != null ? Math.max(0.5f, Math.min(1.6f, rate)) : 0.94f;
        float safePitch = pitch != null ? Math.max(0.6f, Math.min(1.5f, pitch)) : 1.02f;

        if (!isReady) {
            pendingText = text;
            pendingRate = safeRate;
            pendingPitch = safePitch;
            call.resolve();
            return;
        }

        speakInternal(text, safeRate, safePitch);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        pendingText = null;
        if (tts != null && isReady) {
            tts.stop();
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        isReady = false;
        super.handleOnDestroy();
    }
}
