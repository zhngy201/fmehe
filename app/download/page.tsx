'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

interface AppItem {
  id: number;
  name: string;
  version: string;
  size?: string;
  description?: string;
  changelog?: string;
  download_url: string;
  created_at?: string;
}

const PALETTE = [
  '#FFD700', '#FF3B5C', '#FF7AB8', '#4FD8FF',
  '#B77CFF', '#FFF08A', '#FF9F43', '#5CFFB8',
];

const LUCKY_SIGNS = [
  '🧧 新年第一签：资源满满，下载不卡',
  '🎉 新年第一签：文章篇篇爆，文件秒秒传',
  '✨ 新年第一签：代码不报错，部署一次绿',
  '🌟 新年第一签：所愿皆所得，所行化坦途',
  '🔥 新年第一签：流量滚滚来，服务器稳如狗',
  '🍀 新年第一签：bug 全清空，好运拉满格',
];

const BLESS_TEXTS = ['新年快乐', '万事如意', '心想事成', '大吉大利', '阖家幸福'];

const MAX_TEXT_POINTS = 560;
const MAX_CD_POINTS = 260;

const FLY_END = 1.5;
const CROSS_END = 2.0;
const STABLE_END = 4.8;
const FADE_END = 6.5;

const CD_FLY_END = 0.42;
const CD_CROSS_END = 0.60;
const CD_HOLD_END = 0.88;
const CD_FADE_END = 1.12;

type Kind = 'peony' | 'chrysanthemum' | 'willow' | 'ring' | 'heart';

type BurstParticle = {
  x: number; y: number;
  vx: number; vy: number;
  alpha: number; decay: number;
  color: string;
  size: number;
  gravity: number;
  drag: number;
  trailLen: number;
  trail: { x: number; y: number }[];
};

type MarsParticle = {
  sx: number; sy: number;
  cx: number; cy: number;
  tx: number; ty: number;
  elapsed: number;
  duration: number;
  delay: number;
  color: string;
  size: number;
  trail: { x: number; y: number }[];
  targetEl: HTMLElement | null;
  isMain: boolean;
  blockIndex: number;
};

type Flash = {
  x: number; y: number;
  color: string;
  bornAt: number;
  life: number;
  size: number;
};

type Ripple = {
  x: number; y: number;
  color: string;
  bornAt: number;
  life: number;
  maxR: number;
};

type Confetti = {
  x: number; y: number;
  vx: number; vy: number;
  size: number;
  rot: number;
  vr: number;
  color: string;
  life: number;
  bornAt: number;
  sway: number;
};

type BgFirework = {
  startX: number; startY: number;
  targetX: number; targetY: number;
  riseElapsed: number;
  riseDuration: number;
  color: string;
  kind: Kind;
  exploded: boolean;
  explodedAt: number;
  particles: BurstParticle[];
  trail: { x: number; y: number }[];
  innerBurstAt: number;
  innerDone: boolean;
  innerColor: string;
};

type TextParticle = {
  sx: number; sy: number;
  cx: number; cy: number;
  tx: number; ty: number;
  elapsed: number;
  duration: number;
  delay: number;
  color: string;
  size: number;
  trail: { x: number; y: number }[];
  trailLen: number;
};

type StarDust = {
  x: number; y: number;
  vx: number; vy: number;
  size: number;
  bornAt: number;
  life: number;
  color: string;
  swayPhase: number;
};

type FadeParticle = {
  x: number; y: number;
  vx: number; vy: number;
  size: number;
  color: string;
  trail: { x: number; y: number }[];
};

type SparkOnText = {
  baseX: number; baseY: number;
  phase: number;
  color: string;
  size: number;
  speed: number;
};

type TextFirework = {
  particles: TextParticle[];
  starDusts: StarDust[];
  fadeParticles: FadeParticle[];
  sparks: SparkOnText[];
  fadeInit: boolean;
  lastAmbientAt: number;
  bornAt: number;
  text: string;
  centerX: number;
  centerY: number;
  isCountdown: boolean;
};

const textPointCache = new Map<string, { x: number; y: number }[]>();
const textImageCache = new Map<string, { sharp: HTMLCanvasElement; glow: HTMLCanvasElement }>();

let audioCtx: AudioContext | null = null;

function ensureAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function sfxTick() {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.exponentialRampToValueAtTime(480, now + 0.08);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.06, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

function sfxBoom() {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.26);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.42);
}

function sfxBell() {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.03);
    gain.gain.setValueAtTime(0.0001, now + i * 0.03);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.03 + i * 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now + i * 0.03);
    osc.stop(now + 2.0);
  });
}

function getTextImages(
  text: string, w: number, h: number, cx: number, cy: number, isCountdown = false
) {
  const key = `${text}|${w}|${h}|${Math.round(cx)}|${Math.round(cy)}|${isCountdown ? 'c' : 'b'}`;
  const cached = textImageCache.get(key);
  if (cached) return cached;

  const maxWidth = isCountdown ? Math.min(w * 0.42, 460) : Math.min(w * 0.68, 720);
  const fontSize = isCountdown
    ? Math.min(maxWidth, 360)
    : Math.min(maxWidth / text.length, 122);
  const fontStr = `900 ${fontSize}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;

  const sharp = document.createElement('canvas');
  sharp.width = w;
  sharp.height = h;
  const sctx = sharp.getContext('2d');
  if (!sctx) return null;
  sctx.font = fontStr;
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';

  if (isCountdown) {
    sctx.fillStyle = '#FFFFFF';
    sctx.fillText(text, cx, cy);
    sctx.fillStyle = '#FFD700';
    sctx.globalAlpha = 0.65;
    sctx.fillText(text, cx, cy);
    sctx.globalAlpha = 1;
  } else {
    const grad = sctx.createLinearGradient(
      cx - fontSize * text.length * 0.5, cy,
      cx + fontSize * text.length * 0.5, cy
    );
    grad.addColorStop(0, '#FFE8A3');
    grad.addColorStop(0.3, '#FFD700');
    grad.addColorStop(0.65, '#FF7AB8');
    grad.addColorStop(1, '#B77CFF');
    sctx.fillStyle = grad;
    sctx.fillText(text, cx, cy);
  }

  const glow = document.createElement('canvas');
  glow.width = w;
  glow.height = h;
  const gctx = glow.getContext('2d');
  if (!gctx) return null;
  gctx.font = fontStr;
  gctx.textAlign = 'center';
  gctx.textBaseline = 'middle';
  gctx.shadowColor = isCountdown ? '#FF8A00' : '#FFB700';
  gctx.shadowBlur = fontSize * (isCountdown ? 0.65 : 0.55);
  gctx.fillStyle = isCountdown ? '#FF9F43' : '#FFD700';
  gctx.fillText(text, cx, cy);
  gctx.fillText(text, cx, cy);

  const result = { sharp, glow };
  textImageCache.set(key, result);
  return result;
}

function getTextPoints(
  text: string, w: number, h: number, cx: number, cy: number, isCountdown = false
) {
  const key = `${text}|${w}|${h}|${Math.round(cx)}|${Math.round(cy)}|${isCountdown ? 'c' : 'b'}`;
  const cached = textPointCache.get(key);
  if (cached) return cached;

  const maxWidth = isCountdown ? Math.min(w * 0.42, 460) : Math.min(w * 0.68, 720);
  const fontSize = isCountdown
    ? Math.min(maxWidth, 360)
    : Math.min(maxWidth / text.length, 122);

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return [];

  octx.fillStyle = '#fff';
  octx.font = `900 ${fontSize}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillText(text, cx, cy);

  const img = octx.getImageData(0, 0, w, h).data;
  const step = isCountdown ? 4 : 3;
  const raw: { x: number; y: number }[] = [];

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (img[(y * w + x) * 4 + 3] > 90) raw.push({ x, y });
    }
  }

  const limit = isCountdown ? MAX_CD_POINTS : MAX_TEXT_POINTS;
  let points = raw;
  if (raw.length > limit) {
    points = [];
    const ratio = raw.length / limit;
    for (let i = 0; i < limit; i++) {
      points.push(raw[Math.floor(i * ratio)]);
    }
  }

  textPointCache.set(key, points);
  return points;
}

export default function DownloadPage() {
  const [apps, setApps] = useState<AppItem[]>([]);
  const [clicked, setClicked] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [countdown, setCountdown] = useState({
    days: 0, hours: 0, minutes: 0, seconds: 0,
  });
  const [eggBanner, setEggBanner] = useState('');
  const [isNewYearDay, setIsNewYearDay] = useState(false);
  const [luckySign, setLuckySign] = useState('');
  const [eggMode, setEggMode] = useState(false);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const newYearTriggeredRef = useRef(false);
  const jan1TimerRef = useRef<number | null>(null);
  const lastHourRef = useRef<number>(-1);
  const lastSecondFiredRef = useRef<number>(-1);
  const previewRunningRef = useRef(false);
  const previewTimersRef = useRef<number[]>([]);
  const midnightTimersRef = useRef<number[]>([]);
  const bannerTimerRef = useRef<number | null>(null);
  const soundOnRef = useRef(true);

  const stateRef = useRef({
    started: false,
    bursts: [] as BurstParticle[],
    mars: [] as MarsParticle[],
    flashes: [] as Flash[],
    ripples: [] as Ripple[],
    confetti: [] as Confetti[],
    bgFireworks: [] as BgFirework[],
    textFireworks: [] as TextFirework[],
    nextBgTime: Infinity,
    bgLimit: 3,
    dense: false,
    spawnText: null as ((text: string) => void) | null,
    spawnCountdown: null as ((num: string) => void) | null,
    spawnMidnight: null as (() => void) | null,
    addRipple: null as ((x: number, y: number, color: string, maxR: number, life: number) => void) | null,
    triggerEntry: null as ((cx: number, cy: number, force?: boolean) => void) | null,
  });

  const nowInit = new Date();
  const newYearNum =
    nowInit.getMonth() === 0 && nowInit.getDate() === 1
      ? nowInit.getFullYear()
      : nowInit.getFullYear() + 1;

  useEffect(() => {
    fetch('/api/apps')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setApps(d); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const now = new Date();
    const isJan1 = now.getMonth() === 0 && now.getDate() === 1;
    setIsNewYearDay(isJan1);

    if (isJan1) {
      setCelebrating(true);
      setEggMode(true);
      setClicked(true);

      const key = `new-year-egg-${now.getFullYear()}`;
      try {
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, '1');
          const sign = LUCKY_SIGNS[Math.floor(Math.random() * LUCKY_SIGNS.length)];
          setLuckySign(sign);
          setEggBanner(sign);
          window.setTimeout(() => setEggBanner(''), 9000);
        }
      } catch {}

      lastHourRef.current = now.getHours();

      jan1TimerRef.current = window.setInterval(() => {
        const d = new Date();
        const h = d.getHours();
        if (h === lastHourRef.current) return;
        lastHourRef.current = h;
