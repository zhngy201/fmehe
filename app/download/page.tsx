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

const MAX_TEXT_POINTS = 620;
const MAX_COUNTDOWN_POINTS = 320;

// 祝福文字节奏
const FLY_END = 1.6;
const CROSS_END = 2.1;
const STABLE_END = 5.0;
const FADE_END = 6.8;

// 最后 10 秒数字倒数节奏
const CD_FLY_END = 0.45;
const CD_CROSS_END = 0.65;
const CD_HOLD_END = 0.9;
const CD_FADE_END = 1.15;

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

type BlockState = {
  el: HTMLElement;
  mainLanded: boolean;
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
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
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
  osc.frequency.setValueAtTime(900, now);
  osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

function sfxBoom() {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.45);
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
    gain.gain.linearRampToValueAtTime(0.06, now + 0.03 + i * 0.03);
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

  const limit = isCountdown ? MAX_COUNTDOWN_POINTS : MAX_TEXT_POINTS;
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
    blocks: [] as BlockState[],
    bgLimit: 3,
    dense: false,
    spawnText: null as ((text: string) => void) | null,
    spawnCountdown: null as ((num: string) => void) | null,
    spawnMidnight: null as (() => void) | null,
    addRipple: null as ((x: number, y: number, color: string, maxR: number, life: number) => void) | null,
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
          setTimeout(() => setEggBanner(''), 9000);
        }
      } catch {}

      lastHourRef.current = now.getHours();

      jan1TimerRef.current = window.setInterval(() => {
        const d = new Date();
        const h = d.getHours();
        if (h === lastHourRef.current) return;
        lastHourRef.current = h;

        const spawn = stateRef.current.spawnText;
        if (!spawn) return;
        if (stateRef.current.textFireworks.length > 0) return;

        const text = BLESS_TEXTS[Math.floor(Math.random() * BLESS_TEXTS.length)];
        spawn(text);
      }, 30000);
    }

    return () => {
      if (jan1TimerRef.current) {
        clearInterval(jan1TimerRef.current);
        jan1TimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      previewTimersRef.current.forEach(t => clearTimeout(t));
      previewTimersRef.current = [];
      midnightTimersRef.current.forEach(t => clearTimeout(t));
      midnightTimersRef.current = [];
    };
  }, []);

  const enterMidnight = (bannerText?: string) => {
    setCelebrating(true);
    setEggMode(true);
    setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
    lastSecondFiredRef.current = -1;

    const text = bannerText || `🎊 ${newYearNum} 新年快乐！所愿皆所得`;
    setEggBanner(text);
    window.setTimeout(() => setEggBanner(''), 10000);

    if (soundOnRef.current) sfxBell();
    stateRef.current.spawnMidnight?.();
  };

  // 真实时间倒计时：最后 10 秒数字烟花，00:00:00 进入跨年零点流程
  useEffect(() => {
    const getTarget = () => new Date(new Date().getFullYear() + 1, 0, 1, 0, 0, 0);
    let target = getTarget();
    let lastRenderedSec = -1;

    const tick = () => {
      const now = Date.now();
      const diff = target.getTime() - now;

      if (diff <= 0) {
        if (!newYearTriggeredRef.current) {
          newYearTriggeredRef.current = true;
          enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
        }
        target = getTarget();
        return;
      }

      const s = Math.floor(diff / 1000);
      if (s !== lastRenderedSec) {
        lastRenderedSec = s;
        setCountdown({
          days: Math.floor(s / 86400),
          hours: Math.floor((s % 86400) / 3600),
          minutes: Math.floor((s % 3600) / 60),
          seconds: s % 60,
        });
      }

      if (diff <= 10000 && diff > 0) {
        const sec = Math.ceil(diff / 1000);
        if (sec >= 1 && sec <= 10 && sec !== lastSecondFiredRef.current) {
          lastSecondFiredRef.current = sec;
          stateRef.current.spawnCountdown?.(String(sec));
          stateRef.current.addRipple?.(
            window.innerWidth / 2,
            window.innerHeight * 0.36,
            '#FFE8A3',
            180,
            0.8
          );
          if (soundOnRef.current) sfxTick();
        }
      }
    };

    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, []);

  // 彩蛋模式常驻：随机间隔放祝福文字烟花（不重叠）
  useEffect(() => {
    if (!eggMode) return;

    if (!stateRef.current.started) {
      if (stateRef.current.nextBgTime === Infinity) {
        stateRef.current.nextBgTime = performance.now() + 600;
      }
      stateRef.current.bgLimit = Math.max(stateRef.current.bgLimit, 3);
    }

    let cancelled = false;
    let nextTimer = 0;

    const fireOne = () => {
      if (cancelled) return;
      if (document.hidden) return;
      if (previewRunningRef.current) return;
      if (stateRef.current.textFireworks.length > 0) return;

      const text = BLESS_TEXTS[Math.floor(Math.random() * BLESS_TEXTS.length)];
      stateRef.current.spawnText?.(text);
    };

    const scheduleNext = () => {
      if (cancelled) return;
      const delay = 7500 + Math.random() * 5500;
      nextTimer = window.setTimeout(() => {
        fireOne();
        scheduleNext();
      }, delay);
    };

    const firstTimer = window.setTimeout(() => {
      if (cancelled) return;
      fireOne();
      scheduleNext();
    }, 1200);

    return () => {
      cancelled = true;
      clearTimeout(firstTimer);
      clearTimeout(nextTimer);
    };
  }, [eggMode]);

  const startPreview = () => {
    if (previewRunningRef.current) return;
    previewRunningRef.current = true;

    previewTimersRef.current.forEach(t => clearTimeout(t));
    previewTimersRef.current = [];
    midnightTimersRef.current.forEach(t => clearTimeout(t));
    midnightTimersRef.current = [];

    setClicked(true);
    setCelebrating(false);
    setEggMode(false);
    setPreviewCount(10);

    const fireNum = (n: number) => {
      setPreviewCount(n);
      stateRef.current.spawnCountdown?.(String(n));
      stateRef.current.addRipple?.(
        window.innerWidth / 2,
        window.innerHeight * 0.36,
        '#FFE8A3',
        180,
        0.8
      );
      if (soundOnRef.current) sfxTick();
    };

    fireNum(10);

    for (let i = 1; i <= 9; i++) {
      const num = 10 - i;
      const id = window.setTimeout(() => {
        if (previewRunningRef.current) fireNum(num);
      }, i * 1000);
      previewTimersRef.current.push(id);
    }

    const id0 = window.setTimeout(() => {
      setPreviewCount(null);
      previewRunningRef.current = false;
      enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
    }, 10000);
    previewTimersRef.current.push(id0);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = 0, height = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      textPointCache.clear();
      textImageCache.clear();
    };
    resize();
    window.addEventListener('resize', resize);

    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const createMainBurst = (x: number, y: number) => {
      const arr: BurstParticle[] = [];
      const count = 24;
      const main = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.2;
        const sp = 3.0 + Math.random() * 1.4;
        arr.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 0.3,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.01,
          color: Math.random() < 0.35
            ? PALETTE[Math.floor(Math.random() * PALETTE.length)]
            : main,
          size: 1.8 + Math.random() * 1.2,
          gravity: 0.035,
          drag: 0.988,
          trailLen: 3,
          trail: [],
        });
      }
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
        const sp = 0.8 + Math.random() * 0.6;
        arr.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          alpha: 1,
          decay: 0.035 + Math.random() * 0.015,
          color: '#FFFFFF',
          size: 2,
          gravity: 0.02,
          drag: 0.95,
          trailLen: 0,
          trail: [],
        });
      }
      return arr;
    };

    const createBgBurst = (x: number, y: number, kind: Kind) => {
      const main = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const secondary = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const arr: BurstParticle[] = [];

      if (kind === 'peony') {
        const layers = [
          { n: 12, sp: 4.4, size: 1.8, decay: 0.013, trail: 3 },
          { n: 10, sp: 3.0, size: 1.5, decay: 0.014, trail: 2 },
          { n: 8, sp: 1.8, size: 1.3, decay: 0.015, trail: 1 },
        ];
        layers.forEach((layer, li) => {
          for (let i = 0; i < layer.n; i++) {
            const a = (Math.PI * 2 * i) / layer.n + Math.random() * 0.14;
            const sp = layer.sp * (0.92 + Math.random() * 0.16);
            arr.push({
              x, y,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp,
              alpha: 1,
              decay: layer.decay + Math.random() * 0.006,
              color: li === 0
                ? (Math.random() < 0.75 ? main : secondary)
                : main,
              size: layer.size + Math.random() * 0.7,
              gravity: 0.03,
              drag: 0.984,
              trailLen: layer.trail,
              trail: [],
            });
          }
        });
      } else if (kind === 'chrysanthemum') {
        const n = 24;
        for (let i = 0; i < n; i++) {
          const a = (Math.PI * 2 * i) / n + Math.random() * 0.12;
          const sp = 2.6 + Math.random() * 1.8;
          arr.push({
            x, y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            alpha: 1,
            decay: 0.01 + Math.random() * 0.006,
            color: Math.random() < 0.65 ? main : '#FFFFFF',
            size: 1.5 + Math.random() * 0.7,
            gravity: 0.036,
            drag: 0.986,
            trailLen: 4,
            trail: [],
          });
        }
      } else if (kind === 'willow') {
        const n = 20;
        for (let i = 0; i < n; i++) {
          const a = (Math.PI * 2 * i) / n + Math.random() * 0.18;
          const sp = 2.0 + Math.random() * 1.2;
          arr.push({
            x, y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 0.4,
            alpha: 1,
            decay: 0.008 + Math.random() * 0.006,
            color: Math.random() < 0.85 ? '#FFD700' : '#FFF2A6',
            size: 1.4 + Math.random() * 0.8,
            gravity: 0.064,
            drag: 0.992,
            trailLen: 5,
            trail: [],
          });
        }
      } else if (kind === 'heart') {
        const n = 26;
        for (let i = 0; i < n; i++) {
          const t = (Math.PI * 2 * i) / n;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(
            13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t)
          );
          const scale = 0.23 + Math.random() * 0.03;
          arr.push({
            x, y,
            vx: hx * scale,
            vy: hy * scale,
            alpha: 1,
            decay: 0.012 + Math.random() * 0.005,
            color: Math.random() < 0.72 ? '#FF3B5C' : '#FF7AB8',
            size: 1.6 + Math.random() * 0.7,
            gravity: 0.022,
            drag: 0.986,
            trailLen: 3,
            trail: [],
          });
        }
      } else {
        const n = 20;
        const sp = 4.0;
        for (let i = 0; i < n; i++) {
          const a = (Math.PI * 2 * i) / n;
          arr.push({
            x, y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            alpha: 1,
            decay: 0.014 + Math.random() * 0.004,
            color: i % 2 === 0 ? main : secondary,
            size: 1.7 + Math.random() * 0.5,
            gravity: 0.024,
            drag: 0.988,
            trailLen: 2,
            trail: [],
          });
        }
      }

      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5 + Math.random() * 0.3;
        const sp = 0.6 + Math.random() * 0.5;
        arr.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          alpha: 1,
          decay: 0.032 + Math.random() * 0.015,
          color: '#FFFFFF',
          size: 1.9,
          gravity: 0.02,
          drag: 0.95,
          trailLen: 0,
          trail: [],
        });
      }

      return arr;
    };

    const pushBgFirework = (
      sx: number, sy: number, tx: number, ty: number,
      duration: number, kind: Kind
    ) => {
      stateRef.current.bgFireworks.push({
        startX: sx,
        startY: sy,
        targetX: tx,
        targetY: ty,
        riseElapsed: 0,
        riseDuration: duration,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        kind,
        exploded: false,
        explodedAt: 0,
        particles: [],
        trail: [],
        innerBurstAt: 0,
        innerDone: false,
        innerColor: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      });
    };

    const triggerFlyIn = (el: HTMLElement, landingX: number, landingY: number) => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = landingX - centerX;
      const dy = landingY - centerY;

      el.style.willChange = 'transform, opacity';
      el.style.transformOrigin = '50% 50%';
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.15)`;
      el.style.opacity = '0';
      el.style.position = 'relative';
      el.style.zIndex = '10';
      el.style.pointerEvents = 'auto';

      void el.offsetHeight;

      requestAnimationFrame(() => {
        el.style.transition =
          'transform 2s cubic-bezier(0.22, 1, 0.36, 1), opacity 1.2s ease-out';
        el.style.transform = 'translate3d(0, 0, 0) scale(1)';
        el.style.opacity = '1';
      });

      setTimeout(() => {
        el.style.willChange = 'auto';
        el.style.zIndex = '';
      }, 2100);
    };

    const spawnTextBase = (text: string, isCountdown: boolean) => {
      const centerX = isCountdown ? width * 0.5 : width * (0.3 + Math.random() * 0.4);
      const centerY = isCountdown ? height * 0.36 : height * (0.18 + Math.random() * 0.14);

      const points = getTextPoints(text, width, height, centerX, centerY, isCountdown);
      if (points.length === 0) return;

      if (!isCountdown) {
        const sideOffsets: [number, number][] = [
          [-width * 0.26, -height * 0.02],
          [width * 0.26, -height * 0.02],
          [0, -height * 0.12],
        ];
        sideOffsets.forEach(([ox, oy]) => {
          const sx = Math.max(20, Math.min(width - 20, centerX + ox));
          const tx = sx + (Math.random() - 0.5) * 80;
          const ty = Math.max(70, centerY + oy);
          pushBgFirework(sx, height + 10, tx, ty, 0.95 + Math.random() * 0.2, 'peony');
        });
      }

      const particles: TextParticle[] = points.map(pt => {
        const startX = pt.x + (Math.random() - 0.5) * (isCountdown ? 40 : 60);
        const startY = height + 20 + Math.random() * 60;
        const cx =
          startX +
          (pt.x - startX) * (isCountdown ? 0.5 : 0.55) +
          (Math.random() - 0.5) * (isCountdown ? 40 : 90);
        const cy = height * (isCountdown ? 0.52 : 0.42) + (Math.random() - 0.5) * 60;

        return {
          sx: startX,
          sy: startY,
          cx,
          cy,
          tx: pt.x,
          ty: pt.y,
          elapsed: 0,
          duration: isCountdown
            ? 0.38 + Math.random() * 0.16
            : 1.3 + Math.random() * 0.35,
          delay: Math.random() * (isCountdown ? 0.06 : 0.35),
          color: isCountdown
            ? (Math.random() < 0.65 ? '#FFFFFF' : '#FFD700')
            : (Math.random() < 0.55
                ? '#FFE8A3'
                : PALETTE[Math.floor(Math.random() * PALETTE.length)]),
          size: isCountdown ? 1.7 + Math.random() * 0.8 : 1.4 + Math.random() * 0.9,
          trail: [],
          trailLen: isCountdown ? 4 : 5 + Math.floor(Math.random() * 4),
        };
      });

      const sparks: SparkOnText[] = [];
      if (!isCountdown) {
        for (let i = 0; i < 140; i++) {
          const p = points[Math.floor(Math.random() * points.length)];
          sparks.push({
            baseX: p.x,
            baseY: p.y,
            phase: Math.random() * Math.PI * 2,
            color: Math.random() < 0.55
              ? '#FFE8A3'
              : PALETTE[Math.floor(Math.random() * PALETTE.length)],
            size: 1.1 + Math.random() * 1.1,
            speed: 0.45 + Math.random() * 0.35,
          });
        }
      }

      stateRef.current.textFireworks.length = 0;
      stateRef.current.textFireworks.push({
        particles,
        starDusts: [],
        fadeParticles: [],
        sparks,
        fadeInit: false,
        lastAmbientAt: 0,
        bornAt: performance.now(),
        text,
        centerX,
        centerY,
        isCountdown,
      });

      stateRef.current.flashes.push({
        x: centerX,
        y: height * (isCountdown ? 0.45 : 0.55),
        color: '#FFFFFF',
        bornAt: performance.now(),
        life: isCountdown ? 0.45 : 0.9,
        size: isCountdown ? 90 : 130,
      });

      stateRef.current.nextBgTime =
        performance.now() + (isCountdown ? 600 : 3200);
    };

    const spawnBgFirework = () => {
      if (stateRef.current.bgFireworks.length >= stateRef.current.bgLimit) return;

      const kinds: Kind[] = ['peony', 'chrysanthemum', 'willow', 'ring', 'heart'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];

      const startX = width * (0.12 + Math.random() * 0.76);
      const targetX = startX + (Math.random() - 0.5) * 180;
      const targetY = height * (0.14 + Math.random() * 0.26);

      pushBgFirework(
        startX, height + 10, targetX, targetY,
        0.7 + Math.random() * 0.3, kind
      );
    };

    const addRipple = (
      x: number, y: number, color: string, maxR: number, life: number
    ) => {
      stateRef.current.ripples.push({
        x, y, color,
        bornAt: performance.now(),
        life, maxR,
      });
    };

    const spawnMidnightShow = () => {
      stateRef.current.dense = true;
      stateRef.current.bgLimit = 8;
      const baseNow = performance.now();
      stateRef.current.nextBgTime = baseNow + 30;

      const cx = width / 2;
      const cy = height * 0.36;

      // 零点钟声波纹
      addRipple(cx, cy, '#FFE8A3', Math.max(width, height) * 0.55, 1.8);
      window.setTimeout(() => {
        addRipple(cx, cy, '#FFB7C5', Math.max(width, height) * 0.45, 1.6);
      }, 180);
      stateRef.current.flashes.push({
        x: cx, y: cy,
        color: '#FFF7D6',
        bornAt: baseNow,
        life: 1.2,
        size: 260,
      });

      // 彩带金粉
      for (let i = 0; i < 160; i++) {
        stateRef.current.confetti.push({
          x: Math.random() * width,
          y: -20 - Math.random() * height * 0.3,
          vx: (Math.random() - 0.5) * 30,
          vy: 40 + Math.random() * 90,
          size: 2 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 6,
          color: Math.random() < 0.5
            ? PALETTE[Math.floor(Math.random() * PALETTE.length)]
            : '#FFE8A3',
          life: 5 + Math.random() * 4,
          bornAt: baseNow,
          sway: Math.random() * Math.PI * 2,
        });
      }

      midnightTimersRef.current.forEach(t => clearTimeout(t));
      const timers: number[] = [];

      // 第一波零点齐射
      const salvo: { x: number; kind: Kind; delay: number }[] = [
        { x: 0.2, kind: 'willow', delay: 0 },
        { x: 0.5, kind: 'peony', delay: 70 },
        { x: 0.8, kind: 'willow', delay: 140 },
        { x: 0.35, kind: 'chrysanthemum', delay: 210 },
        { x: 0.65, kind: 'heart', delay: 300 },
        { x: 0.5, kind: 'ring', delay: 400 },
        { x: 0.15, kind: 'peony', delay: 520 },
        { x: 0.85, kind: 'chrysanthemum', delay: 600 },
      ];

      salvo.forEach(item => {
        const id = window.setTimeout(() => {
          const sx = width * item.x;
          const tx = sx + (Math.random() - 0.5) * 160;
          const ty = height * (0.16 + Math.random() * 0.2);
          pushBgFirework(sx, height + 10, tx, ty, 0.68 + Math.random() * 0.22, item.kind);
          if (soundOnRef.current) sfxBoom();
        }, item.delay);
        timers.push(id);
      });

      // 零点文字：新年快乐 → 年份 → 随机祝福（间隔大于文字总时长）
      const words = [
        '新年快乐',
        String(newYearNum),
        BLESS_TEXTS[Math.floor(Math.random() * BLESS_TEXTS.length)],
      ];
      words.forEach((w, idx) => {
        const id = window.setTimeout(() => {
          spawnTextBase(w, false);
        }, 900 + idx * 7200);
        timers.push(id);
      });

      // 跨年烟花秀：密集连续 20 多发
      for (let i = 0; i < 22; i++) {
        const id = window.setTimeout(() => {
          if (stateRef.current.bgFireworks.length < stateRef.current.bgLimit) {
            spawnBgFirework();
            if (soundOnRef.current) sfxBoom();
          }
        }, 900 + i * 520);
        timers.push(id);
      }

      // 25 秒后恢复常驻夜空
      const endId = window.setTimeout(() => {
        stateRef.current.dense = false;
        stateRef.current.bgLimit = 3;
        stateRef.current.nextBgTime = performance.now() + 1200;
      }, 25000);
      timers.push(endId);

      midnightTimersRef.current = timers;
    };

    stateRef.current.spawnText = (text: string) => spawnTextBase(text, false);
    stateRef.current.spawnCountdown = (num: string) => spawnTextBase(num, true);
    stateRef.current.spawnMidnight = spawnMidnightShow;
    stateRef.current.addRipple = addRipple;

    const handlePointerDown = (e: PointerEvent) => {
      if (stateRef.current.started) return;
      stateRef.current.started = true;
      setClicked(true);

      const canvasRect = canvas.getBoundingClientRect();
      const cx = e.clientX - canvasRect.left;
      const cy = e.clientY - canvasRect.top;

      stateRef.current.flashes.push({
        x: cx, y: cy,
        color: '#FFFFFF',
        bornAt: performance.now(),
        life: 0.55,
        size: 90,
      });

      stateRef.current.bursts.push(...createMainBurst(cx, cy));

      const els = Array.from(
        contentRef.current?.querySelectorAll('[data-fw]') || []
      ) as HTMLElement[];
      const n = Math.max(1, els.length);

      stateRef.current.blocks = els.map(el => ({
        el,
        mainLanded: false,
      }));

      els.forEach((el, i) => {
        const baseAngle = (Math.PI * 2 * i) / n;
        const angle = baseAngle + (Math.random() - 0.5) * 0.12;
        const dist = 100 + Math.random() * 90;

        let lx = cx + Math.cos(angle) * dist;
        let ly = cy + Math.sin(angle) * dist;
        lx = Math.max(30, Math.min(width - 30, lx));
        ly = Math.max(40, Math.min(height - 40, ly));

        const mx = (cx + lx) / 2 + (Math.random() - 0.5) * 24;
        const my = (cy + ly) / 2 - 16 - Math.random() * 20;

        stateRef.current.mars.push({
          sx: cx + (Math.random() - 0.5) * 10,
          sy: cy + (Math.random() - 0.5) * 10,
          cx: mx, cy: my,
          tx: lx, ty: ly,
          elapsed: 0,
          duration: 1.1 + Math.random() * 0.3,
          delay: i * 0.04,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 5,
          trail: [],
          targetEl: el,
          isMain: true,
          blockIndex: i,
        });

        const ca = angle + (Math.random() - 0.5) * 0.5;
        const cd = dist * (0.75 + Math.random() * 0.4);
        let clx = cx + Math.cos(ca) * cd;
        let cly = cy + Math.sin(ca) * cd;
        clx = Math.max(20, Math.min(width - 20, clx));
        cly = Math.max(30, Math.min(height - 30, cly));
        const cmx = (cx + clx) / 2 + (Math.random() - 0.5) * 40;
        const cmy = (cy + cly) / 2 - 20 - Math.random() * 30;

        stateRef.current.mars.push({
          sx: cx + (Math.random() - 0.5) * 14,
          sy: cy + (Math.random() - 0.5) * 14,
          cx: cmx, cy: cmy,
          tx: clx, ty: cly,
          elapsed: 0,
          duration: 1.0 + Math.random() * 0.4,
          delay: i * 0.04 + 0.06,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 3,
          trail: [],
          targetEl: null,
          isMain: false,
          blockIndex: i,
        });
      });

      stateRef.current.nextBgTime = performance.now() + 500;
    };

    window.addEventListener('pointerdown', handlePointerDown);

    let raf = 0;
    let stopped = false;
    let lastTime = performance.now();

    const loop = (now: number) => {
      if (stopped) return;

      if (document.hidden) {
        lastTime = now;
        raf = requestAnimationFrame(loop);
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const textActive = stateRef.current.textFireworks.length > 0;

      if (!textActive && now >= stateRef.current.nextBgTime) {
        spawnBgFirework();
        stateRef.current.nextBgTime =
          now +
          (stateRef.current.dense ? 320 : 900) +
          Math.random() * (stateRef.current.dense ? 300 : 700);
      }

      // 钟声波纹
      for (let i = stateRef.current.ripples.length - 1; i >= 0; i--) {
        const rp = stateRef.current.ripples[i];
        const age = (now - rp.bornAt) / 1000;
        if (age > rp.life) {
          stateRef.current.ripples.splice(i, 1);
          continue;
        }
        const t = age / rp.life;
        const r = rp.maxR * easeOutCubic(t);
        const alpha = (1 - t) * 0.7;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 3 * (1 - t) + 0.6;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = stateRef.current.bgFireworks.length - 1; i >= 0; i--) {
        const fw = stateRef.current.bgFireworks[i];

        if (!fw.exploded) {
          fw.riseElapsed += dt;
          const t = Math.min(1, fw.riseElapsed / fw.riseDuration);
          const e = easeOutCubic(t);
          const x = fw.startX + (fw.targetX - fw.startX) * e;
          const y = fw.startY + (fw.targetY - fw.startY) * e;

          fw.trail.push({ x, y });
          if (fw.trail.length > 5) fw.trail.shift();

          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = fw.color;
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          if (fw.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(fw.trail[0].x, fw.trail[0].y);
            for (let j = 1; j < fw.trail.length; j++) {
              ctx.lineTo(fw.trail[j].x, fw.trail[j].y);
            }
            ctx.stroke();
          }

          ctx.globalAlpha = 1;
          ctx.fillStyle = '#FFF8DC';
          ctx.beginPath();
          ctx.arc(x, y, 2.2, 0, Math.PI * 2);
          ctx.fill();

          if (t >= 1) {
            fw.exploded = true;
            fw.explodedAt = now;
            fw.innerBurstAt = now + 300;
            fw.particles = createBgBurst(fw.targetX, fw.targetY, fw.kind);
            stateRef.current.flashes.push({
              x: fw.targetX,
              y: fw.targetY,
              color: fw.color,
              bornAt: now,
              life: 0.4,
              size: 60,
            });
          }
        } else {
          const age = (now - fw.explodedAt) / 1000;
          if (age > 1.5) {
            stateRef.current.bgFireworks.splice(i, 1);
            continue;
          }

          if (!fw.innerDone && now >= fw.innerBurstAt) {
            fw.innerDone = true;
            const innerCount = 8;
            for (let k = 0; k < innerCount; k++) {
              const a = (Math.PI * 2 * k) / innerCount + Math.random() * 0.2;
              const sp = 1.2 + Math.random() * 1.0;
              fw.particles.push({
                x: fw.targetX,
                y: fw.targetY,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                alpha: 1,
                decay: 0.022 + Math.random() * 0.01,
                color: fw.innerColor,
                size: 1.5 + Math.random() * 0.6,
                gravity: 0.025,
                drag: 0.97,
                trailLen: 2,
                trail: [],
              });
            }
          }

          for (const p of fw.particles) {
            if (p.alpha <= 0) continue;

            p.vy += p.gravity;
            p.vx *= p.drag;
            p.vy *= p.drag;
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;
            if (p.alpha <= 0) continue;

            if (p.trailLen > 0) {
              p.trail.push({ x: p.x, y: p.y });
              if (p.trail.length > p.trailLen) p.trail.shift();
            }

            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.fillStyle = p.color;

            if (p.trailLen > 0 && p.trail.length > 1) {
              ctx.strokeStyle = p.color;
              ctx.lineWidth = p.size * 0.7;
              ctx.beginPath();
              ctx.moveTo(p.trail[0].x, p.trail[0].y);
              for (let j = 1; j < p.trail.length; j++) {
                ctx.lineTo(p.trail[j].x, p.trail[j].y);
              }
              ctx.stroke();
            }

            ctx.fillRect(p.x - p.size * 0.7, p.y - p.size * 0.7, p.size * 1.4, p.size * 1.4);
          }
        }
      }

      // 文字烟花（祝福文字 + 倒计时数字）
      for (let i = stateRef.current.textFireworks.length - 1; i >= 0; i--) {
        const tf = stateRef.current.textFireworks[i];
        const age = (now - tf.bornAt) / 1000;
        const isCd = tf.isCountdown;

        const flyEnd = isCd ? CD_FLY_END : FLY_END;
        const crossEnd = isCd ? CD_CROSS_END : CROSS_END;
        const stableEnd = isCd ? CD_HOLD_END : STABLE_END;
        const fadeEnd = isCd ? CD_FADE_END : FADE_END;

        if (age > fadeEnd) {
          stateRef.current.textFireworks.splice(i, 1);
          continue;
        }

        const crossT =
          age < flyEnd
            ? 0
            : age < crossEnd
            ? (age - flyEnd) / (crossEnd - flyEnd)
            : 1;
        const fadeOutT =
          age > stableEnd
            ? Math.max(0, 1 - (age - stableEnd) / (fadeEnd - stableEnd))
            : 1;

        const particleAlpha = 1 - crossT;
        if (particleAlpha > 0.01) {
          for (const p of tf.particles) {
            if (p.delay > 0) {
              p.delay -= dt;
              continue;
            }
            p.elapsed += dt;
            const t = Math.min(1, p.elapsed / p.duration);
            const e = easeOutCubic(t);

            const x =
              (1 - e) * (1 - e) * p.sx +
              2 * (1 - e) * e * p.cx +
              e * e * p.tx;
            const y =
              (1 - e) * (1 - e) * p.sy +
              2 * (1 - e) * e * p.cy +
              e * e * p.ty;

            p.trail.push({ x, y });
            if (p.trail.length > p.trailLen) p.trail.shift();

            ctx.globalAlpha = particleAlpha * 0.95;
            ctx.strokeStyle = p.color;
            ctx.fillStyle = p.color;
            ctx.lineCap = 'round';
            ctx.lineWidth = p.size * 0.75;

            if (p.trail.length > 1) {
              ctx.beginPath();
              ctx.moveTo(p.trail[0].x, p.trail[0].y);
              for (let j = 1; j < p.trail.length; j++) {
                ctx.lineTo(p.trail[j].x, p.trail[j].y);
              }
              ctx.stroke();
            }

            ctx.fillRect(x - p.size, y - p.size, p.size * 2, p.size * 2);
          }
        }

        if (age > flyEnd) {
          const images = getTextImages(tf.text, width, height, tf.centerX, tf.centerY, isCd);
          if (images) {
            const cross = age < crossEnd
              ? Math.pow((age - flyEnd) / (crossEnd - flyEnd), 1.6)
              : 1;
            const breath = isCd
              ? 0.9
              : 0.42 + 0.12 * Math.sin((now - tf.bornAt) / 680);
            const vis = Math.min(cross, fadeOutT);

            ctx.globalAlpha = breath * vis;
            ctx.drawImage(images.glow, 0, 0);

            ctx.globalAlpha = (isCd ? 0.85 : 0.45) * vis;
            ctx.drawImage(images.sharp, 0, 0);
          }
        }

        if (!isCd) {
          if (age > CROSS_END) {
            const vis = Math.min(crossT, fadeOutT);
            for (const s of tf.sparks) {
              const wobbleX = Math.sin((now / 620) * s.speed + s.phase) * 6;
              const wobbleY = Math.cos((now / 740) * s.speed + s.phase) * 4;

              const x = s.baseX + wobbleX;
              const y = s.baseY + wobbleY;

              const tailX = x - wobbleX * 0.55;
              const tailY = y - wobbleY * 0.55;

              ctx.globalAlpha = vis * 0.55;
              ctx.strokeStyle = s.color;
              ctx.lineWidth = s.size * 0.7;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(tailX, tailY);
              ctx.lineTo(x, y);
              ctx.stroke();

              ctx.fillStyle = s.color;
              ctx.fillRect(x - s.size, y - s.size, s.size * 2, s.size * 2);
            }
          }

          if (age > CROSS_END && age < STABLE_END) {
            if (now - tf.lastAmbientAt > 320) {
              tf.lastAmbientAt = now;
              for (let k = 0; k < 2; k++) {
                const p = tf.particles[Math.floor(Math.random() * tf.particles.length)];
                tf.starDusts.push({
                  x: p.tx + (Math.random() - 0.5) * 8,
                  y: p.ty + (Math.random() - 0.5) * 8,
                  vx: (Math.random() - 0.5) * 12,
                  vy: -10 - Math.random() * 16,
                  size: 1.2 + Math.random() * 1.2,
                  bornAt: now,
                  life: 1.6 + Math.random() * 1.4,
                  color: Math.random() < 0.7
                    ? '#FFE8A3'
                    : PALETTE[Math.floor(Math.random() * PALETTE.length)],
                  swayPhase: Math.random() * Math.PI * 2,
                });
              }
            }
          }

          for (let k = tf.starDusts.length - 1; k >= 0; k--) {
            const sd = tf.starDusts[k];
            const sdAge = (now - sd.bornAt) / 1000;
            if (sdAge > sd.life) {
              tf.starDusts.splice(k, 1);
              continue;
            }
            const t = sdAge / sd.life;
            const sway = Math.sin(sd.swayPhase + sdAge * 2.0) * 5;
            const x = sd.x + sd.vx * sdAge + sway;
            const y = sd.y + sd.vy * sdAge + sdAge * sdAge * 2.4;
            const alpha = Math.sin(t * Math.PI);

            ctx.globalAlpha = alpha * 0.65;
            ctx.strokeStyle = sd.color;
            ctx.lineWidth = sd.size * 0.7;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - sd.vx * 0.06, y - sd.vy * 0.06);
            ctx.stroke();

            ctx.fillStyle = sd.color;
            ctx.fillRect(x - sd.size, y - sd.size, sd.size * 2, sd.size * 2);
          }

          if (age > STABLE_END) {
            if (!tf.fadeInit) {
              tf.fadeInit = true;
              const sampleCount = Math.min(200, tf.particles.length);
              for (let k = 0; k < sampleCount; k++) {
                const p = tf.particles[Math.floor(Math.random() * tf.particles.length)];
                tf.fadeParticles.push({
                  x: p.tx,
                  y: p.ty,
                  vx: (Math.random() - 0.5) * 26,
                  vy: -6 - Math.random() * 20,
                  size: 1.2 + Math.random() * 1.2,
                  color: Math.random() < 0.7
                    ? '#FFE8A3'
                    : PALETTE[Math.floor(Math.random() * PALETTE.length)],
                  trail: [],
                });
              }
            }

            const fadeT = (age - STABLE_END) / (FADE_END - STABLE_END);
            const drag = Math.pow(0.958, dt * 60);

            for (const fp of tf.fadeParticles) {
              fp.vx *= drag;
              fp.vy = fp.vy * drag + 14 * dt;
              fp.x += fp.vx * dt * 2.1;
              fp.y += fp.vy * dt * 2.1;

              fp.trail.push({ x: fp.x, y: fp.y });
              if (fp.trail.length > 4) fp.trail.shift();

              const alpha = Math.max(0, (1 - fadeT) * 0.85);

              ctx.globalAlpha = alpha;
              ctx.strokeStyle = fp.color;
              ctx.fillStyle = fp.color;
              ctx.lineWidth = fp.size * 0.75;
              ctx.lineCap = 'round';

              if (fp.trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(fp.trail[0].x, fp.trail[0].y);
                for (let j = 1; j < fp.trail.length; j++) {
                  ctx.lineTo(fp.trail[j].x, fp.trail[j].y);
                }
                ctx.stroke();
              }

              ctx.fillRect(fp.x - fp.size, fp.y - fp.size, fp.size * 2, fp.size * 2);
            }
          }
        }
      }

      for (let i = stateRef.current.bursts.length - 1; i >= 0; i--) {
        const p = stateRef.current.bursts[i];
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > height + 40) {
          stateRef.current.bursts.splice(i, 1);
          continue;
        }

        if (p.trailLen > 0) {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > p.trailLen) p.trail.shift();
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;

        if (p.trailLen > 0 && p.trail.length > 1) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.75;
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let j = 1; j < p.trail.length; j++) {
            ctx.lineTo(p.trail[j].x, p.trail[j].y);
          }
          ctx.stroke();
        }

        ctx.fillRect(p.x - p.size * 0.7, p.y - p.size * 0.7, p.size * 1.4, p.size * 1.4);
      }

      for (let i = stateRef.current.mars.length - 1; i >= 0; i--) {
        const m = stateRef.current.mars[i];

        if (m.delay > 0) {
          m.delay -= dt;
          continue;
        }

        m.elapsed += dt;
        const t = Math.min(1, m.elapsed / m.duration);
        const e = easeOutCubic(t);

        const x =
          (1 - e) * (1 - e) * m.sx +
          2 * (1 - e) * e * m.cx +
          e * e * m.tx;
        const y =
          (1 - e) * (1 - e) * m.sy +
          2 * (1 - e) * e * m.cy +
          e * e * m.ty;

        m.trail.push({ x, y });
        if (m.trail.length > 10) m.trail.shift();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = m.color;
        ctx.fillStyle = m.color;
        ctx.lineWidth = m.size;
        ctx.lineCap = 'round';

        if (m.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(m.trail[0].x, m.trail[0].y);
          for (let j = 1; j < m.trail.length; j++) {
            ctx.lineTo(m.trail[j].x, m.trail[j].y);
          }
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(x, y, m.size, 0, Math.PI * 2);
        ctx.fill();

        if (t >= 1) {
          stateRef.current.flashes.push({
            x: m.tx,
            y: m.ty,
            color: m.color,
            bornAt: now,
            life: m.isMain ? 0.9 : 0.6,
            size: m.isMain ? 30 : 20,
          });

          if (m.isMain && m.targetEl) {
            const block = stateRef.current.blocks[m.blockIndex];
            if (block && !block.mainLanded) {
              block.mainLanded = true;
              triggerFlyIn(m.targetEl, m.tx, m.ty);
            }
          }

          stateRef.current.mars.splice(i, 1);
        }
      }

      for (let i = stateRef.current.flashes.length - 1; i >= 0; i--) {
        const f = stateRef.current.flashes[i];
        const age = (now - f.bornAt) / 1000;
        if (age > f.life) {
          stateRef.current.flashes.splice(i, 1);
          continue;
        }

        const p = age / f.life;
        const r = f.size * (0.2 + p * 0.9);
        const alpha = 1 - p;

        ctx.globalAlpha = alpha * 0.26;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha * 0.75;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // 彩带金粉
      for (let i = stateRef.current.confetti.length - 1; i >= 0; i--) {
        const cf = stateRef.current.confetti[i];
        const age = (now - cf.bornAt) / 1000;
        if (age > cf.life) {
          stateRef.current.confetti.splice(i, 1);
          continue;
        }

        cf.vy += 18 * dt;
        cf.x += (cf.vx + Math.sin(cf.sway + age * 3) * 18) * dt;
        cf.y += cf.vy * dt;
        cf.rot += cf.vr * dt;

        const alpha = age > cf.life - 1.5
          ? Math.max(0, (cf.life - age) / 1.5)
          : 1;

        ctx.globalAlpha = alpha;
        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.rot);
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.size / 2, -cf.size, cf.size, cf.size * 2);
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  const latest = apps[0];
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <>
      <style>{`
        .ny-root {
          position: relative; min-height: 100vh; overflow-x: hidden;
          background:
            radial-gradient(circle at 20% 10%, rgba(55, 95, 220, .38), transparent 45%),
            radial-gradient(circle at 80% 20%, rgba(170, 80, 255, .32), transparent 45%),
            linear-gradient(180deg, #050716 0%, #0a1030 45%, #150b2e 100%);
          touch-action: manipulation;
        }
        .ny-canvas { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2; }
        .ny-stars {
          position: fixed; inset: 0; z-index: 1; pointer-events: none;
          background-image:
            radial-gradient(1.5px 1.5px at 12% 18%, rgba(255,255,255,.85) 50%, transparent 51%),
            radial-gradient(1.2px 1.2px at 28% 42%, rgba(255,240,200,.75) 50%, transparent 51%),
            radial-gradient(1.6px 1.6px at 46% 14%, rgba(190,220,255,.8) 50%, transparent 51%),
            radial-gradient(1.2px 1.2px at 64% 32%, rgba(255,255,255,.7) 50%, transparent 51%),
            radial-gradient(1.4px 1.4px at 78% 20%, rgba(255,215,150,.75) 50%, transparent 51%),
            radial-gradient(1.3px 1.3px at 88% 48%, rgba(190,220,255,.7) 50%, transparent 51%);
          opacity: .8;
        }
        .ny-aurora {
          position: fixed; border-radius: 50%; filter: blur(95px);
          opacity: .42; pointer-events: none; z-index: 0;
          animation: nyAurora 16s ease-in-out infinite alternate;
        }
        .ny-aurora-1 { width: 46vw; height: 46vw; left: -12vw; top: -10vw;
          background: radial-gradient(circle, rgba(90,130,255,.75), rgba(150,100,255,.18) 55%, transparent 72%); }
        .ny-aurora-2 { width: 42vw; height: 42vw; right: -10vw; top: 14vh;
          background: radial-gradient(circle, rgba(255,90,140,.55), rgba(124,196,255,.16) 55%, transparent 72%); animation-delay: -5s; }
        @keyframes nyAurora {
          0% { transform: translate3d(0,0,0) scale(1); }
          50% { transform: translate3d(4vw,-3vh,0) scale(1.12); }
          100% { transform: translate3d(-3vw,4vh,0) scale(.96); }
        }
        .ny-content {
          position: relative; z-index: 5;
          max-width: 1000px; margin: 0 auto; padding: 26px 20px 90px;
        }
        [data-fw] {
          opacity: 0;
          pointer-events: none;
        }
        .ny-hint {
          position: fixed; inset: 0; z-index: 4;
          display: flex; align-items: center; justify-content: center;
          flex-direction: column; gap: 14px; pointer-events: none;
          transition: opacity 0.5s ease;
        }
        .ny-title {
          font-size: clamp(2rem, 6.4vw, 4rem); line-height: 1.15; margin-top: 18px;
          background: linear-gradient(100deg, #FFE8A3, #FFB7C5, #7CC4FF, #FFD700);
          background-size: 300% 100%;
          -webkit-background-clip: text; background-clip: text; color: transparent;
          animation: nyTitle 6s linear infinite;
        }
        @keyframes nyTitle { 0% { background-position: 0% 50%; } 100% { background-position: 300% 50%; } }
        .ny-card {
          position: relative; padding: 30px; border-radius: 28px;
          background: linear-gradient(145deg, rgba(255,255,255,.10), rgba(255,255,255,.04));
          border: 1px solid rgba(255,225,150,.30);
          box-shadow: 0 12px 50px rgba(0,0,0,.35), inset 0 1px 1px rgba(255,255,255,.5);
          backdrop-filter: blur(20px); overflow: hidden;
        }
        .ny-gold-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          padding: 14px 32px; border-radius: 999px; border: 1px solid rgba(255,230,160,.7);
          background: linear-gradient(120deg, #FFD86B, #FF8A8A, #FFB7C5, #FFD86B);
          background-size: 260% 100%; color: #241634; font-weight: 800;
          box-shadow: 0 8px 28px rgba(255,170,90,.38), inset 0 1px 1px rgba(255,255,255,.8);
          animation: nyBtn 3.5s linear infinite;
        }
        @keyframes nyBtn { 0% { background-position: 0% 50%; } 100% { background-position: 260% 50%; } }
        .ny-banner {
          position: fixed; top: 24px; left: 50%;
          transform: translateX(-50%);
          z-index: 999;
          padding: 10px 20px;
          border-radius: 999px;
          background: rgba(20, 14, 45, 0.88);
          border: 1px solid rgba(255, 220, 140, 0.5);
          color: #FFE8A3;
          font-weight: 700;
          font-size: 0.95rem;
          backdrop-filter: blur(10px);
          box-shadow: 0 8px 30px rgba(255, 200, 90, 0.25);
          animation: bannerSlide 0.5s ease;
        }
        @keyframes bannerSlide {
          from { opacity: 0; transform: translate(-50%, -20px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .ny-preview-btn {
          position: fixed; right: 16px; bottom: 16px;
          z-index: 1000;
          padding: 8px 16px;
          border-radius: 999px;
          background: rgba(20, 14, 45, 0.7);
          border: 1px solid rgba(255, 220, 140, 0.4);
          color: #FFE8A3;
          font-size: 0.85rem;
          cursor: pointer;
          backdrop-filter: blur(10px);
        }
        .ny-sound-btn {
          position: fixed; right: 16px; bottom: 58px;
          z-index: 1000;
          padding: 6px 12px;
          border-radius: 999px;
          background: rgba(20, 14, 45, 0.7);
          border: 1px solid rgba(255, 220, 140, 0.35);
          color: #FFE8A3;
          font-size: 0.78rem;
          cursor: pointer;
          backdrop-filter: blur(10px);
        }
        @media (max-width: 640px) {
          .ny-content { padding: 18px 14px 110px; }
          .ny-card { padding: 20px; }
        }
      `}</style>

      <div className="ny-root">
        <div className="ny-aurora ny-aurora-1" />
        <div className="ny-aurora ny-aurora-2" />
        <div className="ny-stars" />
        <canvas ref={canvasRef} className="ny-canvas" aria-hidden="true" />

        {eggBanner && <div className="ny-banner">{eggBanner}</div>}

        <div className="ny-hint" style={{ opacity: clicked ? 0 : 1 }}>
          <div style={{ fontSize: '1.4rem', color: '#FFE8A3', fontWeight: 800, textAlign: 'center', padding: '0 20px' }}>
            🎆 点击屏幕任意位置
          </div>
          <div style={{ opacity: 0.82, color: '#DCE5FF', textAlign: 'center', padding: '0 20px' }}>
            烟花在点击处炸开，最后 10 秒一起倒数跨年
          </div>
        </div>

        <div ref={contentRef} className="ny-content">
          <div data-fw style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 800, letterSpacing: 1, color: '#EAF2FF' }}>
              {isNewYearDay ? `🎊 Glass Hub · ${newYearNum} 元旦快乐` : '✨ Glass Hub · 跨年夜'}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <Link href="/" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}>🏠 首页</Link>
              <Link href="/admin" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}>🛠️ 后台</Link>
            </div>
          </div>

          <div data-fw style={{ textAlign: 'center', padding: '40px 0 20px' }}>
            <div className="glass" style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, color: '#FFE8A3' }}>
              {isNewYearDay ? `🎊 ${newYearNum} 元旦快乐 · 新年新起点` : `🎆 距离 ${newYearNum} 元旦`}
            </div>
            <h1 className="ny-title">
              {celebrating ? `🎊 ${newYearNum} 新年快乐 · Happy New Year` : '软件下载 · 跨年夜'}
            </h1>
            <p style={{ opacity: 0.84, color: '#D9E3FF', marginTop: 10 }}>
              {isNewYearDay
                ? '新的一年，新的资源，新的开始'
                : '23:59:50 开始 10 秒倒数，零点钟声烟花齐射'}
            </p>
          </div>

          <div data-fw style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(64px, 1fr))', gap: 10, maxWidth: 560, margin: '0 auto' }}>
            {[
              ['DAYS 天', countdown.days],
              ['HOURS 时', countdown.hours],
              ['MINS 分', countdown.minutes],
              ['SECS 秒', countdown.seconds],
            ].map(([label, val]) => (
                            <div key={label as string} className="glass" style={{ padding: '14px 6px', borderRadius: 18 }}>
                <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#FFE8A3', fontVariantNumeric: 'tabular-nums' }}>
                  {pad(Number(val))}
                </div>
                <div style={{ fontSize: '.7rem', opacity: 0.7, marginTop: 4, letterSpacing: 1 }}>
                  {label}
                </div>
              </div>
            ))}
          </div>

          <div data-fw className="ny-card" style={{ marginTop: 24, textAlign: 'center' }}>
            {latest ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: '1.5rem', margin: 0, color: '#F3F6FF' }}>📱 {latest.name}</h2>
                  <span className="glass" style={{ padding: '4px 12px', borderRadius: 999, color: '#7CC4FF', fontSize: '.84rem' }}>
                    {latest.version}
                  </span>
                </div>
                <p style={{ marginTop: 12, color: '#DCE5FF', opacity: 0.86 }}>
                  {latest.description || 'Glass Hub 安卓客户端'}
                </p>
                <div style={{ marginTop: 22, display: 'inline-flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <a href={latest.download_url} className="ny-gold-btn">⬇️ 立即下载 APK</a>
                </div>
                {latest.changelog && (
                  <div style={{ marginTop: 20, padding: 16, borderRadius: 16, background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)', whiteSpace: 'pre-wrap', color: '#E6ECFF', textAlign: 'left' }}>
                    <strong style={{ color: '#FFE8A3' }}>🎉 更新日志</strong>
                    {'\n'}{latest.changelog}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 style={{ color: '#F3F6FF' }}>📱 客户端即将发布</h2>
                <p style={{ marginTop: 10, color: '#DCE5FF', opacity: 0.85 }}>
                  后台发布版本后这里会出现下载按钮
                </p>
              </>
            )}
          </div>
        </div>

        <button
          className="ny-preview-btn"
          onClick={startPreview}
          style={previewCount !== null ? { cursor: 'wait', opacity: 0.85 } : undefined}
        >
          {previewCount !== null ? `⏳ 倒计时 ${previewCount}...` : '🎊 预览 10 秒跨年'}
        </button>

        <button
          className="ny-sound-btn"
          onClick={() => {
            const next = !soundOn;
            setSoundOn(next);
            soundOnRef.current = next;
            if (next) {
              ensureAudio();
              sfxTick();
            }
          }}
        >
          {soundOn ? '🔊 音效开' : '🔇 音效关'}
        </button>
      </div>
    </>
  );
}
