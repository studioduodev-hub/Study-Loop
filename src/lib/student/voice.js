let currentAudio = null;

export function isVoiceSupported() {
  if (typeof window === "undefined") return false;
  const hasMediaRecorder =
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined";
  const hasSpeechRec = Boolean(
    window.SpeechRecognition || window.webkitSpeechRecognition,
  );
  return hasMediaRecorder || hasSpeechRec;
}

/**
 * Dual-mode voice input:
 * 1) Uses live browser SpeechRecognition when available and reliable.
 * 2) Automatically falls back to MediaRecorder + /api/transcribe (Gemini Audio)
 *    if SpeechRecognition is unsupported or throws a browser/network error!
 */
export function createVoiceRecognizer({
  language,
  onTranscript,
  onEnd,
  onError,
}) {
  if (typeof window === "undefined") return null;

  let active = false;
  let speechRec = null;
  let mediaRecorder = null;
  let mediaStream = null;
  let audioChunks = [];
  let gotLiveTranscript = false;

  const stopTracks = () => {
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
  };

  const startMediaRecorder = async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onError?.("Microphone access requires Chrome, Edge, or HTTPS audio permission.");
      active = false;
      onEnd?.();
      return;
    }

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      mediaRecorder = mimeType
        ? new MediaRecorder(mediaStream, { mimeType })
        : new MediaRecorder(mediaStream);
      audioChunks = [];

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunks.push(ev.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(audioChunks, {
          type: mediaRecorder?.mimeType || "audio/webm",
        });
        stopTracks();

        if (blob.size < 400) {
          active = false;
          onEnd?.();
          return;
        }

        try {
          const form = new FormData();
          form.append("audio", blob, "voice.webm");
          if (language) form.append("language", language);

          const res = await fetch("/api/transcribe", {
            method: "POST",
            body: form,
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.text) {
            onTranscript(data.text.trim());
          } else {
            onError?.(data.error || "Could not transcribe voice recording.");
          }
        } catch {
          onError?.("Voice transcription request failed.");
        } finally {
          active = false;
          onEnd?.();
        }
      };

      mediaRecorder.start();
    } catch (err) {
      stopTracks();
      active = false;
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied in your browser."
          : "No working microphone device was detected.";
      onError?.(msg);
      onEnd?.();
    }
  };

  return {
    start() {
      if (active) return;
      active = true;
      gotLiveTranscript = false;

      const SpeechCtor =
        window.SpeechRecognition || window.webkitSpeechRecognition;

      if (SpeechCtor) {
        try {
          const rec = new SpeechCtor();
          speechRec = rec;
          rec.lang = getSpeechLocale(language);
          rec.interimResults = true;
          rec.continuous = false;

          rec.onresult = (event) => {
            let combined = "";
            for (let i = 0; i < event.results.length; i += 1) {
              combined += `${event.results[i]?.[0]?.transcript ?? ""} `;
            }
            const clean = combined.trim();
            if (clean) {
              gotLiveTranscript = true;
              onTranscript(clean);
            }
          };

          rec.onerror = (ev) => {
            const errType = ev?.error || "";
            speechRec = null;
            // Fallback seamlessly to MediaRecorder if SpeechRecognition service/network is blocked
            if (
              !gotLiveTranscript &&
              errType !== "not-allowed" &&
              errType !== "service-not-allowed"
            ) {
              void startMediaRecorder();
              return;
            }
            active = false;
            onError?.(
              errType === "not-allowed"
                ? "Microphone permission was blocked. Allow mic access in browser settings."
                : "Microphone unavailable in this browser context.",
            );
            onEnd?.();
          };

          rec.onend = () => {
            if (!mediaRecorder) {
              active = false;
              onEnd?.();
            }
          };

          rec.start();
          return;
        } catch {
          speechRec = null;
        }
      }

      void startMediaRecorder();
    },

    stop() {
      if (!active) return;
      if (speechRec) {
        try {
          speechRec.stop();
        } catch {
          // Ignore stop errors
        }
        speechRec = null;
      }
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        try {
          mediaRecorder.stop();
        } catch {
          stopTracks();
        }
        return;
      }
      stopTracks();
      active = false;
      onEnd?.();
    },
  };
}

function cleanTextForSpeech(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " Code snippet ready in your code box. ")
    .replace(/[*_`#>-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1400);
}

export function getSpeechLocale(language) {
  const l = String(language || "").toLowerCase();
  if (l.includes("roman urdu") || l.includes("hinglish")) return "en-IN";
  if (l.includes("urdu")) return "ur-PK";
  if (l.includes("french")) return "fr-FR";
  if (l.includes("arabic")) return "ar-SA";
  if (l.includes("japanese")) return "ja-JP";
  if (l.includes("spanish")) return "es-ES";
  if (l.includes("chinese")) return "zh-CN";
  if (l.includes("united kingdom")) return "en-GB";
  return "en-US";
}

function pickNaturalVoice(voices, locale = "en-US") {
  const lowerLocale = locale.toLowerCase();
  const langPrefix = lowerLocale.split("-")[0];
  const sameLocale = voices.filter((v) => v.lang?.toLowerCase().startsWith(lowerLocale));
  const sameLang = voices.filter((v) => v.lang?.toLowerCase().startsWith(langPrefix));
  const pool = sameLocale.length > 0 ? sameLocale : sameLang;

  const preferredNames = [
    "Microsoft Aria Online (Natural)",
    "Microsoft Jenny Online (Natural)",
    "Microsoft Guy Online (Natural)",
    "Google US English",
    "Google UK English Female",
    "Google français",
    "Microsoft Denise Online (Natural)",
    "Microsoft Henri Online (Natural)",
    "Google 日本語",
    "Microsoft Nanami Online (Natural)",
    "Microsoft Keita Online (Natural)",
    "Google العربية",
    "Microsoft Salma Online (Natural)",
    "Google हिन्दी",
    "Samantha",
    "Natural",
  ];
  for (const name of preferredNames) {
    const found = pool.find((v) => v.name.includes(name));
    if (found) return found;
  }
  if (pool.length > 0) {
    return pool.find((v) => !v.localService) ?? pool[0];
  }
  return (
    voices.find((v) => v.lang?.startsWith("en") && !v.localService) ??
    voices.find((v) => v.lang?.startsWith("en")) ??
    voices[0] ??
    null
  );
}

export function stopReplySpeech() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function setActiveSpeechRate(rate) {
  const safeRate = Math.max(0.5, Math.min(2, Number(rate) || 1));
  if (currentAudio) {
    currentAudio.playbackRate = safeRate;
  }
}

export async function speakReplyText(text, onStateChange, options = {}) {
  stopReplySpeech();
  const clean = cleanTextForSpeech(text);
  if (!clean) {
    onStateChange?.(false);
    return;
  }

  const safeRate = Math.max(0.5, Math.min(2, Number(options?.rate) || 1));
  const language = options?.language || "";
  const locale = getSpeechLocale(language);
  onStateChange?.(true);

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: clean, language }),
    });
    const contentType = res.headers.get("content-type") || "";
    if (res.ok && contentType.includes("audio/mpeg")) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.playbackRate = safeRate;
      currentAudio = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        currentAudio = null;
        onStateChange?.(false);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        currentAudio = null;
        onStateChange?.(false);
      };
      await audio.play();
      return;
    }
  } catch {
    // Fall through cleanly to browser voice
  }

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onStateChange?.(false);
    return;
  }

  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = locale;
  const voice = pickNaturalVoice(window.speechSynthesis.getVoices(), locale);
  if (voice) utter.voice = voice;
  utter.rate = Math.max(0.5, Math.min(2, safeRate * 0.98));
  utter.pitch = 1.0;
  utter.onend = () => onStateChange?.(false);
  utter.onerror = () => onStateChange?.(false);
  window.speechSynthesis.speak(utter);
}
