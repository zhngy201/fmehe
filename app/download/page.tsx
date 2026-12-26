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

const MAX_TEXT_POINTS = 600;

const FLY_END = 1.5;
const CROSS_END = 2.0;
const STABLE_END = 4.7;
const FADE_END = 6.5;

type Kind = 'peony' | 'chrysanthemum' | 'willow' | 'ring';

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
};

const textPointCache = new Map<string, { x: number; y: number }[]>();
const textImageCache = new Map<string, { sharp: HTMLCanvasElement; glow: HTMLCanvasElement }>();

function getTextImages(text: string, w: number, h: number, cx: number, cy: number) {
  const key = `${text}|${w}|${h}|${Math.round(cx)}|${Math.round(cy)}`;
  const cached = textImageCache.get(key);
  if (cached) return cached;

  const maxWidth = Math.min(w * 0.68, 720);
  const fontSize = Math.min(maxWidth / text.length, 122);
  const fontStr = `900 ${fontSize}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;

  const sharp = document.createElement('canvas');
  sharp.width = w;
  sharp.height = h;
  const sctx = sharp.getContext('2d');
  if (!sctx) return null;
  sctx.font = fontStr;
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';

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

  const glow = document.createElement('canvas');
  glow.width = w;
  glow.height = h;
  const gctx = glow.getContext('2d');
  if (!gctx) return null;
  gctx.font = fontStr;
  gctx.textAlign = 'center';
  gctx.textBaseline = 'middle';
  gctx.shadowColor = '#FFB700';
  gctx.shadowBlur = fontSize * 0.55;
  gctx.fillStyle = '#FFD700';
  gctx.fillText(text, cx, cy);
  gctx.fillText(text, cx, cy);

  const result = { sharp, glow };
  textImageCache.set(key, result);
  return result;
}

function getTextPoints(text: string, w: number, h: number, cx: number, cy: number) {
  const key = `${text}|${w}|${h}|${Math.round(cx)}|${Math.round(cy)}`;
  const cached = textPointCache.get(key);
  if (cached) return cached;

  const maxWidth = Math.min(w * 0.68, 720);
  const fontSize = Math.min(maxWidth / text.length, 122);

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
  const step = 3;
  const raw: { x: number; y: number }[] = [];

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (img[(y * w + x) * 4 + 3] > 90) raw.push({ x, y });
    }
  }

  let points = raw;
  if (raw.length > MAX_TEXT_POINTS) {
    points = [];
    const ratio = raw.length / MAX_TEXT_POINTS;
    for (let i = 0; i < MAX_TEXT_POINTS; i++) {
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

  // 预览用倒计时：3 → 2 → 1 → 放烟花
  const [previewCountdown, setPreviewCountdown] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const newYearTriggeredRef = useRef(false);
  const lastSecondFiredRef = useRef(-1);
  const lastPreviewAtRef = useRef(0);
  const previewTimersRef = useRef<number[]>([]);

  const stateRef = useRef({
    started: false,
    bursts: [] as BurstParticle[],
    mars: [] as MarsParticle[],
    flashes: [] as Flash[],
    bgFireworks: [] as BgFirework[],
    textFireworks: [] as TextFirework[],
    nextBgTime: Infinity,
    blocks: [] as BlockState[],
    bgLimit: 3,
    dense: false,
    spawnText: null as ((text: string) => void) | null,
  });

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
    if (isJan1) setEggMode(true);

    if (isJan1) {
      const key = `new-year-egg-${now.getFullYear()}`;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, '1');
        const sign = LUCKY_SIGNS[Math.floor(Math.random() * LUCKY_SIGNS.length)];
        setLuckySign(sign);
        setEggBanner(sign);
        setTimeout(() => setEggBanner(''), 9000);
      }
    }
  }, []);

  // 距离元旦的倒计时 + 最后 10 秒数字烟花
  useEffect(() => {
    const getTarget = () => {
      const now = new Date();
      return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
    };

    let target = getTarget();

    const tick = () => {
      const now = Date.now();
      const diff = target.getTime() - now;

      if (diff <= 0) {
        setCelebrating(true);
        setEggMode(true);
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });

        if (!newYearTriggeredRef.current) {
          newYearTriggeredRef.current = true;
          stateRef.current.dense = true;
          stateRef.current.bgLimit = 4;
          setTimeout(() => {
            stateRef.current.dense = false;
            stateRef.current.bgLimit = 3;
          }, 18000);
        }

        target = getTarget();
        return;
      }

      const s = Math.floor(diff / 1000);
      setCountdown({
        days: Math.floor(s / 86400),
        hours: Math.floor((s % 86400) / 3600),
        minutes: Math.floor((s % 3600) / 60),
        seconds: s % 60,
      });

      if (diff <= 10000 && diff > 0) {
        if (s !== lastSecondFiredRef.current) {
          lastSecondFiredRef.current = s;
          stateRef.current.spawnText?.(String(s));
        }
      }
    };

    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  // 彩蛋模式：带字烟花随机常驻，一次一条
  useEffect(() => {
    if (!eggMode || !clicked) return;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (!eggMode) return;
      if (stateRef.current.textFireworks.length > 0) return;

      const text = BLESS_TEXTS[Math.floor(Math.random() * BLESS_TEXTS.length)];
      stateRef.current.spawnText?.(text);
    }, 12000 + Math.random() * 6000);

    return () => clearInterval(timer);
  }, [eggMode, clicked]);

  // 预览：3 秒倒计时后放一条随机带字烟花
  const startPreview = () => {
    const now = performance.now();
    if (now - lastPreviewAtRef.current < 3500) return;
    lastPreviewAtRef.current = now;

    previewTimersRef.current.forEach(t => clearTimeout(t));
    previewTimersRef.current = [];

    setClicked(true);
    setEggMode(true);
    setPreviewCountdown(3);

    [2, 1, 0].forEach((val, idx) => {
      const id = window.setTimeout(() => {
        if (val > 0) {
          setPreviewCountdown(val);
        } else {
          setPreviewCountdown(null);
          const text = BLESS_TEXTS[Math.floor(Math.random() * BLESS_TEXTS.length)];
          stateRef.current.spawnText?.(text);
        }
      }, (idx + 1) * 1000);
      previewTimersRef.current.push(id);
    });
  };

  useEffect(() => {
    return () => {
      previewTimersRef.current.forEach(t => clearTimeout(t));
    };
  }, []);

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

    const spawnText = (text: string) => {
      const centerX = width * (0.3 + Math.random() * 0.4);
      const centerY = height * (0.18 + Math.random() * 0.14);

      const points = getTextPoints(text, width, height, centerX, centerY);
      if (points.length === 0) return;

      const sideOffsets: [number, number][] = [
        [-width * 0.26, -height * 0.02],
        [width * 0.26, -height * 0.02],
      ];
      sideOffsets.forEach(([ox, oy]) => {
        const sx = Math.max(20, Math.min(width - 20, centerX + ox));
        const tx = sx + (Math.random() - 0.5) * 80;
        const ty = Math.max(70, centerY + oy);
        pushBgFirework(sx, height + 10, tx, ty, 0.95 + Math.random() * 0.2, 'peony');
      });

      const particles: TextParticle[] = points.map(pt => {
        const startX = pt.x + (Math.random() - 0.5) * 60;
        const startY = height + 20 + Math.random() * 60;
        const cx = startX + (pt.x - startX) * 0.55 + (Math.random() - 0.5) * 90;
        const cy = height * 0.42 + (Math.random() - 0.5) * 60;

        return {
          sx: startX,
          sy: startY,
          cx,
          cy,
          tx: pt.x,
          ty: pt.y,
          elapsed: 0,
          duration: 1.2 + Math.random() * 0.35,
          delay: Math.random() * 0.35,
          color: Math.random() < 0.55
            ? '#FFE8A3'
            : PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 1.4 + Math.random() * 0.9,
          trail: [],
          trailLen: 5 + Math.floor(Math.random() * 4),
        };
      });

      const sparks: SparkOnText[] = [];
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
      });

      stateRef.current.flashes.push({
        x: centerX,
        y: height * 0.55,
        color: '#FFFFFF',
        bornAt: performance.now(),
        life: 0.9,
        size: 130,
      });

      stateRef.current.nextBgTime = performance.now() + 2000;
    };

    stateRef.current.spawnText = spawnText;

    const spawnBgFirework = () => {
      if (stateRef.current.bgFireworks.length >= stateRef.current.bgLimit) return;

      const kinds: Kind[] = ['peony', 'chrysanthemum', 'willow', 'ring'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];

      const startX = width * (0.12 + Math.random() * 0.76);
      const targetX = startX + (Math.random() - 0.5) * 180;
      const targetY = height * (0.14 + Math.random() * 0.26);

      pushBgFirework(
        startX, height + 10, targetX, targetY,
        0.7 + Math.random() * 0.3, kind
      );
    };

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

      if (now >= stateRef.current.nextBgTime) {
        spawnBgFirework();

        if (textActive) {
          stateRef.current.nextBgTime = now + 1800 + Math.random() * 800;
        } else if (stateRef.current.dense) {
          stateRef.current.nextBgTime = now + 520 + Math.random() * 380;
        } else {
          stateRef.current.nextBgTime = now + 780 + Math.random() * 520;
        }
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
              life: 0.9,
              size: 120,
            });
          }
        } else {
          // 处理爆炸后的粒子
          const ps = fw.particles;
          for (let j = ps.length - 1; j >= 0; j--) {
            const p = ps[j];
            p.trail.push({ x: p.x, y: p.y });
            if (p.trail.length > p.trailLen) p.trail.shift();

            p.vx *= p.drag;
            p.vy *= p.drag;
            p.vy += p.gravity;
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;

            if (p.alpha <= 0) {
              ps.splice(j, 1);
              continue;
            }

            ctx.globalAlpha = Math.max(0, p.alpha);
            if (p.trailLen > 0 && p.trail.length > 1) {
              ctx.strokeStyle = p.color;
              ctx.lineWidth = p.size * 0.5;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p.trail[0].x, p.trail[0].y);
              for (let k = 1; k < p.trail.length; k++) {
                ctx.lineTo(p.trail[k].x, p.trail[k].y);
              }
              ctx.stroke();
            }
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          if (!fw.innerDone && now >= fw.innerBurstAt) {
            fw.innerDone = true;
            stateRef.current.flashes.push({
              x: fw.targetX,
              y: fw.targetY,
              color: fw.innerColor,
              bornAt: now,
              life: 0.5,
              size: 60,
            });
          }

          if (ps.length === 0) {
            stateRef.current.bgFireworks.splice(i, 1);
          }
        }
      }

      // ===== 处理文字烟花 =====
      for (let i = stateRef.current.textFireworks.length - 1; i >= 0; i--) {
        const tf = stateRef.current.textFireworks[i];
        const age = (now - tf.bornAt) / 1000;

        if (age < STABLE_END) {
          const isStable = age >= FLY_END;
          const isCross = age >= CROSS_END;

          for (const p of tf.particles) {
            p.elapsed += dt;
            if (p.elapsed < p.delay) continue;

            let x: number, y: number;
            if (isStable) {
              x = p.tx + Math.sin(now * 0.003 + p.sx * 0.01) * 1.5;
              y = p.ty + Math.cos(now * 0.004 + p.sy * 0.01) * 1.5;
            } else if (isCross) {
              const ct = Math.min(1, (age - FLY_END) / (CROSS_END - FLY_END));
              x = p.cx * (1 - ct) + p.tx * ct;
              y = p.cy * (1 - ct) + p.ty * ct;
            } else {
              const t = Math.min(1, (p.elapsed - p.delay) / p.duration);
              const e = easeOutCubic(t);
              const inv = 1 - e;
              x = inv * inv * p.sx + 2 * inv * e * p.cx + e * e * p.tx;
              y = inv * inv * p.sy + 2 * inv * e * p.cy + e * e * p.ty;
            }

            p.trail.push({ x, y });
            if (p.trail.length > p.trailLen) p.trail.shift();

            ctx.globalAlpha = 1;
            if (p.trail.length > 1) {
              ctx.strokeStyle = p.color;
              ctx.lineWidth = p.size * 0.5;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p.trail[0].x, p.trail[0].y);
              for (let k = 1; k < p.trail.length; k++) {
                ctx.lineTo(p.trail[k].x, p.trail[k].y);
              }
              ctx.stroke();
            }
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(x, y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }

          if (isStable) {
            for (const sp of tf.sparks) {
              const sx = sp.baseX + Math.sin(now * 0.005 * sp.speed + sp.phase) * 3;
              const sy = sp.baseY + Math.cos(now * 0.006 * sp.speed + sp.phase) * 3;
              const alpha = 0.5 + 0.5 * Math.sin(now * 0.008 * sp.speed + sp.phase);
              ctx.globalAlpha = Math.max(0, alpha);
              ctx.fillStyle = sp.color;
              ctx.beginPath();
              ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
        }

        if (age >= STABLE_END) {
          if (!tf.fadeInit) {
            tf.fadeInit = true;
            for (const p of tf.particles) {
              tf.fadeParticles.push({
                x: p.tx,
                y: p.ty,
                vx: (Math.random() - 0.5) * 0.8,
                vy: -0.3 - Math.random() * 0.6,
                size: p.size * (0.5 + Math.random() * 0.3),
                color: p.color,
                trail: [],
              });
            }
          }

          const fadeT = Math.min(1, (age - STABLE_END) / (FADE_END - STABLE_END));
          const fadeAlpha = 1 - fadeT;

          for (let j = tf.fadeParticles.length - 1; j >= 0; j--) {
            const fp = tf.fadeParticles[j];
            fp.trail.push({ x: fp.x, y: fp.y });
            if (fp.trail.length > 6) fp.trail.shift();
            fp.vx *= 0.99;
            fp.vy += 0.008;
            fp.x += fp.vx;
            fp.y += fp.vy;

            ctx.globalAlpha = fadeAlpha * 0.8;
            if (fp.trail.length > 1) {
              ctx.strokeStyle = fp.color;
              ctx.lineWidth = fp.size * 0.4;
              ctx.beginPath();
              ctx.moveTo(fp.trail[0].x, fp.trail[0].y);
              for (let k = 1; k < fp.trail.length; k++) {
                ctx.lineTo(fp.trail[k].x, fp.trail[k].y);
              }
              ctx.stroke();
            }
            ctx.fillStyle = fp.color;
            ctx.beginPath();
            ctx.arc(fp.x, fp.y, fp.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          if (age >= FADE_END) {
            stateRef.current.textFireworks.splice(i, 1);
          }
        }
      }

      // ===== 处理 Mars 粒子 =====
      for (let i = stateRef.current.mars.length - 1; i >= 0; i--) {
        const m = stateRef.current.mars[i];
        m.elapsed += dt;
        if (m.elapsed < m.delay) continue;

        const t = Math.min(1, (m.elapsed - m.delay) / m.duration);
        const e = easeOutCubic(t);
        const inv = 1 - e;
        const x = inv * inv * m.sx + 2 * inv * e * m.cx + e * e * m.tx;
        const y = inv * inv * m.sy + 2 * inv * e * m.cy + e * e * m.ty;

        m.trail.push({ x, y });
        if (m.trail.length > 8) m.trail.shift();

        ctx.globalAlpha = 1;
        if (m.trail.length > 1) {
          ctx.strokeStyle = m.color;
          ctx.lineWidth = m.size * 0.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.trail[0].x, m.trail[0].y);
          for (let k = 1; k < m.trail.length; k++) {
            ctx.lineTo(m.trail[k].x, m.trail[k].y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(x, y, m.size, 0, Math.PI * 2);
        ctx.fill();

        if (t >= 1) {
          stateRef.current.bursts.push(...createMainBurst(m.tx, m.ty));
          if (m.isMain && m.targetEl) {
            const bState = stateRef.current.blocks[m.blockIndex];
            if (bState && !bState.mainLanded) {
              bState.mainLanded = true;
              triggerFlyIn(bState.el, m.tx, m.ty);
            }
          }
          stateRef.current.mars.splice(i, 1);
        }
      }

      // ===== 处理 bursts 粒子 =====
      for (let i = stateRef.current.bursts.length - 1; i >= 0; i--) {
        const p = stateRef.current.bursts[i];
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > p.trailLen) p.trail.shift();

        p.vx *= p.drag;
        p.vy *= p.drag;
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          stateRef.current.bursts.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.trailLen > 0 && p.trail.length > 1) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let k = 1; k < p.trail.length; k++) {
            ctx.lineTo(p.trail[k].x, p.trail[k].y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ===== 处理 flashes =====
      for (let i = stateRef.current.flashes.length - 1; i >= 0; i--) {
        const f = stateRef.current.flashes[i];
        const t = (now - f.bornAt) / 1000 / f.life;
        if (t >= 1) {
          stateRef.current.flashes.splice(i, 1);
          continue;
        }
        const radius = f.size * (1 + t * 3);
        const alpha = (1 - t) * 0.6;
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, radius);
        grad.addColorStop(0, f.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#0a0a1f] via-[#1a1033] to-[#0a0a1f] text-white overflow-hidden">
      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-0" />

      <div ref={contentRef} className="relative z-10 max-w-3xl mx-auto px-4 py-12">
        {eggBanner && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-yellow-400 to-pink-500 text-black font-bold px-6 py-3 rounded-full shadow-lg">
            {eggBanner}
          </div>
        )}

        <h1 className="text-4xl font-black text-center mb-2 bg-gradient-to-r from-yellow-300 via-pink-400 to-purple-400 bg-clip-text text-transparent">
          下载中心
        </h1>

        <div className="text-center mb-8">
          <p className="text-sm text-white/60 mb-3">
            {celebrating ? '🎊 新年快乐！' : '距离元旦还有'}
          </p>
          <div className="flex justify-center gap-4">
            {[
              { label: '天', value: countdown.days },
              { label: '时', value: countdown.hours },
              { label: '分', value: countdown.minutes },
              { label: '秒', value: countdown.seconds },
            ].map(({ label, value }) => (
              <div key={label} className="text-center">
                <div className="text-3xl font-black tabular-nums text-yellow-300">
                  {String(value).padStart(2, '0')}
                </div>
                <div className="text-xs text-white/40">{label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center mb-8">
          <button
            onClick={startPreview}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-yellow-400 to-pink-500 text-black font-bold hover:scale-105 transition-transform active:scale-95"
          >
            {previewCountdown !== null
              ? `倒计时 ${previewCountdown}...`
              : '🎆 预览烟花'}
          </button>
        </div>

        <div className="space-y-4">
          {apps.map(app => (
            <div
              key={app.id}
              data-fw
              className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-5 hover:border-yellow-400/30 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-lg">{app.name}</h3>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-300">
                      v{app.version}
                    </span>
                    {app.size && (
                      <span className="text-xs text-white/40">{app.size}</span>
                    )}
                  </div>
                  {app.description && (
                    <p className="text-sm text-white/60 mb-2">{app.description}</p>
                  )}
                  {app.changelog && (
                    <p className="text-xs text-white/40">{app.changelog}</p>
                  )}
                </div>
                <a
                  href={app.download_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 px-4 py-2 rounded-lg bg-gradient-to-r from-yellow-400 to-pink-500 text-black font-bold text-sm hover:scale-105 transition-transform"
                >
                  下载
                </a>
              </div>
            </div>
          ))}

          {apps.length === 0 && (
            <div className="text-center text-white/40 py-12">暂无应用</div>
          )}
        </div>
      </div>
    </div>
  );
}
