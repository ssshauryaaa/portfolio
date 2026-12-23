"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Volume2,
  VolumeX,
  ArrowLeft,
  Check,
  Send,
  X,
  SkipBack,
  SkipForward,
  Play,
  Pause,
} from "lucide-react";
import ScrambleText from "../components/ScrambleText";
import OledWordmark, {
  getOledPalette,
  type OledPalette,
} from "./OledWordmark";
import SmileyPad from "./SmileyPad";

type ActiveModal = null | "contact" | "jobs" | "location" | "phone";

interface BoardTheme {
  name: "IVORY" | "AMBER" | "PHOSPHOR" | "PAPER";
  bg: string;
  panel: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  oledBg: string;
  oledInk: string;
}

const THEMES: BoardTheme[] = [
  {
    name: "IVORY",
    bg: "#000000",
    panel: "#111111",
    border: "#262626",
    text: "#f5f2ea",
    muted: "#8a8a8a",
    accent: "#c89b9b",
    oledBg: "#000000",
    oledInk: "#f5f2ea",
  },
  {
    name: "AMBER",
    bg: "#0d0700",
    panel: "#1a1004",
    border: "#3a270c",
    text: "#ffb000",
    muted: "#a8781f",
    accent: "#ff7a1a",
    oledBg: "#0d0700",
    oledInk: "#ffb000",
  },
  {
    name: "PHOSPHOR",
    bg: "#010a03",
    panel: "#07160b",
    border: "#14361f",
    text: "#5cff8a",
    muted: "#3a9d5a",
    accent: "#c6ff4d",
    oledBg: "#010a03",
    oledInk: "#5cff8a",
  },
  {
    name: "PAPER",
    bg: "#e9e4d8",
    panel: "#f5f2ea",
    border: "#c9c2b2",
    text: "#141414",
    muted: "#625d52",
    accent: "#a14f4f",
    oledBg: "#141414",
    oledInk: "#f5f2ea",
  },
];

const THEME_STORAGE_KEY = "contact-board-theme";
const DIAL_ANGLES = [-45, 45, 135, 225];

const TRACKS = [
  { title: "STARBOY — THE WEEKND", uri: "spotify:track:7MXVkk9YMctZqd1Srtv4MB" },
  { title: "CINDERELLA — FUTURE & TRAVIS", uri: "spotify:track:2lpygKqzPFtItQ4ss3cgfb" },
  { title: "SHAPE OF YOU — ED SHEERAN", uri: "spotify:track:7qiZfU4dY1lWllzX7mPBI3" },
];

interface SpotifyPlaybackUpdate {
  data: {
    isPaused: boolean;
    position: number;
    duration: number;
  };
}

interface SpotifyEmbedController {
  loadUri: (uri: string) => void;
  togglePlay: () => void;
  play?: () => void;
  destroy?: () => void;
  addListener: (
    event: "playback_update" | "ready",
    cb: (e: SpotifyPlaybackUpdate) => void
  ) => void;
}

interface SpotifyIFrameAPI {
  createController: (
    element: HTMLElement,
    options: { uri: string; width?: string | number; height?: string | number },
    callback: (controller: SpotifyEmbedController) => void
  ) => void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIFrameAPI) => void;
    __spotifyIFrameAPI?: SpotifyIFrameAPI;
  }
}

interface AudioEngine {
  ctx: AudioContext;
  masterGain: GainNode;
  filter: BiquadFilterNode;
}

const SOCIAL_LINKS = [
  {
    name: "INSTAGRAM",
    href: "https://instagram.com/_sshaurya__",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6 sm:h-8 sm:w-8 lg:h-10 lg:w-10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.3" cy="6.7" r="0.9" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    name: "LINKEDIN",
    href: "https://www.linkedin.com/in/sshauryaaa/",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6 sm:h-8 sm:w-8 lg:h-10 lg:w-10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="6.2" cy="6.5" r="1.2" />
        <path d="M5 10.5v8.5h2.5v-8.5H5z" />
        <path d="M10.5 19v-8.5H13v1.4c.7-1 1.8-1.6 3.1-1.6 2.3 0 3.9 1.5 3.9 4.3V19h-2.5v-4c0-1.5-.7-2.4-2-2.4-1.3 0-2.5.9-2.5 2.6V19h-2.5z" />
      </svg>
    ),
  },
  {
    name: "GITHUB",
    href: "https://github.com/ssshauryaaa",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6 sm:h-8 sm:w-8 lg:h-10 lg:w-10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
      </svg>
    ),
  },
  {
    name: "BEHANCE",
    href: "https://www.behance.net/sshauryaa",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6 sm:h-8 sm:w-8 lg:h-10 lg:w-10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3.5 7.5h4.3a2.2 2.2 0 0 1 0 4.4H3.5V7.5zm0 4.4h4.8a2.3 2.3 0 0 1 0 4.6H3.5v-4.6z" />
        <path d="M14.5 8.5h4.5" />
        <path d="M19.8 15.5a3.3 3.3 0 0 1-2.8 1.2c-1.9 0-3.3-1.4-3.3-3.3s1.4-3.3 3.3-3.3c1.8 0 3.1 1.3 3.1 3.2h-6.3" />
      </svg>
    ),
  },
];

const CYBER_CURVE = (() => {
  const samples = 2048;
  const amount = 320;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    const shaped =
      ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    curve[i] = Math.max(-0.95, Math.min(0.95, shaped + Math.sin(x * 12) * 0.15));
  }
  return curve;
})();

function formatBoardClock(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = String(date.getFullYear()).slice(-2);
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  const hh = String(hours).padStart(2, "0");
  return `${day}.${month}.${year} ${hh}:${minutes} ${ampm}`;
}

export default function ContactBoard() {
  const [clockStr, setClockStr] = useState("23.12.26 10:50 PM");
  const [muted, setMuted] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasRecording, setHasRecording] = useState(false);
  const [faderValue, setFaderValue] = useState(0.95);
  const [knobAngle, setKnobAngle] = useState(180);
  const [oledStatus, setOledStatus] = useState("ANALOGUE BOARD A-01");
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [formSent, setFormSent] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", message: "" });
  const [themeIndex, setThemeIndex] = useState(0);
  const [dialDragAngle, setDialDragAngle] = useState<number | null>(null);
  const [glitchSignal, setGlitchSignal] = useState(0);
  const [trackIndex, setTrackIndex] = useState(0);
  const [spotifyPlaying, setSpotifyPlaying] = useState(false);
  const [spotifyUnavailable, setSpotifyUnavailable] = useState(false);

  const faderTrackRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const dialRef = useRef<HTMLDivElement>(null);
  const spotifyEmbedRef = useRef<HTMLDivElement>(null);
  const spotifyControllerRef = useRef<SpotifyEmbedController | null>(null);
  const trackIndexRef = useRef(0);
  const prevPosRef = useRef(0);
  const wasPlayingRef = useRef(false);
  const advancingRef = useRef(false);
  const audioRef = useRef<AudioEngine | null>(null);
  const drumStepRef = useRef(0);
  const sampleStepRef = useRef(0);
  const energyRef = useRef(0.35);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordedUrlRef = useRef<string | null>(null);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);

  // Load Spotify iFrame API once and create embed controller
  useEffect(() => {
    let cancelled = false;
    let autoPlayDone = false;

    const tryAutoPlay = () => {
      if (cancelled || autoPlayDone) return;
      spotifyControllerRef.current?.play?.();
    };

    const onFirstGesture = () => {
      tryAutoPlay();
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };

    const initController = (IFrameAPI: SpotifyIFrameAPI) => {
      const container = spotifyEmbedRef.current;
      if (!container || spotifyControllerRef.current || cancelled) return;

      IFrameAPI.createController(
        container,
        { uri: TRACKS[0].uri, width: "100%", height: "80" },
        (controller) => {
          if (cancelled) {
            controller.destroy?.();
            return;
          }
          spotifyControllerRef.current = controller;

          controller.addListener("ready", () => {
            tryAutoPlay();
          });

          window.addEventListener("pointerdown", onFirstGesture, { once: true });
          window.addEventListener("keydown", onFirstGesture, { once: true });

          controller.addListener("playback_update", (e) => {
            if (!e?.data) return;
            const { isPaused, position, duration } = e.data;
            const nextPlaying = !isPaused;
            if (wasPlayingRef.current !== nextPlaying) {
              setSpotifyPlaying(nextPlaying);
              if (nextPlaying) {
                autoPlayDone = true;
                advancingRef.current = false;
                setOledStatus(
                  `NOW PLAYING // ${TRACKS[trackIndexRef.current].title}`
                );
              }
            }

            const endedByDuration =
              duration > 0 && position >= duration - 300 && !isPaused;
            const endedByReset =
              wasPlayingRef.current &&
              isPaused &&
              position === 0 &&
              prevPosRef.current > 0;

            if ((endedByDuration || endedByReset) && !advancingRef.current) {
              advancingRef.current = true;
              const nextIdx = (trackIndexRef.current + 1) % TRACKS.length;
              trackIndexRef.current = nextIdx;
              setTrackIndex(nextIdx);
              controller.loadUri(TRACKS[nextIdx].uri);
              controller.play?.();
            }

            prevPosRef.current = position;
            wasPlayingRef.current = !isPaused;
          });
        }
      );
    };

    if (window.__spotifyIFrameAPI) {
      initController(window.__spotifyIFrameAPI);
    } else {
      window.onSpotifyIframeApiReady = (api) => {
        window.__spotifyIFrameAPI = api;
        if (!cancelled) initController(api);
      };

      const scriptSrc = "https://open.spotify.com/embed/iframe-api/v1";
      let script = document.querySelector<HTMLScriptElement>(
        `script[src="${scriptSrc}"]`
      );
      if (!script) {
        script = document.createElement("script");
        script.src = scriptSrc;
        script.async = true;
        script.onerror = () => {
          if (!cancelled) {
            setSpotifyUnavailable(true);
            setOledStatus("SPOTIFY // UNAVAILABLE");
          }
        };
        document.body.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
      spotifyControllerRef.current?.destroy?.();
      spotifyControllerRef.current = null;
    };
  }, []);

  // Load saved theme from localStorage after mount to avoid hydration mismatch
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved) {
        const idx = THEMES.findIndex((t) => t.name === saved);
        if (idx !== -1) {
          requestAnimationFrame(() => setThemeIndex(idx));
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    const update = () => setClockStr(formatBoardClock(new Date()));
    const raf = requestAnimationFrame(update);
    const id = setInterval(update, 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(id);
    };
  }, []);

  const getAudio = useCallback((): AudioEngine | null => {
    if (typeof window === "undefined") return null;
    if (!audioRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 2400;

      const masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : faderValue * 0.4;

      filter.connect(masterGain);
      masterGain.connect(ctx.destination);
      audioRef.current = { ctx, masterGain, filter };
    }
    if (audioRef.current.ctx.state === "suspended") {
      audioRef.current.ctx.resume().catch(() => { });
    }
    return audioRef.current;
  }, [faderValue, muted]);

  useEffect(() => {
    if (!audioRef.current) return;
    const { ctx, masterGain } = audioRef.current;
    masterGain.gain.setTargetAtTime(
      muted ? 0 : faderValue * 0.4,
      ctx.currentTime,
      0.02
    );
  }, [faderValue, muted]);

  useEffect(() => {
    if (!audioRef.current) return;
    const { ctx, filter } = audioRef.current;
    const normalized = (((knobAngle % 360) + 360) % 360) / 360;
    const freq = 220 + normalized * 4800;
    filter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
  }, [knobAngle]);

  const playClick = useCallback(
    (pitch = 680) => {
      const eng = getAudio();
      if (!eng) return;
      const { ctx, filter } = eng;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(pitch, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.035);
      gain.gain.setValueAtTime(0.28, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      osc.stop(ctx.currentTime + 0.045);
      energyRef.current = Math.min(1, energyRef.current + 0.35);
    },
    [getAudio]
  );

  const selectTheme = useCallback(
    (nextIndex: number) => {
      const normalized =
        ((nextIndex % THEMES.length) + THEMES.length) % THEMES.length;
      const nextTheme = THEMES[normalized];
      setThemeIndex(normalized);
      setGlitchSignal((s) => s + 1);
      playClick(760);
      setOledStatus(`THEME // ${nextTheme.name}`);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextTheme.name);
      } catch {
        // Ignore storage write errors
      }
    },
    [playClick]
  );

  const playDrum = useCallback(() => {
    const eng = getAudio();
    if (!eng) return;
    const { ctx, filter } = eng;
    const step = drumStepRef.current % 3;
    drumStepRef.current += 1;

    if (step === 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.85, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
      setOledStatus("DRUM // 808 KICK");
    } else if (step === 1) {
      const bufferSize = ctx.sampleRate * 0.12;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.45, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      noise.connect(gain);
      gain.connect(filter);
      noise.start();
      setOledStatus("DRUM // SNARE");
    } else {
      const bufferSize = ctx.sampleRate * 0.05;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 6000;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(filter);
      noise.start();
      setOledStatus("DRUM // HI-HAT");
    }
    energyRef.current = 1;
  }, [getAudio]);

  const playSample = useCallback(() => {
    const eng = getAudio();
    if (!eng) return;
    const { ctx, filter } = eng;
    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [293.66, 349.23, 440.0, 523.25],
      [220.0, 261.63, 329.63, 392.0],
    ];
    const chord = chords[sampleStepRef.current % chords.length];
    sampleStepRef.current += 1;

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      osc.stop(ctx.currentTime + 0.48);
    });
    setOledStatus(`SAMPLE // CHORD 0${((sampleStepRef.current - 1) % 3) + 1}`);
    energyRef.current = 0.95;
  }, [getAudio]);

  useEffect(() => {
    if (!isPlaying || hasRecording) return;
    let step = 0;
    const id = setInterval(() => {
      if (step % 4 === 0) {
        playDrum();
      } else if (step % 4 === 2) {
        playClick(420);
      }
      if (step % 8 === 0) {
        playSample();
      }
      step += 1;
    }, 240);
    return () => clearInterval(id);
  }, [hasRecording, isPlaying, playClick, playDrum, playSample]);

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      playbackAudioRef.current?.pause();
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
    };
  }, []);

  const toggleRecording = useCallback(async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      setIsRecording(false);
      playClick(520);
      setOledStatus("REC // SAVED");
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      playClick(320);
      setOledStatus("REC // NO MIC API");
      return;
    }

    try {
      if (playbackAudioRef.current) {
        playbackAudioRef.current.pause();
        playbackAudioRef.current.currentTime = 0;
      }
      setIsPlaying(false);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        if (chunksRef.current.length === 0) return;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (recordedUrlRef.current) {
          URL.revokeObjectURL(recordedUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        recordedUrlRef.current = url;
        setHasRecording(true);
      };

      recorder.start();
      setIsRecording(true);
      playClick(820);
      setOledStatus("REC // RECORDING");
    } catch {
      playClick(320);
      setOledStatus("REC // MIC DENIED");
    }
  }, [isRecording, playClick]);

  const togglePlay = useCallback(() => {
    if (isRecording) {
      setOledStatus("STOP REC FIRST");
      playClick(340);
      return;
    }

    if (hasRecording && recordedUrlRef.current) {
      if (isPlaying && playbackAudioRef.current) {
        playbackAudioRef.current.pause();
        playbackAudioRef.current.currentTime = 0;
        setIsPlaying(false);
        playClick(480);
        setOledStatus("PLAY // PAUSED");
        return;
      }

      const audio = new Audio(recordedUrlRef.current);
      audio.muted = muted;
      audio.playbackRate = 0.88;
      audio.preservesPitch = false;
      (audio as unknown as { webkitPreservesPitch?: boolean }).webkitPreservesPitch =
        false;
      playbackAudioRef.current = audio;

      let stopFx: (() => void) | null = null;

      const eng = getAudio();
      if (eng) {
        try {
          const { ctx } = eng;
          const src = ctx.createMediaElementSource(audio);

          const ringGain = ctx.createGain();
          ringGain.gain.value = 0;
          const ringOsc = ctx.createOscillator();
          ringOsc.type = "sawtooth";
          ringOsc.frequency.value = 78;
          ringOsc.connect(ringGain.gain);
          ringOsc.start();

          const dryMix = ctx.createGain();
          dryMix.gain.value = 0.45;
          const wetRingMix = ctx.createGain();
          wetRingMix.gain.value = 0.9;

          src.connect(dryMix);
          src.connect(ringGain);
          ringGain.connect(wetRingMix);

          const shaper = ctx.createWaveShaper();
          shaper.curve = CYBER_CURVE;
          shaper.oversample = "2x";

          dryMix.connect(shaper);
          wetRingMix.connect(shaper);

          const resFilter = ctx.createBiquadFilter();
          resFilter.type = "lowpass";
          resFilter.frequency.value = 2600;
          resFilter.Q.value = 7.5;
          shaper.connect(resFilter);

          const delay = ctx.createDelay();
          delay.delayTime.value = 0.055;
          const delayFb = ctx.createGain();
          delayFb.gain.value = 0.42;
          delay.connect(delayFb);
          delayFb.connect(delay);

          resFilter.connect(delay);
          delay.connect(eng.filter);
          resFilter.connect(eng.filter);

          stopFx = () => {
            try {
              ringOsc.stop();
              ringOsc.disconnect();
              src.disconnect();
              delayFb.disconnect();
              delay.disconnect();
              resFilter.disconnect();
            } catch {
              // ignore if already stopped
            }
          };
        } catch {
          // Fallback to direct audio element output
        }
      }

      audio.onpause = () => {
        stopFx?.();
      };

      audio.onended = () => {
        stopFx?.();
        setIsPlaying(false);
        setOledStatus("PLAY // ENDED");
      };

      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          energyRef.current = 1;
          setOledStatus("PLAY // CYBER FX");
        })
        .catch(() => {
          stopFx?.();
          setIsPlaying(false);
          setOledStatus("PLAY // ERROR");
        });
      return;
    }

    const next = !isPlaying;
    setIsPlaying(next);
    playClick(next ? 740 : 480);
    setOledStatus(next ? "PLAY // SEQ LOOP" : "PLAY // PAUSED");
  }, [getAudio, hasRecording, isPlaying, isRecording, muted, playClick]);

  useEffect(() => {
    if (playbackAudioRef.current) {
      playbackAudioRef.current.muted = muted;
    }
  }, [muted]);

  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeModal]);

  const activeTheme = THEMES[themeIndex];
  const themeOledPalette: OledPalette = {
    name: activeTheme.name,
    bg: activeTheme.oledBg,
    ink: activeTheme.oledInk,
  };
  const oledPalette = getOledPalette(faderValue, themeOledPalette);

  const updateFaderFromClientY = useCallback(
    (clientY: number) => {
      const track = faderTrackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const ratio = 1 - (clientY - rect.top) / rect.height;
      const clamped = Math.max(0, Math.min(1, ratio));
      setFaderValue(clamped);
      const pal = getOledPalette(clamped, {
        name: THEMES[themeIndex].name,
        bg: THEMES[themeIndex].oledBg,
        ink: THEMES[themeIndex].oledInk,
      });
      setOledStatus(`COLOR // ${pal.name}`);
    },
    [themeIndex]
  );

  const handleFaderPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFaderFromClientY(e.clientY);
  };

  const handleFaderPointerMove = (e: React.PointerEvent) => {
    if (e.buttons !== 1) return;
    updateFaderFromClientY(e.clientY);
  };

  const handleKnobPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const startY = e.clientY;
    const startAngle = knobAngle;

    const onMove = (ev: PointerEvent) => {
      const delta = (startY - ev.clientY) * 1.8;
      const next = startAngle + delta;
      setKnobAngle(next);
      const norm = Math.round(((((next % 360) + 360) % 360) / 360) * 100);
      setOledStatus(`FILTER // ${norm}%`);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleDialPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    let dragged = false;

    const angleFromPointer = (cx: number, cy: number) => {
      const rect = dialRef.current?.getBoundingClientRect();
      if (!rect) return DIAL_ANGLES[themeIndex];
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      // 0deg = top (12 o'clock), clockwise positive
      const rad = Math.atan2(cx - centerX, -(cy - centerY));
      return (rad * 180) / Math.PI;
    };

    const snapIndexFromAngle = (deg: number) => {
      let bestIdx = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < DIAL_ANGLES.length; i++) {
        const diff = Math.abs(
          ((((deg - DIAL_ANGLES[i]) % 360) + 540) % 360) - 180
        );
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const onMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 5) {
        dragged = true;
      }
      if (dragged) {
        setDialDragAngle(angleFromPointer(ev.clientX, ev.clientY));
      }
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (dragged) {
        const snappedIdx = snapIndexFromAngle(
          angleFromPointer(ev.clientX, ev.clientY)
        );
        setDialDragAngle(null);
        selectTheme(snappedIdx);
      } else {
        setDialDragAngle(null);
        selectTheme(themeIndex + 1);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleDialKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      selectTheme(themeIndex + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      selectTheme(themeIndex - 1);
    }
  };

  const handleSpotifyPrev = useCallback(() => {
    const nextIdx = (trackIndexRef.current - 1 + TRACKS.length) % TRACKS.length;
    trackIndexRef.current = nextIdx;
    setTrackIndex(nextIdx);
    playClick(600);
    if (spotifyUnavailable) {
      setOledStatus("SPOTIFY // UNAVAILABLE");
      return;
    }
    spotifyControllerRef.current?.loadUri(TRACKS[nextIdx].uri);
    if (spotifyPlaying) {
      spotifyControllerRef.current?.play?.();
    } else {
      setOledStatus(`TRACK // ${TRACKS[nextIdx].title}`);
    }
  }, [playClick, spotifyPlaying, spotifyUnavailable]);

  const handleSpotifyToggle = useCallback(() => {
    playClick(680);
    if (spotifyUnavailable || !spotifyControllerRef.current) {
      setOledStatus("SPOTIFY // UNAVAILABLE");
      return;
    }
    spotifyControllerRef.current.togglePlay();
  }, [playClick, spotifyUnavailable]);

  const handleSpotifyNext = useCallback(() => {
    const nextIdx = (trackIndexRef.current + 1) % TRACKS.length;
    trackIndexRef.current = nextIdx;
    setTrackIndex(nextIdx);
    playClick(640);
    if (spotifyUnavailable) {
      setOledStatus("SPOTIFY // UNAVAILABLE");
      return;
    }
    spotifyControllerRef.current?.loadUri(TRACKS[nextIdx].uri);
    if (spotifyPlaying) {
      spotifyControllerRef.current?.play?.();
    } else {
      setOledStatus(`TRACK // ${TRACKS[nextIdx].title}`);
    }
  }, [playClick, spotifyPlaying, spotifyUnavailable]);

  const copyToClipboard = (text: string, label: string) => {
    playClick(760);
    navigator.clipboard?.writeText(text).catch(() => { });
    setCopiedText(text);
    setOledStatus(`COPIED // ${label}`);
    setTimeout(() => setCopiedText(null), 1800);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playSample();
    setFormSent(true);
    setOledStatus("TRANSMISSION SENT");
    setTimeout(() => {
      setFormSent(false);
      setFormData({ name: "", email: "", message: "" });
      setActiveModal(null);
    }, 1500);
  };

  const themeVars = {
    "--cb-bg": activeTheme.bg,
    "--cb-panel": activeTheme.panel,
    "--cb-border": activeTheme.border,
    "--cb-text": activeTheme.text,
    "--cb-muted": activeTheme.muted,
    "--cb-accent": activeTheme.accent,
    "--cb-oled-bg": activeTheme.oledBg,
    "--cb-oled-ink": activeTheme.oledInk,
  } as React.CSSProperties;

  const currentDialAngle = dialDragAngle ?? DIAL_ANGLES[themeIndex];

  return (
    <div
      style={themeVars}
      className="relative flex min-h-dvh w-full flex-col items-center justify-center bg-[var(--cb-bg)] px-3 py-4 text-[var(--cb-text)] transition-colors duration-[250ms] select-none motion-reduce:transition-none sm:px-6 sm:py-6 [@media(pointer:fine)]:cursor-none"
    >
      {/* Top minimal portfolio header */}
      <header className="mb-3 flex w-full max-w-[1440px] items-center justify-between px-1 font-mono text-[9px] tracking-[0.14em] text-[var(--cb-muted)] uppercase transition-colors duration-[250ms] motion-reduce:transition-none sm:text-[10px]">
        <Link
          href="/"
          onClick={() => playClick(540)}
          className="inline-flex items-center gap-1.5 text-[var(--cb-text)] transition-colors duration-[250ms] hover:text-[var(--cb-accent)] motion-reduce:transition-none [@media(pointer:fine)]:cursor-none"
        >
          <ArrowLeft className="h-3 w-3" strokeWidth={1.6} />
          <span>MAIN</span>
        </Link>

        <div className="hidden sm:block">
          <ScrambleText
            text="PATCHBAY // DIRECT TRANSMISSION"
            duration={900}
            resolvedClassName="text-[var(--cb-muted)]"
            scrambledClassName="text-[var(--cb-text)]"
          />
        </div>

        <span className="text-[var(--cb-text)]">SHAURYA // CONTACT</span>
      </header>

      {/* Main Hardware Chassis */}
      <div className="w-full max-w-[1440px] rounded-[24px] border border-[var(--cb-border)] bg-[var(--cb-bg)] p-3 shadow-[0_24px_80px_rgba(0,0,0,0.45)] transition-colors duration-[250ms] motion-reduce:transition-none sm:rounded-[34px] sm:p-5 lg:p-6">
        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-12">
          {/* LEFT COLUMN (Location + Fader) */}
          <div className="order-4 grid grid-cols-2 gap-2.5 sm:gap-4 lg:order-none lg:col-span-2 lg:grid-cols-1 lg:grid-rows-[168px_1fr]">
            {/* Location Pin Pad */}
            <button
              type="button"
              onClick={() => {
                playClick(620);
                setOledStatus("LOC // NEW DELHI, IN");
                setActiveModal("location");
              }}
              aria-label="Location"
              className="group flex h-[120px] items-center justify-center rounded-[16px] border border-[var(--cb-border)] bg-[var(--cb-panel)] text-[var(--cb-text)] transition-all duration-[250ms] hover:border-[var(--cb-accent)] hover:text-[var(--cb-accent)] active:scale-[0.97] motion-reduce:transition-none sm:h-[140px] lg:h-auto [@media(pointer:fine)]:cursor-none"
            >
              <svg
                viewBox="0 0 48 48"
                className="h-11 w-11 transition-transform duration-200 group-hover:scale-105 sm:h-14 sm:w-14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
              >
                <path d="M24 42s13-11.2 13-22a13 13 0 1 0-26 0c0 10.8 13 22 13 22z" />
                <circle cx="24" cy="20" r="5" />
              </svg>
            </button>

            {/* Vertical Fader Pad */}
            <div className="flex h-[120px] items-center justify-center rounded-[16px] border border-[var(--cb-border)] bg-[var(--cb-panel)] p-3 transition-colors duration-[250ms] motion-reduce:transition-none sm:h-[140px] sm:p-4 lg:h-auto">
              <div
                ref={faderTrackRef}
                onPointerDown={handleFaderPointerDown}
                onPointerMove={handleFaderPointerMove}
                role="slider"
                aria-label="OLED Color Fader"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(faderValue * 100)}
                tabIndex={0}
                className="relative flex h-full min-h-[70px] w-12 touch-none items-center justify-center lg:h-[82%] [@media(pointer:fine)]:cursor-none"
              >
                <div className="h-full w-[5px] rounded-full bg-[var(--cb-bg)] ring-1 ring-[var(--cb-border)] transition-colors duration-[250ms] motion-reduce:transition-none" />
                <div
                  style={{ bottom: `calc(${faderValue * 100}% - 10px)` }}
                  className="pointer-events-none absolute left-1/2 h-5 w-7 -translate-x-1/2 rounded-[3px] border border-[var(--cb-text)] bg-[var(--cb-panel)] shadow-md transition-colors duration-[250ms] motion-reduce:transition-none"
                >
                  <div className="mx-auto mt-[8px] h-[1.5px] w-4 bg-[var(--cb-text)] transition-colors duration-[250ms] motion-reduce:transition-none" />
                </div>
              </div>
            </div>
          </div>

          {/* SECOND COLUMN (Phone, REC, PLAY, Rotary Knob) */}
          <div className="order-3 grid grid-cols-4 gap-2 sm:gap-4 lg:order-none lg:col-span-2 lg:grid-cols-1 lg:grid-rows-[168px_1fr_1fr_168px]">
            {/* Phone Pad */}
            <button
              type="button"
              onClick={() => {
                playClick(660);
                setOledStatus("DIRECT // BOOK A CALL");
                setActiveModal("phone");
              }}
              aria-label="Phone"
              className="group flex aspect-square items-center justify-center rounded-[14px] border border-[var(--cb-border)] bg-[var(--cb-panel)] text-[var(--cb-text)] transition-all duration-[250ms] hover:border-[var(--cb-accent)] hover:text-[var(--cb-accent)] active:scale-[0.97] motion-reduce:transition-none sm:rounded-[16px] lg:aspect-auto [@media(pointer:fine)]:cursor-none"
            >
              <svg
                viewBox="0 0 48 48"
                className="h-8 w-8 transition-transform duration-200 group-hover:rotate-[-6deg] sm:h-12 sm:w-12 lg:h-14 lg:w-14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M13 10c2.5-1.5 5.2-.3 6.8 2.1l2.1 3.3c1.1 1.7.8 3.9-.7 5.2l-1.9 1.6a19.5 19.5 0 0 0 6.5 6.5l1.6-1.9c1.3-1.5 3.5-1.8 5.2-.7l3.3 2.1c2.4 1.6 3.6 4.3 2.1 6.8-1.5 2.5-4.7 4-7.8 3.4-9.6-1.9-18.7-11-20.6-20.6-.6-3.1.9-6.3 3.4-7.8z" />
              </svg>
            </button>

            {/* REC Circular Button */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={toggleRecording}
                className={`flex aspect-square w-full max-w-[152px] items-center justify-center rounded-full border font-mono text-xs font-medium tracking-[0.12em] transition-all duration-[250ms] active:scale-95 motion-reduce:transition-none sm:text-sm [@media(pointer:fine)]:cursor-none ${isRecording
                  ? "border-[var(--cb-accent)] bg-[var(--cb-text)] text-[var(--cb-bg)]"
                  : "border-[var(--cb-border)] bg-[var(--cb-panel)] text-[var(--cb-text)] hover:border-[var(--cb-accent)]"
                  }`}
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full bg-[var(--cb-accent)] ${isRecording ? "animate-pulse" : "opacity-80"
                      }`}
                  />
                  {isRecording ? "STOP" : "REC"}
                </span>
              </button>
            </div>

            {/* PLAY Circular Button */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={togglePlay}
                className={`flex aspect-square w-full max-w-[152px] items-center justify-center rounded-full border font-mono text-xs font-medium tracking-[0.12em] transition-all duration-[250ms] active:scale-95 motion-reduce:transition-none sm:text-sm [@media(pointer:fine)]:cursor-none ${isPlaying
                  ? "border-[var(--cb-text)] bg-[var(--cb-text)] text-[var(--cb-bg)]"
                  : "border-[var(--cb-border)] bg-[var(--cb-panel)] text-[var(--cb-text)] hover:border-[var(--cb-accent)]"
                  }`}
              >
                PLAY
              </button>
            </div>

            {/* Rotary Knob */}
            <div className="relative flex items-center justify-center pb-2">
              <div
                ref={knobRef}
                onPointerDown={handleKnobPointerDown}
                role="slider"
                aria-label="Filter Cutoff Knob"
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={Math.round(knobAngle)}
                tabIndex={0}
                style={{ transform: `rotate(${knobAngle}deg)` }}
                className="relative flex aspect-square w-full max-w-[82px] touch-none items-center justify-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-panel)] transition-colors duration-[250ms] hover:border-[var(--cb-accent)] motion-reduce:transition-none sm:max-w-[110px] lg:max-w-[126px] [@media(pointer:fine)]:cursor-none"
              >
                <span className="absolute top-2 h-2 w-2 rounded-full bg-[var(--cb-text)] transition-colors duration-[250ms] motion-reduce:transition-none sm:top-2.5 sm:h-2.5 sm:w-2.5" />
              </div>
              <div className="pointer-events-none absolute bottom-0 h-2.5 w-[1.5px] bg-[var(--cb-muted)] transition-colors duration-[250ms] motion-reduce:transition-none sm:h-3" />
            </div>
          </div>

          {/* CENTER AREA (OLED Screen + CONTACT / WORK + 4 Social Icons) */}
          <div className="order-1 flex flex-col gap-2.5 sm:gap-4 lg:order-none lg:col-span-5">
            {/* OLED Screen */}
            <div
              style={{
                backgroundColor: oledPalette.bg,
                color: oledPalette.ink,
              }}
              className="relative flex h-[178px] flex-col justify-between overflow-hidden rounded-[16px] border border-[var(--cb-border)] p-3 transition-colors duration-[250ms] motion-reduce:transition-none sm:h-[235px] sm:rounded-[18px] sm:p-3.5 lg:h-[260px]"
            >
              {/* Top status bar */}
              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-0.5">
                  <div
                    style={{ borderColor: oledPalette.ink }}
                    className="flex h-3 w-6 items-center gap-[1.5px] border p-[1.5px]"
                  >
                    <div
                      style={{ backgroundColor: oledPalette.ink }}
                      className="h-full w-1"
                    />
                    <div
                      style={{ backgroundColor: oledPalette.ink }}
                      className="h-full w-1"
                    />
                    <div
                      style={{ backgroundColor: oledPalette.ink }}
                      className="h-full w-1"
                    />
                  </div>
                  <div
                    style={{ backgroundColor: oledPalette.ink }}
                    className="h-1.5 w-[2px]"
                  />
                </div>

                <div className="flex items-end gap-[2px]">
                  <span
                    style={{ backgroundColor: oledPalette.ink }}
                    className="h-1.5 w-[2.5px]"
                  />
                  <span
                    style={{ backgroundColor: oledPalette.ink }}
                    className="h-2.5 w-[2.5px]"
                  />
                  <span
                    style={{ backgroundColor: oledPalette.ink }}
                    className="h-3.5 w-[2.5px]"
                  />
                  <span
                    style={{ backgroundColor: oledPalette.ink }}
                    className="h-4.5 w-[2.5px]"
                  />
                </div>
              </div>

              {/* OLED Wordmark Canvas */}
              <OledWordmark
                isPlaying={isPlaying}
                energyRef={energyRef}
                faderValue={faderValue}
                themePalette={themeOledPalette}
                glitchSignal={glitchSignal}
              />

              {/* Bottom OLED metadata */}
              <div className="relative z-10 flex items-end justify-between font-mono text-[9px] tracking-[0.08em] uppercase sm:text-[10px]">
                <div className="flex flex-col gap-0.5">
                  <span className="opacity-80">{oledStatus}</span>
                  <span className="tabular-nums">{clockStr}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    setOledStatus(next ? "AUDIO // MUTED" : "AUDIO // ACTIVE");
                  }}
                  aria-label={muted ? "Unmute audio" : "Mute audio"}
                  className="rounded p-1 transition-opacity hover:opacity-75 [@media(pointer:fine)]:cursor-none"
                >
                  {muted ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* CONTACT & WORK Large Pads */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                <a
                  href="https://mail.google.com/mail/?view=cm&to=shauryaa104@gmail.com"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    playClick(700);
                    setOledStatus("OPEN // GMAIL COMPOSE");
                  }}
                  className="group relative flex h-[104px] items-center justify-center overflow-hidden rounded-[16px] border border-[var(--cb-border)] bg-[var(--cb-panel)] font-mono text-sm font-medium tracking-[0.14em] text-[var(--cb-text)] transition-colors duration-[250ms] hover:border-[var(--cb-accent)] active:scale-[0.98] motion-reduce:transition-none sm:h-[160px] sm:rounded-[18px] sm:text-xl lg:h-[184px] [@media(pointer:fine)]:cursor-none"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 origin-bottom scale-y-0 bg-[var(--cb-text)] transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:origin-top group-hover:scale-y-100 motion-reduce:transition-none"
                  />
                  <span className="relative z-10 transition-colors duration-300 group-hover:text-[var(--cb-bg)] motion-reduce:transition-none">
                    CONTACT
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard("shauryaa104@gmail.com", "EMAIL")
                  }
                  className="flex items-center gap-1.5 px-1 text-left font-mono text-[9px] tracking-[0.08em] text-[var(--cb-muted)] uppercase transition-colors duration-[250ms] hover:text-[var(--cb-text)] motion-reduce:transition-none [@media(pointer:fine)]:cursor-none"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--cb-accent)] transition-colors duration-[250ms] motion-reduce:transition-none" />
                  <span className="truncate">
                    {copiedText === "shauryaa104@gmail.com"
                      ? "COPIED TO CLIPBOARD"
                      : "SHAURYAA104@GMAIL.COM"}
                  </span>
                </button>
              </div>

              <div className="flex min-w-0 flex-col gap-1.5">
                <Link
                  href="/work"
                  onClick={() => {
                    playClick(720);
                    setOledStatus("ROUTE // WORK");
                  }}
                  className="group relative flex h-[104px] items-center justify-center overflow-hidden rounded-[16px] border border-[var(--cb-border)] bg-[var(--cb-panel)] font-mono text-sm font-medium tracking-[0.14em] text-[var(--cb-text)] transition-colors duration-[250ms] hover:border-[var(--cb-accent)] active:scale-[0.98] motion-reduce:transition-none sm:h-[160px] sm:rounded-[18px] sm:text-xl lg:h-[184px] [@media(pointer:fine)]:cursor-none"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 origin-bottom scale-y-0 bg-[var(--cb-text)] transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:origin-top group-hover:scale-y-100 motion-reduce:transition-none"
                  />
                  <span className="relative z-10 transition-colors duration-300 group-hover:text-[var(--cb-bg)] motion-reduce:transition-none">
                    WORK
                  </span>
                </Link>
                <Link
                  href="/work"
                  onClick={() => playClick(720)}
                  className="flex items-center gap-1.5 px-1 text-left font-mono text-[9px] tracking-[0.08em] text-[var(--cb-muted)] uppercase transition-colors duration-[250ms] hover:text-[var(--cb-text)] motion-reduce:transition-none [@media(pointer:fine)]:cursor-none"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--cb-accent)] transition-colors duration-[250ms] motion-reduce:transition-none" />
                  <span className="truncate">SELECTED PROJECTS</span>
                </Link>
              </div>
            </div>

            {/* 4 Social Icon Pads */}
            <div className="grid grid-cols-4 gap-2 sm:gap-4">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.name}
                  onMouseEnter={() => setOledStatus(`LINK // ${social.name}`)}
                  onClick={() => playClick(640)}
                  className="flex aspect-square items-center justify-center rounded-[14px] border border-[var(--cb-border)] bg-[var(--cb-panel)] text-[var(--cb-text)] transition-all duration-[250ms] hover:border-[var(--cb-text)] hover:bg-[var(--cb-text)] hover:text-[var(--cb-bg)] active:scale-95 motion-reduce:transition-none sm:rounded-[16px] [@media(pointer:fine)]:cursor-none"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* RIGHT AREA (Smiley, Speaker Grille, SPOTIFY, DRUM, THEME Dial) */}
          <div className="order-2 flex flex-col gap-2.5 sm:gap-4 lg:order-none lg:col-span-3">
            {/* Top row: Winking Smiley + Speaker Grille */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              {/* Animated Smiley / Icon Pad */}
              <SmileyPad
                onCycle={(name) => {
                  playClick(880);
                  setOledStatus(`ICON // ${name}`);
                }}
              />

              {/* Speaker Grille */}
              <button
                type="button"
                onClick={() => {
                  playSample();
                  setOledStatus("SPEAKER // TEST TONE");
                }}
                aria-label="Speaker Grille"
                className="group flex aspect-square items-center justify-center rounded-[16px] border border-transparent p-2 transition-all duration-[250ms] hover:border-[var(--cb-border)] hover:bg-[var(--cb-panel)] active:scale-95 motion-reduce:transition-none [@media(pointer:fine)]:cursor-none"
              >
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {Array.from({ length: 49 }).map((_, idx) => {
                    const row = Math.floor(idx / 7);
                    const col = idx % 7;
                    const isCorner =
                      (row === 0 || row === 6) && (col === 0 || col === 6);
                    return (
                      <span
                        key={idx}
                        className={`h-1.5 w-1.5 rounded-full transition-colors duration-[250ms] motion-reduce:transition-none sm:h-2 sm:w-2 ${isCorner
                          ? "bg-transparent"
                          : "bg-[var(--cb-border)] group-hover:bg-[var(--cb-muted)]"
                          }`}
                      />
                    );
                  })}
                </div>
              </button>
            </div>

            {/* Middle row: SPOTIFY Pad + DRUM */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div
                className={`relative flex h-[112px] min-w-0 flex-col justify-between overflow-hidden rounded-[16px] border bg-[var(--cb-panel)] p-2.5 font-mono text-[var(--cb-text)] transition-all duration-[250ms] motion-reduce:transition-none sm:h-[132px] sm:rounded-[18px] sm:p-3.5 lg:h-[146px] ${
                  spotifyPlaying
                    ? "border-[#1DB954]/55 shadow-[0_0_24px_rgba(29,185,84,0.14)]"
                    : "border-[var(--cb-border)] hover:border-[#1DB954]/40"
                }`}
              >
                {/* Subtle Spotify green corner wash */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-8 -right-8 h-20 w-20 rounded-full bg-[#1DB954]/10 blur-xl"
                />

                <div className="relative z-10 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-3.5 w-3.5 shrink-0 text-[#1DB954]"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.59 14.42a.62.62 0 0 1-.86.21c-2.35-1.44-5.31-1.76-8.79-.96a.62.62 0 1 1-.28-1.21c3.81-.87 7.08-.5 9.72 1.11.29.18.39.56.21.85zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.17a.78.78 0 0 1-.45-1.49c3.63-1.1 8.15-.57 11.23 1.33.36.22.48.7.26 1.07zm.1-2.83c-3.23-1.92-8.56-2.1-11.64-1.16a.93.93 0 1 1-.54-1.78c3.54-1.08 9.42-.87 13.13 1.33a.93.93 0 0 1-.95 1.61z" />
                    </svg>
                    <span className="text-[9px] tracking-[0.12em] text-[#1DB954] uppercase">
                      SPOTIFY
                    </span>
                  </div>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      spotifyPlaying
                        ? "animate-pulse bg-[#1DB954] shadow-[0_0_8px_#1DB954]"
                        : "bg-[#1DB954]/35"
                    }`}
                  />
                </div>

                <div className="relative z-10 truncate text-[10px] font-medium tracking-[0.06em] uppercase sm:text-[11px]">
                  {TRACKS[trackIndex].title}
                </div>

                <div className="relative z-10 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={handleSpotifyPrev}
                    aria-label="Previous track"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-bg)] text-[var(--cb-text)] transition-colors duration-[250ms] hover:border-[#1DB954] hover:text-[#1DB954] active:scale-90 motion-reduce:transition-none sm:h-8 sm:w-8 [@media(pointer:fine)]:cursor-none"
                  >
                    <SkipBack className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSpotifyToggle}
                    aria-label={spotifyPlaying ? "Pause Spotify" : "Play Spotify"}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#1DB954] bg-[#1DB954] text-[#050505] shadow-[0_0_16px_rgba(29,185,84,0.3)] transition-transform hover:scale-105 active:scale-90 sm:h-9 sm:w-9 [@media(pointer:fine)]:cursor-none"
                  >
                    {spotifyPlaying ? (
                      <Pause className="h-3 w-3 fill-current sm:h-3.5 sm:w-3.5" />
                    ) : (
                      <Play className="h-3 w-3 translate-x-[0.5px] fill-current sm:h-3.5 sm:w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleSpotifyNext}
                    aria-label="Next track"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-bg)] text-[var(--cb-text)] transition-colors duration-[250ms] hover:border-[#1DB954] hover:text-[#1DB954] active:scale-90 motion-reduce:transition-none sm:h-8 sm:w-8 [@media(pointer:fine)]:cursor-none"
                  >
                    <SkipForward className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={playDrum}
                className="flex h-[112px] items-center justify-center rounded-[16px] border border-[var(--cb-border)] bg-[var(--cb-panel)] font-mono text-xs font-medium tracking-[0.12em] text-[var(--cb-text)] transition-all duration-[250ms] hover:border-[var(--cb-accent)] hover:text-[var(--cb-accent)] active:scale-95 motion-reduce:transition-none sm:h-[132px] sm:rounded-[18px] sm:text-sm lg:h-[146px] [@media(pointer:fine)]:cursor-none"
              >
                DRUM
              </button>
            </div>

            {/* Compact Visible Spotify Embed Panel */}
            <div className="overflow-hidden rounded-[16px] border border-[var(--cb-border)] bg-[var(--cb-panel)] transition-colors duration-[250ms] motion-reduce:transition-none">
              {spotifyUnavailable ? (
                <div className="flex h-[80px] items-center justify-center font-mono text-[10px] tracking-[0.1em] text-[var(--cb-muted)] uppercase">
                  SPOTIFY // UNAVAILABLE
                </div>
              ) : (
                <div ref={spotifyEmbedRef} className="min-h-[80px] w-full" />
              )}
            </div>

            {/* Bottom-right THEME Dial */}
            <div className="relative flex min-h-[192px] flex-1 items-center justify-center py-1 sm:min-h-[210px] sm:py-2">
              <div
                ref={dialRef}
                className="relative flex h-[186px] w-[186px] items-center justify-center sm:h-[224px] sm:w-[224px] lg:h-[238px] lg:w-[238px]"
              >
                <svg
                  viewBox="0 0 200 200"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <defs>
                    <path
                      id="themeRingText"
                      d="M 100, 100 m -84, 0 a 84,84 0 1,1 168,0 a 84,84 0 1,1 -168,0"
                    />
                  </defs>
                  {/* 4 position ticks around the dial */}
                  {DIAL_ANGLES.map((deg, idx) => {
                    const rad = ((deg - 90) * Math.PI) / 180;
                    const x1 = 100 + Math.cos(rad) * 74;
                    const y1 = 100 + Math.sin(rad) * 74;
                    const x2 = 100 + Math.cos(rad) * 80;
                    const y2 = 100 + Math.sin(rad) * 80;
                    const isCurrent = idx === themeIndex;
                    return (
                      <line
                        key={deg}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={
                          isCurrent ? "var(--cb-accent)" : "var(--cb-muted)"
                        }
                        strokeWidth={isCurrent ? "2.2" : "1.2"}
                        strokeLinecap="round"
                      />
                    );
                  })}
                  <text
                    fill="var(--cb-muted)"
                    fontSize="8.4"
                    fontWeight="500"
                    letterSpacing="2.2"
                    className="font-mono uppercase transition-colors duration-[250ms] motion-reduce:transition-none"
                  >
                    <textPath href="#themeRingText" startOffset="23%">
                      TURN TO REPAINT THE BOARD
                    </textPath>
                  </text>
                </svg>

                {/* Middle rotatable ring with pointer */}
                <div
                  style={{ transform: `rotate(${currentDialAngle}deg)` }}
                  className={`relative flex h-[134px] w-[134px] items-center justify-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-bg)] sm:h-[164px] sm:w-[164px] lg:h-[176px] lg:w-[176px] ${dialDragAngle === null
                    ? "transition-[transform,background-color,border-color] duration-[250ms] motion-reduce:transition-none"
                    : "transition-colors duration-[250ms] motion-reduce:transition-none"
                    }`}
                >
                  {/* Small pointer on middle ring */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2 left-1/2 h-3 w-[2px] -translate-x-1/2 rounded-full bg-[var(--cb-accent)] transition-colors duration-[250ms] motion-reduce:transition-none"
                  />
                </div>

                {/* Inner focusable MODE button (kept unrotated) */}
                <button
                  type="button"
                  onPointerDown={handleDialPointerDown}
                  onKeyDown={handleDialKeyDown}
                  aria-label={`Theme mode: ${activeTheme.name}. Click, drag, or use arrow keys to change.`}
                  className="absolute flex h-[78px] w-[78px] touch-none items-center justify-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-panel)] font-mono text-xs font-medium tracking-[0.12em] text-[var(--cb-text)] transition-all duration-[250ms] hover:border-[var(--cb-accent)] hover:bg-[var(--cb-text)] hover:text-[var(--cb-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cb-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--cb-bg)] active:scale-95 motion-reduce:transition-none sm:h-[96px] sm:w-[96px] sm:text-sm lg:h-[104px] lg:w-[104px] [@media(pointer:fine)]:cursor-none"
                >
                  MODE
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-right Hardware Serial Label */}
      <div className="mt-3 flex w-full max-w-[1440px] items-center justify-between px-2 font-mono text-[9px] tracking-[0.12em] text-[var(--cb-muted)] uppercase transition-colors duration-[250ms] motion-reduce:transition-none sm:text-[10px]">
        <span>EXPERIMENT &gt; FORMULA</span>
        <span>ANALOGUE CONTACT BOARD - A-01</span>
      </div>

      {/* Modular Patch Modal Overlay */}
      {activeModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[var(--cb-bg)]/80 p-4 backdrop-blur-md"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="relative w-full max-w-[460px] overflow-hidden rounded-[22px] border border-[var(--cb-border)] bg-[var(--cb-panel)] p-6 text-[var(--cb-text)] shadow-2xl transition-colors duration-[250ms] motion-reduce:transition-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Corner hardware screws */}
            <span
              aria-hidden="true"
              className="absolute top-3 left-3 h-1.5 w-1.5 rounded-full bg-[var(--cb-border)] ring-1 ring-[var(--cb-muted)]"
            />
            <span
              aria-hidden="true"
              className="absolute top-3 right-3 h-1.5 w-1.5 rounded-full bg-[var(--cb-border)] ring-1 ring-[var(--cb-muted)]"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-3 left-3 h-1.5 w-1.5 rounded-full bg-[var(--cb-border)] ring-1 ring-[var(--cb-muted)]"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-3 right-3 h-1.5 w-1.5 rounded-full bg-[var(--cb-border)] ring-1 ring-[var(--cb-muted)]"
            />

            {/* Module Header */}
            <div className="mb-5 flex items-center justify-between border-b border-[var(--cb-border)] pt-1 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--cb-accent)]" />
                <span className="font-mono text-[10.5px] font-medium tracking-[0.16em] text-[var(--cb-text)] uppercase">
                  <ScrambleText
                    text={
                      activeModal === "contact"
                        ? "PATCH // DIRECT MESSAGE"
                        : activeModal === "jobs"
                          ? "PATCH // JOBS & COLLAB"
                          : activeModal === "location"
                            ? "PATCH // COORDINATES"
                            : "PATCH // VOICE LINE"
                    }
                    duration={550}
                    resolvedClassName="text-[var(--cb-text)]"
                    scrambledClassName="text-[var(--cb-muted)]"
                  />
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick(480);
                  setActiveModal(null);
                }}
                aria-label="Close modal"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-bg)] text-[var(--cb-muted)] transition-all duration-[250ms] hover:border-[var(--cb-text)] hover:bg-[var(--cb-text)] hover:text-[var(--cb-bg)] motion-reduce:transition-none [@media(pointer:fine)]:cursor-none"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {(activeModal === "contact" || activeModal === "jobs") && (
              <form onSubmit={handleFormSubmit} className="flex flex-col gap-3.5">
                <div className="rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] px-3.5 py-2.5 font-mono text-[10px] leading-relaxed tracking-[0.04em] text-[var(--cb-muted)]">
                  {activeModal === "contact"
                    ? "Route a transmission directly below or launch Gmail to shauryaa104@gmail.com."
                    : "Open for creative engineering, interactive web, and select product roles."}
                </div>

                <div className="flex flex-col gap-1">
                  <label className="px-1 font-mono text-[9px] tracking-[0.14em] text-[var(--cb-muted)] uppercase">
                    CH.01 // SENDER_NAME
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="YOUR NAME"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData((d) => ({ ...d, name: e.target.value }))
                    }
                    className="rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--cb-text)] placeholder-[var(--cb-muted)] outline-none transition-colors duration-[250ms] focus:border-[var(--cb-accent)] motion-reduce:transition-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="px-1 font-mono text-[9px] tracking-[0.14em] text-[var(--cb-muted)] uppercase">
                    CH.02 // RETURN_ADDR
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="YOUR EMAIL"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData((d) => ({ ...d, email: e.target.value }))
                    }
                    className="rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--cb-text)] placeholder-[var(--cb-muted)] outline-none transition-colors duration-[250ms] focus:border-[var(--cb-accent)] motion-reduce:transition-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="px-1 font-mono text-[9px] tracking-[0.14em] text-[var(--cb-muted)] uppercase">
                    CH.03 // PAYLOAD
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder={
                      activeModal === "jobs"
                        ? "ROLE / PROJECT DETAILS"
                        : "MESSAGE"
                    }
                    value={formData.message}
                    onChange={(e) =>
                      setFormData((d) => ({ ...d, message: e.target.value }))
                    }
                    className="resize-none rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--cb-text)] placeholder-[var(--cb-muted)] outline-none transition-colors duration-[250ms] focus:border-[var(--cb-accent)] motion-reduce:transition-none"
                  />
                </div>

                <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="submit"
                    className="flex items-center justify-center gap-2 rounded-[12px] border border-[var(--cb-text)] bg-[var(--cb-text)] py-2.5 font-mono text-[11px] font-medium tracking-[0.12em] text-[var(--cb-bg)] uppercase transition-opacity hover:opacity-90 active:scale-[0.98] [@media(pointer:fine)]:cursor-none"
                  >
                    {formSent ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>TRANSMITTED</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        <span>TRANSMIT</span>
                      </>
                    )}
                  </button>

                  <a
                    href="https://mail.google.com/mail/?view=cm&to=shauryaa104@gmail.com"
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => playClick(740)}
                    className="flex items-center justify-center rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] py-2.5 font-mono text-[11px] tracking-[0.12em] text-[var(--cb-text)] uppercase transition-colors duration-[250ms] hover:border-[var(--cb-accent)] motion-reduce:transition-none [@media(pointer:fine)]:cursor-none"
                  >
                    OPEN GMAIL
                  </a>
                </div>
              </form>
            )}

            {activeModal === "location" && (
              <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
                <div className="col-span-2 rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] p-3.5">
                  <div className="text-[9px] tracking-[0.12em] text-[var(--cb-muted)]">
                    BASE STATION
                  </div>
                  <div className="mt-1 text-sm font-medium text-[var(--cb-text)]">
                    NEW DELHI, INDIA
                  </div>
                  <div className="mt-1 text-[10px] text-[var(--cb-muted)]">
                    28.6139° N, 77.2090° E
                  </div>
                </div>
                <div className="rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] p-3.5">
                  <div className="text-[9px] tracking-[0.12em] text-[var(--cb-muted)]">
                    TIMEZONE
                  </div>
                  <div className="mt-1 text-[var(--cb-text)]">IST (UTC+05:30)</div>
                </div>
                <div className="rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] p-3.5">
                  <div className="text-[9px] tracking-[0.12em] text-[var(--cb-muted)]">
                    STATUS
                  </div>
                  <div className="mt-1 text-[var(--cb-accent)]">ONLINE</div>
                </div>
              </div>
            )}

            {activeModal === "phone" && (
              <div className="space-y-3.5 font-mono text-xs">
                <div className="rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] px-3.5 py-2.5 text-[10px] leading-relaxed tracking-[0.04em] text-[var(--cb-muted)]">
                  Prefer a quick call? Open the Contact Patch or email{" "}
                  <span className="text-[var(--cb-text)]">
                    shauryaa104@gmail.com
                  </span>{" "}
                  to schedule a 15-min sync.
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      playClick(700);
                      setActiveModal("contact");
                    }}
                    className="rounded-[12px] border border-[var(--cb-text)] bg-[var(--cb-text)] py-2.5 font-mono text-[11px] font-medium tracking-[0.12em] text-[var(--cb-bg)] uppercase transition-opacity hover:opacity-90 [@media(pointer:fine)]:cursor-none"
                  >
                    OPEN PATCH
                  </button>
                  <a
                    href="https://mail.google.com/mail/?view=cm&to=shauryaa104@gmail.com"
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => playClick(740)}
                    className="flex items-center justify-center rounded-[12px] border border-[var(--cb-border)] bg-[var(--cb-bg)] py-2.5 font-mono text-[11px] tracking-[0.12em] text-[var(--cb-text)] uppercase transition-colors duration-[250ms] hover:border-[var(--cb-accent)] motion-reduce:transition-none [@media(pointer:fine)]:cursor-none"
                  >
                    OPEN GMAIL
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
