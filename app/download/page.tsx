'use client';
// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const PALETTE = ['#FFD700','#FF3B5C','#FF7AB8','#4FD8FF','#B77CFF','#FFF08A','#FF9F43','#5CFFB8'];
const LUCKY_SIGNS = [
  '🧧 新年第一签：资源满满，下载不卡',
  '🎉 新年第一签：文章篇篇爆，文件秒秒传',
  '✨ 新年第一签：代码不报错，部署一次绿',
  '🌟 新年第一签：所愿皆所得，所行化坦途',
  '🔥 新年第一签：流量滚滚来，服务器稳如狗',
  '🍀 新年第一签：bug 全清空，好运拉满格',
];
const BLESS_TEXTS = ['新年快乐','万事如意','心想事成','大吉大利','阖家幸福'];

const FLY_END = 1.5, CROSS_END = 2.0, STABLE_END = 4.8, FADE_END = 6.5;
const CD_FLY_END = 0.42, CD_CROSS_END = 0.60, CD_HOLD_END = 0.88, CD_FADE_END = 1.12;

const textPointCache = new Map();
const textImageCache = new Map();

let audioCtx = null;
function ensureAudio() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}
function sfxTick() {
  const ac = ensureAudio(); if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(480, t + 0.08);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.14);
}
function sfxBoom() {
  const ac = ensureAudio(); if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.26);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.42);
}
function sfxBell() {
  const ac = ensureAudio(); if (!ac) return;
  const t = ac.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t + i * 0.03);
    g.gain.setValueAtTime(0.0001, t + i * 0.03); g.gain.linearRampToValueAtTime(0.055, t + 0.03 + i * 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    o.connect(g); g.connect(ac.destination); o.start(t + i * 0.03); o.stop(t + 2);
  });
}

function getTextImages(text, w, h, cx, cy, isCountdown) {
  const key = `${text}|${w}|${h}|${Math.round(cx)}|${Math.round(cy)}|${isCountdown ? 'c' : 'b'}`;
  const cached = textImageCache.get(key); if (cached) return cached;
  const maxW = isCountdown ? Math.min(w * 0.42, 460) : Math.min(w * 0.68, 720);
  const fs = isCountdown ? Math.min(maxW, 360) : Math.min(maxW / text.length, 122);
  const font = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;

  const sharp = document.createElement('canvas');
  sharp.width = w; sharp.height = h;
  const sctx = sharp.getContext('2d'); if (!sctx) return null;
  sctx.font = font; sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
  if (isCountdown) {
    sctx.fillStyle = '#FFFFFF'; sctx.fillText(text, cx, cy);
    sctx.fillStyle = '#FFD700'; sctx.globalAlpha = 0.65; sctx.fillText(text, cx, cy); sctx.globalAlpha = 1;
  } else {
    const grad = sctx.createLinearGradient(cx - fs * text.length * 0.5, cy, cx + fs * text.length * 0.5, cy);
    grad.addColorStop(0, '#FFE8A3'); grad.addColorStop(0.3, '#FFD700');
    grad.addColorStop(0.65, '#FF7AB8'); grad.addColorStop(1, '#B77CFF');
    sctx.fillStyle = grad; sctx.fillText(text, cx, cy);
  }

  const glow = document.createElement('canvas');
  glow.width = w; glow.height = h;
  const gctx = glow.getContext('2d'); if (!gctx) return null;
  gctx.font = font; gctx.textAlign = 'center'; gctx.textBaseline = 'middle';
  gctx.shadowColor = isCountdown ? '#FF8A00' : '#FFB700';
  gctx.shadowBlur = fs * (isCountdown ? 0.65 : 0.55);
  gctx.fillStyle = isCountdown ? '#FF9F43' : '#FFD700';
  gctx.fillText(text, cx, cy); gctx.fillText(text, cx, cy);

  const res = { sharp, glow };
  textImageCache.set(key, res);
  return res;
}

function getTextPoints(text, w, h, cx, cy, isCountdown) {
  const key = `${text}|${w}|${h}|${Math.round(cx)}|${Math.round(cy)}|${isCountdown ? 'c' : 'b'}`;
  const cached = textPointCache.get(key); if (cached) return cached;
  const maxW = isCountdown ? Math.min(w * 0.42, 460) : Math.min(w * 0.68, 720);
  const fs = isCountdown ? Math.min(maxW, 360) : Math.min(maxW / text.length, 122);

  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const octx = off.getContext('2d'); if (!octx) return [];
  octx.fillStyle = '#fff';
  octx.font = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
  octx.textAlign = 'center'; octx.textBaseline = 'middle';
  octx.fillText(text, cx, cy);

  const img = octx.getImageData(0, 0, w, h).data;
  const step = isCountdown ? 4 : 3;
  const raw = [];
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step)
      if (img[(y * w + x) * 4 + 3] > 90) raw.push({ x, y });

  const limit = isCountdown ? 260 : 560;
  let points = raw;
  if (raw.length > limit) {
    points = [];
    const ratio = raw.length / limit;
    for (let i = 0; i < limit; i++) points.push(raw[Math.floor(i * ratio)]);
  }
  textPointCache.set(key, points);
  return points;
}

export default function DownloadPage() {
  const [apps, setApps] = useState([]);
  const [clicked, setClicked] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [eggBanner, setEggBanner] = useState('');
  const [isNewYearDay, setIsNewYearDay] = useState(false);
  const [eggMode, setEggMode] = useState(false);
  const [previewCount, setPreviewCount] = useState(null);
  const [soundOn, setSoundOn] = useState(true);

  const canvasRef = useRef(null);
  const contentRef = useRef(null);
  const startedRef = useRef(false);
  const newYearTriggeredRef = useRef(false);
  const lastSecondFiredRef = useRef(-1);
  const previewRunningRef = useRef(false);
  const previewTimersRef = useRef([]);
  const midnightTimersRef = useRef([]);
  const soundOnRef = useRef(true);

  const stateRef = useRef({
    bursts: [], mars: [], flashes: [], ripples: [], confetti: [],
    bgFireworks: [], textFireworks: [],
    nextBgTime: Infinity, bgLimit: 3, dense: false,
    spawnText: null, spawnCountdown: null, spawnMidnight: null,
    spawnPreviewBursts: null, addRipple: null, triggerEntry: null,
  });

  const nowInit = new Date();
  const newYearNum = nowInit.getMonth() === 0 && nowInit.getDate() === 1
    ? nowInit.getFullYear() : nowInit.getFullYear() + 1;

  useEffect(() => {
    fetch('/api/apps').then(r => r.json()).then(d => { if (Array.isArray(d)) setApps(d); }).catch(() => {});
  }, []);

  useEffect(() => { soundOnRef.current = soundOn; }, [soundOn]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const now = new Date();
    const isJan1 = now.getMonth() === 0 && now.getDate() === 1;
    setIsNewYearDay(isJan1);
    if (isJan1) {
      setCelebrating(true);
      setEggMode(true);
      setClicked(true);
      startedRef.current = true;
      try {
        const key = `new-year-egg-${now.getFullYear()}`;
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, '1');
          const sign = LUCKY_SIGNS[Math.floor(Math.random() * LUCKY_SIGNS.length)];
          setEggBanner(sign);
          setTimeout(() => setEggBanner(''), 9000);
        }
      } catch {}
    }
  }, []);

  useEffect(() => () => {
    previewTimersRef.current.forEach(t => clearTimeout(t));
    midnightTimersRef.current.forEach(t => clearTimeout(t));
  }, []);

  const enterMidnight = (bannerText) => {
    setCelebrating(true);
    setEggMode(true);
    setPreviewCount(null);
    setClicked(true);
    lastSecondFiredRef.current = -1;
    stateRef.current.dense = true;
    stateRef.current.bgLimit = 8;
    if (!startedRef.current) {
      startedRef.current = true;
      stateRef.current.triggerEntry?.(window.innerWidth / 2, window.innerHeight * 0.42, true);
    }
    setEggBanner(bannerText || `🎊 ${newYearNum} 新年快乐！所愿皆所得`);
    setTimeout(() => setEggBanner(''), 10000);
    if (soundOnRef.current) sfxBell();
    stateRef.current.spawnMidnight?.();
  };

  // 真实倒计时 + 最后 10 秒数字烟花
  useEffect(() => {
    const getTarget = () => new Date(new Date().getFullYear() + 1, 0, 1, 0, 0, 0);
    let target = getTarget();
    let lastRendered = -1;
    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (diff <= 0) {
        if (!newYearTriggeredRef.current) {
          newYearTriggeredRef.current = true;
          enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
        }
        target = getTarget();
        return;
      }
      const s = Math.floor(diff / 1000);
      if (s !== lastRendered) {
        lastRendered = s;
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
          stateRef.current.dense = true;
          stateRef.current.bgLimit = Math.max(stateRef.current.bgLimit, 6);
          stateRef.current.spawnCountdown?.(String(sec));
          stateRef.current.spawnPreviewBursts?.(sec);
          stateRef.current.addRipple?.(window.innerWidth / 2, window.innerHeight * 0.36, '#FFE8A3', 180, 0.8);
          if (soundOnRef.current) sfxTick();
        }
      }
    };
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, []);

  // 彩蛋常驻：短间隔检查，空档就放随机祝福文字烟花
  useEffect(() => {
    if (!eggMode) return;
    let cancelled = false;
    let timer = 0;
    const tick = () => {
      if (cancelled) return;
      if (
        !document.hidden &&
        !previewRunningRef.current &&
        stateRef.current.textFireworks.length === 0
      ) {
        const txt = BLESS_TEXTS[Math.floor(Math.random() * BLESS_TEXTS.length)];
        stateRef.current.spawnText?.(txt);
      }
      timer = window.setTimeout(tick, 3200 + Math.random() * 1800);
    };
    timer = window.setTimeout(tick, 900);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [eggMode]);

  const startPreview = () => {
    if (previewRunningRef.current) return;
    previewRunningRef.current = true;
    previewTimersRef.current.forEach(t => clearTimeout(t)); previewTimersRef.current = [];
    midnightTimersRef.current.forEach(t => clearTimeout(t)); midnightTimersRef.current = [];

    ensureAudio();
    setClicked(true);
    setCelebrating(false);
    setEggMode(false);
    setPreviewCount(10);
    stateRef.current.dense = true;
    stateRef.current.bgLimit = 6;
    stateRef.current.triggerEntry?.(window.innerWidth / 2, window.innerHeight * 0.42, true);

    const fireNum = (n) => {
      setPreviewCount(n);
      stateRef.current.dense = true;
      stateRef.current.bgLimit = 6;
      stateRef.current.spawnCountdown?.(String(n));
      stateRef.current.spawnPreviewBursts?.(n);
      stateRef.current.addRipple?.(window.innerWidth / 2, window.innerHeight * 0.36, '#FFE8A3', 180, 0.8);
      if (soundOnRef.current) sfxTick();
    };

    fireNum(10);
    for (let i = 1; i <= 9; i++) {
      const num = 10 - i;
      const id = setTimeout(() => { if (previewRunningRef.current) fireNum(num); }, i * 1000);
      previewTimersRef.current.push(id);
    }
    const idEnd = setTimeout(() => {
      previewRunningRef.current = false;
      enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
    }, 10000);
    previewTimersRef.current.push(idEnd);
  };

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = 0, height = 0;

    const resize = () => {
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = width * dpr; canvas.height = height * dpr;
      canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      textPointCache.clear(); textImageCache.clear();
    };
    resize();
    window.addEventListener('resize', resize);

    stateRef.current.nextBgTime = performance.now() + 350;
    const ease = t => 1 - Math.pow(1 - t, 3);

    const createMainBurst = (x, y) => {
      const arr = [];
      const main = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      for (let i = 0; i < 24; i++) {
        const a = (Math.PI * 2 * i) / 24 + Math.random() * 0.2;
        const sp = 3 + Math.random() * 1.4;
        arr.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.3,
          alpha: 1, decay: 0.011 + Math.random() * 0.01,
          color: Math.random() < 0.35 ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : main,
          size: 2 + Math.random() * 1.2, gravity: 0.035, drag: 0.988,
          trailLen: 3, trail: [],
        });
      }
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
        const sp = 0.8 + Math.random() * 0.6;
        arr.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          alpha: 1, decay: 0.035 + Math.random() * 0.015, color: '#FFFFFF',
          size: 2, gravity: 0.02, drag: 0.95, trailLen: 0, trail: [],
        });
      }
      return arr;
    };

    const createBgBurst = (x, y, kind) => {
      const main = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const secondary = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const arr = [];
      if (kind === 'peony') {
        const layers = [
          { n: 14, sp: 4.6, size: 2.2, decay: 0.013, trail: 3 },
          { n: 12, sp: 3.2, size: 1.8, decay: 0.014, trail: 2 },
          { n: 10, sp: 2.0, size: 1.6, decay: 0.015, trail: 1 },
        ];
        layers.forEach((layer, li) => {
          for (let i = 0; i < layer.n; i++) {
            const a = (Math.PI * 2 * i) / layer.n + Math.random() * 0.14;
            const sp = layer.sp * (0.92 + Math.random() * 0.16);
            arr.push({
              x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              alpha: 1, decay: layer.decay + Math.random() * 0.006,
              color: li === 0 ? (Math.random() < 0.75 ? main : secondary) : main,
              size: layer.size + Math.random() * 0.7, gravity: 0.03, drag: 0.984,
              trailLen: layer.trail, trail: [],
            });
          }
        });
      } else if (kind === 'chrysanthemum') {
        for (let i = 0; i < 28; i++) {
          const a = (Math.PI * 2 * i) / 28 + Math.random() * 0.12;
          const sp = 2.8 + Math.random() * 2.0;
          arr.push({
            x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            alpha: 1, decay: 0.01 + Math.random() * 0.006,
            color: Math.random() < 0.65 ? main : '#FFFFFF',
            size: 1.8 + Math.random() * 0.8, gravity: 0.036, drag: 0.986,
            trailLen: 4, trail: [],
          });
        }
      } else if (kind === 'willow') {
        for (let i = 0; i < 22; i++) {
          const a = (Math.PI * 2 * i) / 22 + Math.random() * 0.18;
          const sp = 2.2 + Math.random() * 1.4;
          arr.push({
            x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.4,
            alpha: 1, decay: 0.008 + Math.random() * 0.006,
            color: Math.random() < 0.85 ? '#FFD700' : '#FFF2A6',
            size: 1.7 + Math.random() * 0.9, gravity: 0.064, drag: 0.992,
            trailLen: 5, trail: [],
          });
        }
      } else if (kind === 'heart') {
        for (let i = 0; i < 28; i++) {
          const t = (Math.PI * 2 * i) / 28;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const sc = 0.24 + Math.random() * 0.03;
          arr.push({
            x, y, vx: hx * sc, vy: hy * sc,
            alpha: 1, decay: 0.012 + Math.random() * 0.005,
            color: Math.random() < 0.72 ? '#FF3B5C' : '#FF7AB8',
            size: 1.8 + Math.random() * 0.8, gravity: 0.022, drag: 0.986,
            trailLen: 3, trail: [],
          });
        }
      } else {
        for (let i = 0; i < 24; i++) {
          const a = (Math.PI * 2 * i) / 24;
          const sp = 4.2;
          arr.push({
            x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            alpha: 1, decay: 0.014 + Math.random() * 0.004,
            color: i % 2 === 0 ? main : secondary,
            size: 1.9 + Math.random() * 0.6, gravity: 0.024, drag: 0.988,
            trailLen: 2, trail: [],
          });
        }
      }
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.3;
        const sp = 0.7 + Math.random() * 0.5;
        arr.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          alpha: 1, decay: 0.032 + Math.random() * 0.015, color: '#FFFFFF',
          size: 2, gravity: 0.02, drag: 0.95, trailLen: 0, trail: [],
        });
      }
      return arr;
    };

    const pushBgFirework = (sx, sy, tx, ty, duration, kind) => {
      stateRef.current.bgFireworks.push({
        startX: sx, startY: sy, targetX: tx, targetY: ty,
        riseElapsed: 0, riseDuration: duration,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        kind, exploded: false, explodedAt: 0, particles: [], trail: [],
        innerBurstAt: 0, innerDone: false,
        innerColor: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      });
    };

    const triggerFlyIn = (el, landingX, landingY) => {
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
        el.style.transition = 'transform 2s cubic-bezier(0.22, 1, 0.36, 1), opacity 1.2s ease-out';
        el.style.transform = 'translate3d(0, 0, 0) scale(1)';
        el.style.opacity = '1';
      });
      setTimeout(() => { el.style.willChange = 'auto'; el.style.zIndex = ''; }, 2100);
    };

    const spawnTextBase = (text, isCountdown) => {
      const centerX = isCountdown ? width * 0.5 : width * (0.3 + Math.random() * 0.4);
      const centerY = isCountdown ? height * 0.36 : height * (0.18 + Math.random() * 0.14);
      const points = getTextPoints(text, width, height, centerX, centerY, isCountdown);
      if (points.length === 0) return;

      if (isCountdown) {
        [[-width * 0.24, height * 0.04], [width * 0.24, height * 0.04]].forEach(([ox, oy]) => {
          const sx = Math.max(20, Math.min(width - 20, centerX + ox));
          pushBgFirework(sx, height + 10, sx + (Math.random() - 0.5) * 80, Math.max(70, centerY + oy),
            0.55 + Math.random() * 0.15, Math.random() < 0.5 ? 'peony' : 'chrysanthemum');
        });
      } else {
        [[-width * 0.26, -height * 0.02], [width * 0.26, -height * 0.02], [0, -height * 0.12]].forEach(([ox, oy]) => {
          const sx = Math.max(20, Math.min(width - 20, centerX + ox));
          pushBgFirework(sx, height + 10, sx + (Math.random() - 0.5) * 80, Math.max(70, centerY + oy),
            0.85 + Math.random() * 0.2, 'peony');
        });
      }

      const particles = points.map(pt => {
        const sx = pt.x + (Math.random() - 0.5) * (isCountdown ? 40 : 60);
        const sy = height + 20 + Math.random() * 60;
        return {
          sx, sy,
          cx: sx + (pt.x - sx) * (isCountdown ? 0.5 : 0.55) + (Math.random() - 0.5) * (isCountdown ? 40 : 90),
          cy: height * (isCountdown ? 0.52 : 0.42) + (Math.random() - 0.5) * 60,
          tx: pt.x, ty: pt.y, elapsed: 0,
          duration: isCountdown ? 0.38 + Math.random() * 0.16 : 1.3 + Math.random() * 0.35,
          delay: Math.random() * (isCountdown ? 0.06 : 0.35),
          color: isCountdown
            ? (Math.random() < 0.65 ? '#FFFFFF' : '#FFD700')
            : (Math.random() < 0.55 ? '#FFE8A3' : PALETTE[Math.floor(Math.random() * PALETTE.length)]),
          size: isCountdown ? 1.9 + Math.random() * 0.9 : 1.5 + Math.random() * 0.9,
          trail: [], trailLen: isCountdown ? 4 : 5 + Math.floor(Math.random() * 4),
        };
      });

      const sparks = [];
      if (!isCountdown) {
        for (let i = 0; i < 140; i++) {
          const p = points[Math.floor(Math.random() * points.length)];
          sparks.push({
            baseX: p.x, baseY: p.y,
            phase: Math.random() * Math.PI * 2,
            color: Math.random() < 0.55 ? '#FFE8A3' : PALETTE[Math.floor(Math.random() * PALETTE.length)],
            size: 1.1 + Math.random() * 1.1,
            speed: 0.45 + Math.random() * 0.35,
          });
        }
      }

      stateRef.current.textFireworks.length = 0;
      stateRef.current.textFireworks.push({
        particles, starDusts: [], fadeParticles: [], sparks,
        fadeInit: false, lastAmbientAt: 0, bornAt: performance.now(),
        text, centerX, centerY, isCountdown,
      });
      stateRef.current.flashes.push({
        x: centerX, y: height * (isCountdown ? 0.45 : 0.55),
        color: '#FFFFFF', bornAt: performance.now(),
        life: isCountdown ? 0.45 : 0.9, size: isCountdown ? 90 : 130,
      });
      stateRef.current.nextBgTime = performance.now() + (isCountdown ? 220 : 800);
      if (isCountdown) {
        stateRef.current.dense = true;
        stateRef.current.bgLimit = Math.max(stateRef.current.bgLimit, 6);
      }
    };

    const spawnBgFirework = () => {
      if (stateRef.current.bgFireworks.length >= stateRef.current.bgLimit) return;
      const kinds = ['peony', 'chrysanthemum', 'willow', 'ring', 'heart'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const startX = width * (0.12 + Math.random() * 0.76);
      pushBgFirework(
        startX, height + 10,
        startX + (Math.random() - 0.5) * 180,
        height * (0.14 + Math.random() * 0.26),
        0.65 + Math.random() * 0.3, kind
      );
    };

    const addRipple = (x, y, color, maxR, life) => {
      stateRef.current.ripples.push({ x, y, color, bornAt: performance.now(), life, maxR });
    };

    const spawnPreviewBursts = (num) => {
      stateRef.current.dense = true;
      stateRef.current.bgLimit = 6;
      for (let k = 0; k < 2; k++) {
        const sx = width * (0.2 + Math.random() * 0.6);
        const tx = sx + (Math.random() - 0.5) * 120;
        const ty = height * (0.14 + Math.random() * 0.22);
        pushBgFirework(
          sx, height + 10, tx, ty,
          0.55 + Math.random() * 0.15,
          k === 0 ? 'peony' : (Math.random() < 0.5 ? 'chrysanthemum' : 'heart')
        );
      }
      stateRef.current.nextBgTime = performance.now() + 120;
    };

    const triggerEntry = (cx, cy, force) => {
      if (!force && startedRef.current) return;
      startedRef.current = true;
      stateRef.current.flashes.push({
        x: cx, y: cy, color: '#FFFFFF', bornAt: performance.now(), life: 0.55, size: 90,
      });
      stateRef.current.bursts.push(...createMainBurst(cx, cy));
      if (force) {
        stateRef.current.dense = true;
        stateRef.current.bgLimit = 6;
        for (let k = 0; k < 3; k++) {
          const sx = width * (0.25 + k * 0.25 + (Math.random() - 0.5) * 0.08);
          pushBgFirework(sx, height + 10, sx + (Math.random() - 0.5) * 100,
            height * (0.2 + Math.random() * 0.12), 0.55 + Math.random() * 0.15,
            k === 1 ? 'heart' : (k === 0 ? 'peony' : 'chrysanthemum'));
        }
      }
      const els = Array.from(contentRef.current
