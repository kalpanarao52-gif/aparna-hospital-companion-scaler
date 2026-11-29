import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../types/aparna';

interface UseVoiceAssistantReturn {
  isSpeaking: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  audioError: string | null;
  clearAudioError: () => void;
  speakText: (
    text: string,
    language: LanguageCode,
    options?: { slow?: boolean }
  ) => Promise<void>;
  playBase64Audio: (
    audioBase64: string | null | undefined,
    fallbackText: string,
    language: LanguageCode,
    options?: { slow?: boolean }
  ) => Promise<void>;
  stopSpeaking: () => void;
  startListening: (
    language: LanguageCode,
    onTranscript: (text: string) => void
  ) => Promise<void>;
  stopListening: () => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const base64 = result.split(',')[1] ?? '';
        resolve(base64);
      } else {
        reject(new Error('Failed to encode audio recording.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export function useVoiceAssistant(): UseVoiceAssistantReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const silenceTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  // Voice consistency state: cache WAV clips, cancel stale speech requests,
  // and lock one consistent female voice across consecutive replies.
  const speechRequestIdRef = useRef(0);
  const clientAudioCacheRef = useRef<Map<string, string>>(new Map());
  const voiceModeLockRef = useRef<'gemini' | 'browser' | null>(
    typeof window !== 'undefined' &&
      Number(
        window.sessionStorage.getItem('aparna_tts_browser_fallback_until') || '0'
      ) > Date.now()
      ? 'browser'
      : null
  );
  const lockedBrowserVoiceUriRef = useRef<Record<LanguageCode, string | null>>({
    hi: null,
    en: null,
  });

  const lockBrowserVoiceFallback = useCallback((retryAfterSeconds = 3600) => {
    voiceModeLockRef.current = 'browser';
    if (typeof window !== 'undefined') {
      const until = Date.now() + Math.max(60, retryAfterSeconds) * 1000;
      window.sessionStorage.setItem(
        'aparna_tts_browser_fallback_until',
        String(until)
      );
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speechRequestIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const cleanupRecordingResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      cleanupRecordingResources();
    };
  }, [stopSpeaking, cleanupRecordingResources]);

  const selectConsistentFemaleBrowserVoice = useCallback(
    async (language: LanguageCode): Promise<SpeechSynthesisVoice | null> => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return null;
      }

      let voices = window.speechSynthesis.getVoices();
      if (voices.length === 0) {
        voices = await new Promise<SpeechSynthesisVoice[]>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            window.speechSynthesis.removeEventListener?.(
              'voiceschanged',
              finish
            );
            resolve(window.speechSynthesis.getVoices());
          };
          window.speechSynthesis.addEventListener?.('voiceschanged', finish);
          window.setTimeout(finish, 250);
        });
      }

      const lockedUri = lockedBrowserVoiceUriRef.current[language];
      if (lockedUri) {
        const match = voices.find((v) => v.voiceURI === lockedUri);
        if (match) return match;
      }

      const langPrefix = language === 'hi' ? 'hi' : 'en';
      const langVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith(langPrefix)
      );

      const excludeMale = (v: SpeechSynthesisVoice) =>
        !/\b(male|hemant|madhur|ravi|prabhat|daniel|alex|david|mark|george|richard|james|aaron)\b/i.test(
          v.name
        );

      const femalePreferredOrder =
        language === 'hi'
          ? [
              /google\s*(हिन्दी|hindi)/i,
              /swara/i,
              /kalpana/i,
              /lekha/i,
              /neerja/i,
              /heera/i,
              /aditi/i,
              /female|woman/i,
            ]
          : [
              /google.*india|en-in/i,
              /neerja/i,
              /heera/i,
              /veena/i,
              /raveena/i,
              /aditi/i,
              /samantha|karen|zira|female|woman/i,
            ];

      let chosen: SpeechSynthesisVoice | null = null;
      for (const pattern of femalePreferredOrder) {
        const found = langVoices.find(
          (v) => excludeMale(v) && pattern.test(v.name)
        );
        if (found) {
          chosen = found;
          break;
        }
      }

      if (!chosen) {
        chosen = langVoices.find(excludeMale) ?? langVoices[0] ?? null;
      }

      if (chosen) {
        lockedBrowserVoiceUriRef.current[language] = chosen.voiceURI;
      }
      return chosen;
    },
    []
  );

  const speakWithBrowserFallback = useCallback(
    async (
      text: string,
      language: LanguageCode,
      requestId: number,
      slow = false
    ): Promise<void> => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      const chosenVoice = await selectConsistentFemaleBrowserVoice(language);
      if (requestId !== speechRequestIdRef.current) return;

      await new Promise<void>((resolve) => {
        const spokenText =
          language === 'hi' ? text.replace(/।/g, '.') : text;
        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
        utterance.rate = slow ? 0.78 : 0.96;
        utterance.pitch = 1.0;
        if (chosenVoice) {
          utterance.voice = chosenVoice;
        }

        utterance.onstart = () => {
          if (requestId === speechRequestIdRef.current) {
            setIsSpeaking(true);
          }
        };
        utterance.onend = () => {
          if (requestId === speechRequestIdRef.current) {
            setIsSpeaking(false);
          }
          resolve();
        };
        utterance.onerror = (event) => {
          if (requestId === speechRequestIdRef.current) {
            setIsSpeaking(false);
            if (event.error === 'not-allowed') {
              setAudioError(
                language === 'hi'
                  ? 'आवाज़ सुनने के लिए कृपया "अपर्णा की आवाज़ सुनें" बटन दबाएँ।'
                  : 'Tap "Hear Aparna Speak" to hear Aparna.'
              );
            }
          }
          resolve();
        };
        window.speechSynthesis.speak(utterance);
      });
    },
    [selectConsistentFemaleBrowserVoice]
  );

  const playWavPayload = useCallback(
    async (
      audioBase64: string,
      fallbackText: string,
      language: LanguageCode,
      requestId: number,
      slow = false
    ) => {
      if (requestId !== speechRequestIdRef.current) return;
      try {
        const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
        audioRef.current = audio;

        audio.onended = () => {
          if (audioRef.current === audio) {
            audioRef.current = null;
          }
          if (requestId === speechRequestIdRef.current) {
            setIsSpeaking(false);
          }
        };
        audio.onerror = () => {
          if (audioRef.current === audio) {
            audioRef.current = null;
          }
          if (requestId === speechRequestIdRef.current) {
            setIsSpeaking(false);
          }
        };

        await audio.play();
      } catch (err) {
        if (requestId !== speechRequestIdRef.current) return;
        setIsSpeaking(false);
        const isAutoplayBlock =
          err instanceof DOMException && err.name === 'NotAllowedError';
        if (isAutoplayBlock) {
          setAudioError(
            language === 'hi'
              ? 'आवाज़ सुनने के लिए कृपया "अपर्णा की आवाज़ सुनें" बटन दबाएँ।'
              : 'Tap "Hear Aparna Speak" to hear Aparna.'
          );
          return;
        }
        await speakWithBrowserFallback(fallbackText, language, requestId, slow);
      }
    },
    [speakWithBrowserFallback]
  );

  const speakText = useCallback(
    async (
      text: string,
      language: LanguageCode,
      options?: { slow?: boolean }
    ) => {
      const clean = text.trim();
      if (!clean) return;
      const slow = Boolean(options?.slow);

      stopSpeaking();
      const requestId = speechRequestIdRef.current;
      setAudioError(null);

      const cacheKey = `${language}:${slow ? 'slow' : 'normal'}:${clean}`;
      const cachedAudio = clientAudioCacheRef.current.get(cacheKey);
      if (cachedAudio && voiceModeLockRef.current !== 'browser') {
        setIsSpeaking(true);
        await playWavPayload(cachedAudio, clean, language, requestId, slow);
        return;
      }

      if (voiceModeLockRef.current === 'browser') {
        await speakWithBrowserFallback(clean, language, requestId, slow);
        return;
      }

      setIsSpeaking(true);

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, language, slow }),
        });

        if (requestId !== speechRequestIdRef.current) return;

        if (!res.ok) {
          if (res.status === 429) {
            lockBrowserVoiceFallback();
          }
          throw new Error('Voice audio could not be generated right now.');
        }

        const data = (await res.json()) as {
          audioBase64?: string | null;
          mimeType?: string;
          rateLimited?: boolean;
          retryAfterSeconds?: number;
        };

        if (requestId !== speechRequestIdRef.current) return;

        if (data.rateLimited || data.audioBase64 === null) {
          lockBrowserVoiceFallback(data.retryAfterSeconds);
          setIsSpeaking(false);
          await speakWithBrowserFallback(clean, language, requestId, slow);
          return;
        }

        if (!data.audioBase64) {
          throw new Error('Empty audio returned.');
        }

        voiceModeLockRef.current = 'gemini';
        clientAudioCacheRef.current.set(cacheKey, data.audioBase64);
        await playWavPayload(data.audioBase64, clean, language, requestId, slow);
      } catch {
        if (requestId !== speechRequestIdRef.current) return;
        setIsSpeaking(false);
        await speakWithBrowserFallback(clean, language, requestId, slow);
      }
    },
    [
      stopSpeaking,
      playWavPayload,
      speakWithBrowserFallback,
      lockBrowserVoiceFallback,
    ]
  );

  const playBase64Audio = useCallback(
    async (
      audioBase64: string | null | undefined,
      fallbackText: string,
      language: LanguageCode,
      options?: { slow?: boolean }
    ) => {
      const clean = fallbackText.trim();
      const slow = Boolean(options?.slow);
      const cacheKey = `${language}:${slow ? 'slow' : 'normal'}:${clean}`;

      // If quota previously exhausted in this session, stay on the exact same consistent voice
      if (voiceModeLockRef.current === 'browser') {
        stopSpeaking();
        const requestId = speechRequestIdRef.current;
        setAudioError(null);
        await speakWithBrowserFallback(clean, language, requestId, slow);
        return;
      }

      if (audioBase64 === undefined) {
        await speakText(clean, language, { slow });
        return;
      }

      // Server already attempted inline TTS and returned null (e.g. quota exhausted);
      // lock to the single consistent female browser voice without firing a duplicate /api/tts call.
      if (audioBase64 === null) {
        lockBrowserVoiceFallback();
        stopSpeaking();
        const requestId = speechRequestIdRef.current;
        setAudioError(null);
        await speakWithBrowserFallback(clean, language, requestId, slow);
        return;
      }

      stopSpeaking();
      const requestId = speechRequestIdRef.current;
      setAudioError(null);
      setIsSpeaking(true);
      voiceModeLockRef.current = 'gemini';
      clientAudioCacheRef.current.set(cacheKey, audioBase64);
      await playWavPayload(audioBase64, clean, language, requestId, slow);
    },
    [
      speakText,
      stopSpeaking,
      playWavPayload,
      speakWithBrowserFallback,
      lockBrowserVoiceFallback,
    ]
  );

  const startListening = useCallback(
    async (language: LanguageCode, onTranscript: (text: string) => void) => {
      stopSpeaking();
      setAudioError(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setAudioError(
          language === 'hi'
            ? 'इस डिवाइस में माइक्रोफ़ोन उपलब्ध नहीं है। आप नीचे लिखकर पूछ सकते हैं।'
            : 'Microphone is not supported on this device. You can type your question below.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        mediaStreamRef.current = stream;
        audioChunksRef.current = [];

        const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);

        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = async () => {
          setIsListening(false);
          const mimeType = recorder.mimeType || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, { type: mimeType });
          cleanupRecordingResources();

          if (blob.size < 800) {
            setAudioError(
              language === 'hi'
                ? 'आवाज़ साफ नहीं सुनाई दी। कृपया फिर से बोलें।'
                : 'No clear voice detected. Please tap and speak again.'
            );
            return;
          }

          setIsTranscribing(true);
          try {
            const base64 = await blobToBase64(blob);
            const res = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: mimeType.split(';')[0],
                language,
              }),
            });

            if (!res.ok) {
              const errBody = await res.json().catch(() => ({}));
              throw new Error(
                (errBody as { error?: string }).error ||
                  'Could not understand audio.'
              );
            }

            const data = (await res.json()) as { transcript?: string };
            const cleanTranscript = (data.transcript ?? '').trim();
            if (cleanTranscript) {
              onTranscript(cleanTranscript);
            } else {
              setAudioError(
                language === 'hi'
                  ? 'आवाज़ समझ नहीं आई। कृपया थोड़ा करीब से बोलें।'
                  : 'Could not catch that clearly. Please try speaking again.'
              );
            }
          } catch (err) {
            setAudioError(
              err instanceof Error
                ? err.message
                : 'Voice transcription failed. Please try again.'
            );
          } finally {
            setIsTranscribing(false);
          }
        };

        // Adaptive ambient noise calibration + patient 2600ms end-of-speech threshold
        // so natural intra-sentence pauses never cut the patient off early.
        try {
          const audioCtx = new AudioContext();
          audioCtxRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const startedAt = performance.now();
          let noiseSum = 0;
          let noiseSamples = 0;
          let activeSpeechFrames = 0;
          let hasSpoken = false;
          let silenceStart = 0;
          const END_OF_SPEECH_SILENCE_MS = 2600;

          const checkAudioLevel = () => {
            if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') {
              return;
            }
            analyser.getByteTimeDomainData(dataArray);
            let sumSquares = 0;
            for (let i = 0; i < dataArray.length; i++) {
              const normalized = (dataArray[i] - 128) / 128;
              sumSquares += normalized * normalized;
            }
            const rms = Math.sqrt(sumSquares / dataArray.length);
            const elapsed = performance.now() - startedAt;

            if (elapsed < 300) {
              noiseSum += rms;
              noiseSamples++;
            } else {
              const baseline = noiseSamples > 0 ? noiseSum / noiseSamples : 0.012;
              const onsetThreshold = Math.max(0.028, baseline * 2.1);
              const continuationThreshold = Math.max(0.018, baseline * 1.65);

              if (!hasSpoken) {
                if (rms > onsetThreshold) {
                  activeSpeechFrames++;
                  // Require sustained speech (~4 animation frames) so brief clicks do not arm silence timer
                  if (activeSpeechFrames >= 4) {
                    hasSpoken = true;
                    silenceStart = 0;
                  }
                } else {
                  activeSpeechFrames = Math.max(0, activeSpeechFrames - 1);
                }
              } else if (rms > continuationThreshold) {
                // Patient is still speaking (or resumed after a natural pause) -> reset silence clock
                silenceStart = 0;
              } else {
                if (silenceStart === 0) {
                  silenceStart = performance.now();
                } else if (
                  performance.now() - silenceStart >
                  END_OF_SPEECH_SILENCE_MS
                ) {
                  stopListening();
                  return;
                }
              }
            }
            rafRef.current = requestAnimationFrame(checkAudioLevel);
          };
          rafRef.current = requestAnimationFrame(checkAudioLevel);
        } catch {
          // If AudioContext fails, manual stop button still works
        }

        recorder.start(250);
        setIsListening(true);

        // Safety cap: stop automatically after 30 seconds
        silenceTimerRef.current = window.setTimeout(() => {
          if (
            mediaRecorderRef.current &&
            mediaRecorderRef.current.state === 'recording'
          ) {
            stopListening();
          }
        }, 30000);
      } catch {
        cleanupRecordingResources();
        setIsListening(false);
        setAudioError(
          language === 'hi'
            ? 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में माइक चालू करें या नीचे लिखें।'
            : 'Microphone permission was denied. Please allow mic access or type below.'
        );
      }
    },
    [stopSpeaking, cleanupRecordingResources, stopListening]
  );

  const clearAudioError = useCallback(() => setAudioError(null), []);

  return {
    isSpeaking,
    isListening,
    isTranscribing,
    audioError,
    clearAudioError,
    speakText,
    playBase64Audio,
    stopSpeaking,
    startListening,
    stopListening,
  };
}
