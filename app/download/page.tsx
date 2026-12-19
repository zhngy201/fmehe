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

const MAX_TEXT_POINTS = 1200;

const FLY_END = 1.4;
const STABLE_END = 3.4;
const FADE_DUR = 1.4;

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
  tx: number; ty: number;
  elapsed: number;
  duration: number;
  delay: number;
  color: string;
  size: number;
  fadeElapsed: number;
  fadeVx: number;
  fadeVy: number;
  fadeInit: boolean;
};

type TextFirework = {
  particles: TextParticle[];
  bornAt: number;
  text: string;
  centerY: number;
};

const textPointCache = new Map<string, { x: number; y: number }[]>();
const textImageCache = new Map<string, HTMLCanvasElement>();

function getTextImage(text: string, w: number, h: number, centerY: number) {
  const key = `${text}|${w}|${h}|${Math.round(centerY)}`;
  const cached = textImageCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cctx = c.getContext('2d');
  if (!cctx) return null;

  const maxWidth = Math.min(w * 0.86, 900);
  const fontSize = Math.min(maxWidth / text.length, 140);

  cctx.font = `900 ${fontSize}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';

  cctx.shadowColor = '#FFB700';
  cctx.shadowBlur = fontSize * 0.35;
  cctx.fillStyle = '#FFD700';
  cctx.fillText(text, w / 2, centerY);
  cctx.fillText(text, w / 2, centerY);

  cctx.shadowColor = '#FFFFFF';
  cctx.shadowBlur = fontSize * 0.06;
  cctx.fillStyle = '#FFFFFF';
  cctx.fillText(text, w / 2, centerY);

  textImageCache.set(key, c);
  return c;
}

function getTextPoints(text: string, w: number, h: number, centerY: number) {
  const key = `${text}|${w}|${h}|${Math.round(centerY)}`;
  const cached = textPointCache.get(key);
  if (cached) return cached;

  const maxWidth = Math.min(w * 0.86, 900);
  const fontSize = Math.min(maxWidth / text.length, 140);

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return [];

  octx.fillStyle = '#fff';
  octx.font = `900 ${fontSize}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillText(text, w / 2, centerY);

  const img = octx.getImageData(0, 0, w, h).data;
  const step = 2;
  const raw: { x: number; y: number }[] = [];

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (img[(y * w + x) * 4 + 3] > 100) raw.push({ x, y });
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

  const [eggModal, setEggModal] = useState(false);
  const [eggBanner, setEggBanner] = useState('');
  const [isNewYearDay, setIsNewYearDay] = useState(false);
  const [luckySign, setLuckySign] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const newYearTriggeredRef = useRef(false);

  const stateRef = useRef({
    started: false,
    bursts: [] as BurstParticle[],
    mars: [] as MarsParticle[],
    flashes: [] as Flash[],
    bgFireworks: [] as BgFirework[],
    textFireworks: [] as TextFirework[],
    nextBgTime: Infinity,
    blocks: [] as BlockState[],
    bgLimit: 2,
    dense: false,
    spawnText: null as ((cx: number, cy: number, text: string) => void) | null,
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

  const triggerBless = (text: string) => {
    const spawn = stateRef.current.spawnText;
    if (!spawn) return;
    spawn(window.innerWidth / 2, Math.max(140, window.innerHeight * 0.28), text);
  };

  const triggerNewYearEgg = () => {
    if (newYearTriggeredRef.current) return;
    newYearTriggeredRef.current = true;

    setCelebrating(true);
    if (!luckySign) {
      setLuckySign(LUCKY_SIGNS[Math.floor(Math.random() * LUCKY_SIGNS.length)]);
    }

    stateRef.current.dense = true;
    stateRef.current.bgLimit = 4;
    stateRef.current.nextBgTime = performance.now() + 60;

    setTimeout(() => triggerBless('新年快乐'), 200);
    setTimeout(() => triggerBless('万事如意'), 4600);
    setTimeout(() => triggerBless('心想事成'), 9000);

    setTimeout(() => setEggModal(true), 13000);

    setTimeout(() => {
      stateRef.current.dense = false;
      stateRef.current.bgLimit = 2;
    }, 22000);
  };

  useEffect(() => {
    const target = new Date(new Date().getFullYear() + 1, 0, 1, 0, 0, 0);

    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (diff <= 0) {
        setCelebrating(true);
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        triggerNewYearEgg();
        return;
      }
      const s = Math.floor(diff / 1000);
      setCountdown({
        days: Math.floor(s / 86400),
        hours: Math.floor((s % 86400) / 3600),
        minutes: Math.floor((s % 3600) / 60),
        seconds: s % 60,
      });
    };

    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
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

    const spawnText = (cx: number, cy: number, text: string) => {
      const centerY = Math.max(140, height * 0.28);
      const points = getTextPoints(text, width, height, centerY);
      if (points.length === 0) return;

      const particles: TextParticle[] = points.map(pt => ({
        sx: cx + (Math.random() - 0.5) * 26,
        sy: cy + (Math.random() - 0.5) * 26,
        tx: pt.x,
        ty: pt.y,
        elapsed: 0,
        duration: 0.9 + Math.random() * 0.25,
        delay: Math.random() * 0.2,
        color: Math.random() < 0.8
          ? '#FFE8A3'
          : PALETTE[Math.floor(Math.random() * PALETTE.length)],
        size: 1.6 + Math.random() * 0.7,
        fadeElapsed: 0,
        fadeVx: 0,
        fadeVy: 0,
        fadeInit: false,
      }));

      stateRef.current.textFireworks.length = 0;
      stateRef.current.textFireworks.push({
        particles,
        bornAt: performance.now(),
        text,
        centerY,
      });

      stateRef.current.flashes.push({
        x: cx,
        y: cy,
        color: '#FFFFFF',
        bornAt: performance.now(),
        life: 0.6,
        size: 100,
      });

      stateRef.current.nextBgTime = performance.now() + 5000;
    };

    stateRef.current.spawnText = spawnText;

    const spawnBgFirework = () => {
      if (stateRef.current.bgFireworks.length >= stateRef.current.bgLimit) return;

      const kinds: Kind[] = ['peony', 'chrysanthemum', 'willow', 'ring'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];

      const startX = width * (0.12 + Math.random() * 0.76);
      const targetX = startX + (Math.random() - 0.5) * 180;
      const targetY = height * (0.14 + Math.random() * 0.26);

      stateRef.current.bgFireworks.push({
        startX,
        startY: height + 10,
        targetX,
        targetY,
        riseElapsed: 0,
        riseDuration: 0.7 + Math.random() * 0.3,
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

      setTimeout(() => {
        const text = BLESS_TEXTS[Math.floor(Math.random() * BLESS_TEXTS.length)];
        triggerBless(text);
      }, 1200);
    };

    window.addEventListener('pointerdown', handlePointerDown);

    let raf = 0;
    let stopped = false;
    let lastTime = performance.now();
    let frameCount = 0;

    const loop = (now: number) => {
      if (stopped) return;

      if (document.hidden) {
        lastTime = now;
        raf = requestAnimationFrame(loop);
        return;
      }

      frameCount++;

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

      for (let i = stateRef.current.textFireworks.length - 1; i >= 0; i--) {
        const tf = stateRef.current.textFireworks[i];
        const age = (now - tf.bornAt) / 1000;

        if (age > FLY_END + (STABLE_END - FLY_END) + FADE_DUR + 0.6) {
          stateRef.current.textFireworks.splice(i, 1);
          continue;
        }

        if (age < FLY_END) {
          for (const p of tf.particles) {
            if (p.delay > 0) {
              p.delay -= dt;
              continue;
            }
            p.elapsed += dt;
            const t = Math.min(1, p.elapsed / p.duration);
            if (t >= 1) continue;
            const e = easeOutCubic(t);
            const x = p.sx + (p.tx - p.sx) * e;
            const y = p.sy + (p.ty - p.sy) * e;

            ctx.globalAlpha = 1;
            ctx.fillStyle = p.color;
            ctx.fillRect(x - p.size * 0.75, y - p.size * 0.75, p.size * 1.5, p.size * 1.5);
          }
        } else if (age < STABLE_END) {
          const tc = getTextImage(tf.text, width, height, tf.centerY);
          if (tc) {
            const fadeIn = Math.min(1, (age - FLY_END) / 0.25);
            ctx.globalAlpha = fadeIn;
            ctx.drawImage(tc, 0, 0);
          }

          ctx.globalAlpha = 1;
          for (let k = 0; k < 24; k++) {
            const idx = Math.floor(Math.random() * tf.particles.length);
            const p = tf.particles[idx];
            const flicker = 0.4 + 0.6 * Math.random();
            ctx.globalAlpha = flicker;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(p.tx - 1.6, p.ty - 1.6, 3.2, 3.2);
          }
        } else {
          for (const p of tf.particles) {
            if (!p.fadeInit) {
              p.fadeInit = true;
              p.fadeVx = (Math.random() - 0.5) * 18;
              p.fadeVy = -5 - Math.random() * 14;
            }
            p.fadeElapsed += dt;
            const t = Math.min(1, p.fadeElapsed / FADE_DUR);
            const x = p.tx + p.fadeVx * t * 2;
            const y = p.ty + p.fadeVy * t * 2 + t * t * 26;

            ctx.globalAlpha = 1 - t;
            ctx.fillStyle = p.color;
            ctx.fillRect(x - p.size * 0.7, y - p.size * 0.7, p.size * 1.4, p.size * 1.4);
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

        ctx.globalAlpha = alpha * 0.28;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha * 0.8;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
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
        .ny-egg-modal {
          position: fixed; inset: 0; z-index: 3000;
          display: flex; align-items: center; justify-content: center;
          background: rgba(5, 8, 25, 0.55);
          backdrop-filter: blur(6px);
          animation: eggFade 0.5s ease;
        }
        @keyframes eggFade { from { opacity: 0; } to { opacity: 1; } }
        .ny-egg-card {
          max-width: min(520px, 92vw);
          padding: 36px 32px;
          border-radius: 28px;
          text-align: center;
          background: linear-gradient(145deg, rgba(255,255,255,.16), rgba(255,255,255,.05));
          border: 1px solid rgba(255, 220, 140, 0.5);
          box-shadow: 0 20px 80px rgba(255, 180, 90, 0.35), inset 0 1px 1px rgba(255,255,255,.6);
          backdrop-filter: blur(20px);
          animation: eggPop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes eggPop {
          from { transform: scale(0.7); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .ny-egg-title {
          font-size: clamp(1.6rem, 5vw, 2.4rem);
          font-weight: 800;
          background: linear-gradient(100deg, #FFE8A3, #FFB7C5, #7CC4FF, #FFD700);
          background-size: 300% 100%;
          -webkit-background-clip: text; background-clip: text; color: transparent;
          animation: nyTitle 4s linear infinite;
          margin-bottom: 12px;
        }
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
        @media (max-width: 640px) {
          .ny-content { padding: 18px 14px 90px; }
          .ny-card { padding: 20px; }
          .ny-egg-card { padding: 26px 20px; }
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
            烟花在点击处炸开，火星四散，内容从落点长出并归位
          </div>
        </div>

        <div ref={contentRef} className="ny-content">
          <div data-fw style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 800, letterSpacing: 1, color: '#EAF2FF' }}>
              {isNewYearDay ? '🎊 Glass Hub · 元旦快乐' : '✨ Glass Hub · 跨年夜'}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <Link href="/" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}>🏠 首页</Link>
              <Link href="/admin" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}>🛠️ 后台</Link>
            </div>
          </div>

          <div data-fw style={{ textAlign: 'center', padding: '40px 0 20px' }}>
            <div className="glass" style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, color: '#FFE8A3' }}>
              {isNewYearDay ? '🎊 元旦快乐 · 新年新起点' : '🎆 公历跨年倒计时'}
            </div>
            <h1 className="ny-title">
              {celebrating ? '🎊 新年快乐 · Happy New Year' : '软件下载 · 跨年夜'}
            </h1>
            <p style={{ opacity: 0.84, color: '#D9E3FF', marginTop: 10 }}>
              {isNewYearDay
                ? '新的一年，新的资源，新的开始'
                : '烟花盛放的瞬间，下载按钮飞回原位'}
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

        {eggModal && (
          <div className="ny-egg-modal" onClick={() => setEggModal(false)}>
            <div className="ny-egg-card" onClick={e => e.stopPropagation()}>
              <div style={{ fontSize: 56, marginBottom: 8 }}>🎉</div>
              <div className="ny-egg-title">新年快乐！</div>
              <p style={{ color: '#E8ECFF', lineHeight: 1.8, marginBottom: 18 }}>
                Happy New Year · {new Date().getFullYear()}
              </p>
              <p style={{ color: '#FFE8A3', fontSize: 0.95, lineHeight: 1.7, marginBottom: 22 }}>
                {luckySign || LUCKY_SIGNS[0]}
              </p>
              <button
                className="glass"
                onClick={() => setEggModal(false)}
                style={{
                  padding: '10px 28px',
                  borderRadius: 999,
                  cursor: 'pointer',
                  color: '#FFE8A3',
                  fontWeight: 700,
                }}
              >
                开启新的一年
              </button>
            </div>
          </div>
        )}

        <button
          className="ny-preview-btn"
          onClick={() => {
            setClicked(true);
            triggerNewYearEgg();
          }}
        >
          🎊 预览跨年彩蛋
        </button>
      </div>
    </>
  );
}
