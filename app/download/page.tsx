'use client';
// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const PALETTE = ['#FFD700','#FF3B5C','#FF7AB8','#4FD8FF','#B77CFF','#FFF08A','#FF9F43','#5CFFB8'];
const BLESS = ['新年快乐','万事如意','心想事成','大吉大利','阖家幸福'];
const pointCache = new Map();
const easeOut = t => 1 - Math.pow(1 - t, 3);

function samplePoints(text, w, h, cx, cy, big) {
  const key = text + '|' + w + '|' + h + '|' + Math.round(cx) + '|' + Math.round(cy) + (big ? 'c' : 'b');
  const hit = pointCache.get(key);
  if (hit) return hit;
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const c = off.getContext('2d');
  if (!c) return [];
  const fs = big ? Math.min(w * 0.38, 320) : Math.min(w * 0.72 / Math.max(1, text.length), 110);
  c.font = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillText(text, cx, cy);
  const data = c.getImageData(0, 0, w, h).data;
  const step = big ? 5 : 4;
  const pts = [];
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step)
      if (data[(y * w + x) * 4 + 3] > 100) pts.push({ x, y });
  const max = big ? 200 : 400;
  let out = pts;
  if (pts.length > max) {
    out = [];
    const r = pts.length / max;
    for (let i = 0; i < max; i++) out.push(pts[Math.floor(i * r)]);
  }
  pointCache.set(key, out);
  return out;
}

function makeBurst(x, y, kind) {
  const arr = [];
  const main = PALETTE[Math.floor(Math.random() * PALETTE.length)];
  const sec = PALETTE[Math.floor(Math.random() * PALETTE.length)];
  const add = (a, sp, color, size, decay, trail, gravity, drag) => {
    arr.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, alpha: 1, decay, color, size, gravity, drag, trailLen: trail, trail: [] });
  };
  if (kind === 'heart') {
    for (let i = 0; i < 30; i++) {
      const t = (Math.PI * 2 * i) / 30;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      arr.push({
        x, y, vx: hx * 0.25, vy: hy * 0.25,
        alpha: 1, decay: 0.011 + Math.random() * 0.005,
        color: Math.random() < 0.72 ? '#FF3B5C' : '#FF7AB8',
        size: 1.8 + Math.random() * 0.8,
        gravity: 0.022, drag: 0.986, trailLen: 3, trail: [],
      });
    }
  } else if (kind === 'willow') {
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24 + Math.random() * 0.2;
      add(a, 2.2 + Math.random() * 1.5, Math.random() < 0.85 ? '#FFD700' : '#FFF2A6', 1.7 + Math.random() * 0.9, 0.007 + Math.random() * 0.005, 5, 0.062, 0.992);
    }
  } else if (kind === 'ring') {
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      add(a, 4.2, i % 2 === 0 ? main : sec, 1.9 + Math.random() * 0.6, 0.014 + Math.random() * 0.004, 2, 0.024, 0.988);
    }
  } else if (kind === 'chrys') {
    for (let i = 0; i < 36; i++) {
      const a = (Math.PI * 2 * i) / 36 + Math.random() * 0.12;
      add(a, 2.6 + Math.random() * 2.0, Math.random() < 0.65 ? main : '#fff', 1.8 + Math.random() * 0.8, 0.009 + Math.random() * 0.005, 4, 0.036, 0.986);
    }
  } else {
    for (let i = 0; i < 30; i++) {
      const a = (Math.PI * 2 * i) / 30 + Math.random() * 0.15;
      add(a, 2.6 + Math.random() * 2.0, Math.random() < 0.7 ? main : sec, 1.9 + Math.random() * 0.8, 0.011 + Math.random() * 0.006, 3, 0.03, 0.985);
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.3;
    add(a, 0.8 + Math.random() * 0.5, '#fff', 2, 0.035, 0, 0.02, 0.95);
  }
  return arr;
}

export default function DownloadPage() {
  const [apps, setApps] = useState([]);
  const [cd, setCd] = useState({ d: 0, h: 0, m: 0, s: 0 });
  const [egg, setEgg] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [isNewYearDay, setIsNewYearDay] = useState(false);
  const [banner, setBanner] = useState('');
  const [previewNum, setPreviewNum] = useState(null);

  const canvasRef = useRef(null);
  const previewRunning = useRef(false);
  const timers = useRef([]);
  const bannerTimer = useRef(null);
  const triggered = useRef(false);
  const needEggShow = useRef(false);
  const eggRef = useRef(false);

  const engine = useRef({
    bursts: [], flashes: [], texts: [], ripples: [], confetti: [],
    nextBg: 0,
    spawnCount: null, spawnText: null, startEggShow: null,
  });

  const now0 = new Date();
  const jan1Today = now0.getMonth() === 0 && now0.getDate() === 1;
  const newYearNum = jan1Today ? now0.getFullYear() : now0.getFullYear() + 1;

  useEffect(() => {
    fetch('/api/apps').then(r => r.json()).then(d => { if (Array.isArray(d)) setApps(d); }).catch(() => {});
  }, []);

  useEffect(() => { eggRef.current = egg; }, [egg]);

  useEffect(() => {
    const now = new Date();
    const jan1 = now.getMonth() === 0 && now.getDate() === 1;
    setIsNewYearDay(jan1);
    if (jan1) {
      setCelebrating(true);
      setEgg(true);
      needEggShow.current = true;
    }
  }, []);

  useEffect(() => () => {
    timers.current.forEach(t => { clearTimeout(t); clearInterval(t); });
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
  }, []);

  const enterEgg = (bannerText) => {
    setCelebrating(true);
    setEgg(true);
    setBanner(bannerText || '🎊 新年快乐！');
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(''), 8000);
    engine.current.startEggShow?.();
  };

  // 真实倒计时 + 最后 10 秒数字烟花
  useEffect(() => {
    const getTarget = () => {
      const n = new Date();
      let y = n.getFullYear() + 1;
      if (n.getMonth() === 0 && n.getDate() === 1) y = n.getFullYear() + 1;
      return new Date(y, 0, 1, 0, 0, 0);
    };
    let target = getTarget();
    let lastSec = -1;
    let lastFired = -1;

    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (diff <= 0) {
        if (!triggered.current) {
          triggered.current = true;
          enterEgg(`🎊 ${target.getFullYear()} 新年快乐！`);
        }
        target = getTarget();
        return;
      }
      const s = Math.floor(diff / 1000);
      if (s !== lastSec) {
        lastSec = s;
        setCd({
          d: Math.floor(s / 86400),
          h: Math.floor((s % 86400) / 3600),
          m: Math.floor((s % 3600) / 60),
          s: s % 60,
        });
      }
      if (diff <= 10000 && diff > 0) {
        const sec = Math.ceil(diff / 1000);
        if (sec >= 1 && sec <= 10 && sec !== lastFired) {
          lastFired = sec;
          engine.current.spawnCount?.(sec);
          engine.current.nextBg = Math.min(engine.current.nextBg, performance.now() + 120);
        }
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, []);

  // 彩蛋常驻：空档就随机放祝福文字烟花
  useEffect(() => {
    if (!egg) return;
    let cancelled = false;
    let timer = 0;
    const tick = () => {
      if (cancelled) return;
      if (!document.hidden && !previewRunning.current && engine.current.texts.length === 0) {
        engine.current.spawnText?.(BLESS[Math.floor(Math.random() * BLESS.length)]);
      }
      timer = setTimeout(tick, 2600);
    };
    timer = setTimeout(tick, 1200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [egg]);

  const startPreview = () => {
    if (previewRunning.current) return;
    previewRunning.current = true;
    setEgg(false);
    setCelebrating(false);
    setPreviewNum(10);
    engine.current.spawnCount?.(10);
    engine.current.nextBg = performance.now() + 80;

    let n = 10;
    const id = setInterval(() => {
      n--;
      if (n >= 1) {
        setPreviewNum(n);
        engine.current.spawnCount?.(n);
      } else {
        clearInterval(id);
        setPreviewNum(null);
        previewRunning.current = false;
        enterEgg(`🎊 ${newYearNum} 新年快乐！`);
      }
    }, 1000);
    timers.current.push(id);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = window.innerWidth, H = window.innerHeight;

    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pointCache.clear();
    };
    resize();
    window.addEventListener('resize', resize);

    engine.current.nextBg = performance.now() + 400;

    const addFire = (x, y, kind) => {
      engine.current.bursts.push(...makeBurst(x, y, kind));
      engine.current.flashes.push({ x, y, color: '#fff', bornAt: performance.now(), life: 0.3, size: 60 });
    };

    const spawnTextBase = (text) => {
      const cx = W * (0.3 + Math.random() * 0.4);
      const cy = H * (0.16 + Math.random() * 0.12);
      const pts = samplePoints(text, W, H, cx, cy, false);
      if (!pts.length) return;
      const particles = pts.map(pt => {
        const sx = pt.x + (Math.random() - 0.5) * 80;
        const sy = H + 20 + Math.random() * 50;
        return {
          sx, sy,
          cx: sx + (pt.x - sx) * 0.55 + (Math.random() - 0.5) * 80,
          cy: H * 0.4 + (Math.random() - 0.5) * 50,
          tx: pt.x, ty: pt.y,
          t: 0, delay: Math.random() * 0.25, dur: 1.2 + Math.random() * 0.3,
          color: Math.random() < 0.6 ? '#FFE8A3' : PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 1.4 + Math.random() * 0.9,
          trail: [], trailLen: 5,
        };
      });
      engine.current.texts = [{ particles, bornAt: performance.now(), text, cx, cy, isCount: false }];
      [[-W * 0.24, -H * 0.02], [W * 0.24, -H * 0.02], [0, -H * 0.12]].forEach(([ox, oy]) => {
        addFire(Math.max(30, Math.min(W - 30, cx + ox)), Math.max(70, cy + oy), 'peony');
      });
      engine.current.nextBg = performance.now() + 600;
    };

    const spawnCountBase = (num) => {
      const cx = W * 0.5, cy = H * 0.34;
      const text = String(num);
      const pts = samplePoints(text, W, H, cx, cy, true);
      if (!pts.length) return;
      const particles = pts.map(pt => {
        const sx = pt.x + (Math.random() - 0.5) * 50;
        const sy = H + 20 + Math.random() * 50;
        return {
          sx, sy,
          cx: sx + (pt.x - sx) * 0.5 + (Math.random() - 0.5) * 40,
          cy: H * 0.5 + (Math.random() - 0.5) * 40,
          tx: pt.x, ty: pt.y,
          t: 0, delay: Math.random() * 0.05, dur: 0.32 + Math.random() * 0.12,
          color: Math.random() < 0.65 ? '#FFFFFF' : '#FFD700',
          size: 1.8 + Math.random() * 0.8,
          trail: [], trailLen: 4,
        };
      });
      engine.current.texts = [{ particles, bornAt: performance.now(), text, cx, cy, isCount: true }];
      [[-W * 0.24, H * 0.02], [W * 0.24, H * 0.02]].forEach(([ox, oy]) => {
        addFire(Math.max(30, Math.min(W - 30, cx + ox)), Math.max(70, cy + oy), Math.random() < 0.5 ? 'peony' : 'chrys');
      });
      engine.current.ripples.push({ x: cx, y: cy, color: '#FFE8A3', bornAt: performance.now(), life: 0.7, maxR: 160 });
      engine.current.nextBg = performance.now() + 150;
    };

    const startEggShow = () => {
      const now = performance.now();
      const cx = W / 2, cy = H * 0.34;
      engine.current.ripples.push({ x: cx, y: cy, color: '#FFE8A3', bornAt: now, life: 1.8, maxR: Math.max(W, H) * 0.55 });
      engine.current.flashes.push({ x: cx, y: cy, color: '#FFF7D6', bornAt: now, life: 1.0, size: 260 });

      const shots = [
        [0.2, 'willow', 0], [0.5, 'peony', 60], [0.8, 'willow', 120],
        [0.35, 'chrys', 180], [0.65, 'heart', 260], [0.5, 'ring', 340],
      ];
      shots.forEach(([px, kind, delay]) => {
        const id = setTimeout(() => {
          addFire(W * px, H * (0.18 + Math.random() * 0.16), kind);
        }, delay);
        timers.current.push(id);
      });

      for (let i = 0; i < 120; i++) {
        engine.current.confetti.push({
          x: Math.random() * W, y: -20 - Math.random() * H * 0.3,
          vx: (Math.random() - 0.5) * 30, vy: 50 + Math.random() * 90,
          size: 2 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          life: 5 + Math.random() * 4, bornAt: now,
        });
      }

      const id = setTimeout(() => spawnTextBase('新年快乐'), 700);
      timers.current.push(id);
      engine.current.nextBg = performance.now() + 50;
    };

    engine.current.spawnText = spawnTextBase;
    engine.current.spawnCount = spawnCountBase;
    engine.current.startEggShow = startEggShow;

    if (needEggShow.current) {
      needEggShow.current = false;
      setTimeout(() => startEggShow(), 500);
    }

    const onDown = (e) => {
      if (e.target.closest('button') || e.target.closest('a')) return;
      addFire(e.clientX, e.clientY, 'peony');
    };
    window.addEventListener('pointerdown', onDown);

    let raf = 0, stopped = false, last = performance.now();

    const loop = (now) => {
      if (stopped) return;
      if (document.hidden) { last = now; raf = requestAnimationFrame(loop); return; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      // 自动背景烟花
      if (now >= engine.current.nextBg) {
        const fast = eggRef.current || previewRunning.current;
        const kinds = ['peony', 'chrys', 'willow', 'ring', 'heart'];
        addFire(
          W * (0.15 + Math.random() * 0.7),
          H * (0.14 + Math.random() * 0.28),
          kinds[Math.floor(Math.random() * kinds.length)]
        );
        engine.current.nextBg = now + (fast ? 260 : 850) + Math.random() * (fast ? 180 : 450);
      }

      // flashes
      for (let i = engine.current.flashes.length - 1; i >= 0; i--) {
        const f = engine.current.flashes[i];
        const age = (now - f.bornAt) / 1000;
        if (age > f.life) { engine.current.flashes.splice(i, 1); continue; }
        const p = age / f.life;
        ctx.globalAlpha = (1 - p) * 0.35;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size * (0.3 + p * 1.2), 0, Math.PI * 2);
        ctx.fill();
      }

      // ripples
      for (let i = engine.current.ripples.length - 1; i >= 0; i--) {
        const rp = engine.current.ripples[i];
        const age = (now - rp.bornAt) / 1000;
        if (age > rp.life) { engine.current.ripples.splice(i, 1); continue; }
        const t = age / rp.life;
        ctx.globalAlpha = (1 - t) * 0.6;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 3 * (1 - t) + 0.8;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.maxR * easeOut(t), 0, Math.PI * 2);
        ctx.stroke();
      }

      // bursts
      for (let i = engine.current.bursts.length - 1; i >= 0; i--) {
        const p = engine.current.bursts[i];
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0 || p.y > H + 50) { engine.current.bursts.splice(i, 1); continue; }
        if (p.trailLen > 0) {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > p.trailLen) p.trail.shift();
        }
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.trailLen > 0 && p.trail.length > 1) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.6;
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let j = 1; j < p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
          ctx.stroke();
        }
        ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      }

      // texts
      for (let i = engine.current.texts.length - 1; i >= 0; i--) {
        const tf = engine.current.texts[i];
        const age = (now - tf.bornAt) / 1000;
        const maxAge = tf.isCount ? 1.05 : 6.2;
        if (age > maxAge) { engine.current.texts.splice(i, 1); continue; }
        const fadeOut = age > maxAge - (tf.isCount ? 0.25 : 1.4)
          ? Math.max(0, (maxAge - age) / (tf.isCount ? 0.25 : 1.4)) : 1;

        for (const p of tf.particles) {
          if (p.delay > 0) { p.delay -= dt; continue; }
          if (p.t < 1) p.t = Math.min(1, p.t + dt / p.dur);
          const e = easeOut(p.t);
          const x = (1 - e) * (1 - e) * p.sx + 2 * (1 - e) * e * p.cx + e * e * p.tx;
          const y = (1 - e) * (1 - e) * p.sy + 2 * (1 - e) * e * p.cy + e * e * p.ty;
          if (p.t < 1) {
            p.trail.push({ x, y });
            if (p.trail.length > p.trailLen) p.trail.shift();
          }
          ctx.globalAlpha = (p.t < 1 ? 1 : 0.35) * fadeOut;
          ctx.fillStyle = p.color;
          if (p.trail.length > 1) {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.size * 0.6;
            ctx.beginPath();
            ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (let j = 1; j < p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
            ctx.stroke();
          }
          ctx.fillRect(x - p.size, y - p.size, p.size * 2, p.size * 2);
        }

        const showFrom = tf.isCount ? 0.18 : 0.7;
        if (age > showFrom) {
          const fs = tf.isCount ? Math.min(W * 0.38, 320) : Math.min(W * 0.72 / Math.max(1, tf.text.length), 110);
          const fadeIn = Math.min(1, (age - showFrom) / 0.35);
          ctx.globalAlpha = Math.min(fadeIn, fadeOut) * (tf.isCount ? 0.95 : 0.62);
          ctx.font = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = tf.isCount ? '#FF8A00' : '#FFB700';
          ctx.shadowBlur = fs * 0.5;
          ctx.fillStyle = tf.isCount ? '#FFD700' : '#FFE8A3';
          ctx.fillText(tf.text, tf.cx, tf.cy);
          ctx.shadowBlur = 0;
        }
      }

      // confetti
      for (let i = engine.current.confetti.length - 1; i >= 0; i--) {
        const cf = engine.current.confetti[i];
        const age = (now - cf.bornAt) / 1000;
        if (age > cf.life) { engine.current.confetti.splice(i, 1); continue; }
        cf.vy += 20 * dt;
        cf.x += cf.vx * dt;
        cf.y += cf.vy * dt;
        cf.rot += cf.vr * dt;
        ctx.globalAlpha = age > cf.life - 1.2 ? Math.max(0, (cf.life - age) / 1.2) : 1;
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
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  const latest = apps[0];
  const pad = n => String(n).padStart(2, '0');

  return (
    <>
      <style>{`
        .ny-root{position:relative;min-height:100vh;overflow-x:hidden;background:radial-gradient(circle at 20% 10%,rgba(55,95,220,.38),transparent 45%),radial-gradient(circle at 80% 20%,rgba(170,80,255,.32),transparent 45%),linear-gradient(180deg,#050716 0%,#0a1030 45%,#150b2e 100%);color:#fff;touch-action:manipulation}
        .ny-canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
        .ny-stars{position:fixed;inset:0;z-index:1;pointer-events:none;background-image:radial-gradient(1.5px 1.5px at 12% 18%,rgba(255,255,255,.85) 50%,transparent 51%),radial-gradient(1.2px 1.2px at 28% 42%,rgba(255,240,200,.75) 50%,transparent 51%),radial-gradient(1.6px 1.6px at 46% 14%,rgba(190,220,255,.8) 50%,transparent 51%),radial-gradient(1.2px 1.2px at 64% 32%,rgba(255,255,255,.7) 50%,transparent 51%),radial-gradient(1.4px 1.4px at 78% 20%,rgba(255,215,150,.75) 50%,transparent 51%);opacity:.8}
        .ny-content{position:relative;z-index:5;max-width:960px;margin:0 auto;padding:30px 20px 120px}
        .ny-title{font-size:clamp(2rem,6vw,3.8rem);line-height:1.15;margin:16px 0;background:linear-gradient(100deg,#FFE8A3,#FFB7C5,#7CC4FF,#FFD700);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyTitle 6s linear infinite}
        @keyframes nyTitle{0%{background-position:0% 50%}100%{background-position:300% 50%}}
        .ny-card{padding:28px;border-radius:24px;background:rgba(255,255,255,.06);border:1px solid rgba(255,225,150,.3);backdrop-filter:blur(16px)}
        .ny-btn{display:inline-block;padding:12px 28px;border-radius:999px;background:linear-gradient(120deg,#FFD86B,#FF8A8A,#FFB7C5);color:#241634;font-weight:800;text-decoration:none}
        .ny-fixed-btn{position:fixed;right:16px;bottom:16px;z-index:1000;padding:10px 18px;border-radius:999px;background:rgba(20,14,45,.8);border:1px solid rgba(255,220,140,.5);color:#FFE8A3;font-size:.9rem;cursor:pointer;backdrop-filter:blur(10px)}
        .ny-fixed-btn:disabled{opacity:.75;cursor:wait}
        .ny-banner{position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:1001;padding:10px 20px;border-radius:999px;background:rgba(20,14,45,.9);border:1px solid rgba(255,220,140,.6);color:#FFE8A3;font-weight:700}
        @media(max-width:640px){.ny-content{padding:18px 14px 110px}.ny-card{padding:20px}}
      `}</style>

      <div className="ny-root">
        <div className="ny-stars" />
        <canvas ref={canvasRef} className="ny-canvas" aria-hidden="true" />
        {banner && <div className="ny-banner">{banner}</div>}

        <div className="ny-content">
          <div style={{ textAlign: 'center', paddingTop: 20 }}>
            <div style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, background: 'rgba(255,255,255,.08)', color: '#FFE8A3' }}>
              {isNewYearDay ? `🎊 ${newYearNum} 元旦快乐` : `🎆 距离 ${newYearNum} 元旦`}
            </div>
            <h1 className="ny-title">{egg ? '🎊 新年快乐' : '软件下载 · 跨年夜'}</h1>
            <p style={{ opacity: .8 }}>
              {egg ? '彩蛋已开启，祝福烟花常驻' : '最后 10 秒一起倒数，零点钟声烟花齐射'}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, maxWidth: 520, margin: '24px auto' }}>
            {([['天', cd.d], ['时', cd.h], ['分', cd.m], ['秒', cd.s]]).map(([label, val]) => (
              <div key={label} className="ny-card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 28, fontWeight: 800, color: '#FFE8A3', fontVariantNumeric: 'tabular-nums' }}>{pad(val)}</div>
                <div style={{ fontSize: 12, opacity: .6 }}>{label}</div>
              </div>
            ))}
          </div>

          <div className="ny-card" style={{ textAlign: 'center' }}>
            {latest ? (
              <>
                <h2 style={{ margin: 0 }}>📱 {latest.name}</h2>
                <p style={{ opacity: .8 }}>{latest.description || 'Glass Hub 客户端'}</p>
                <a href={latest.download_url} className="ny-btn">⬇️ 立即下载</a>
              </>
            ) : (
              <>
                <h2 style={{ margin: 0 }}>📱 客户端即将发布</h2>
                <p style={{ opacity: .8 }}>后台发布版本后显示下载按钮</p>
              </>
            )}
          </div>
        </div>

        <button className="ny-fixed-btn" onClick={startPreview} disabled={previewNum !== null}>
          {previewNum !== null ? `⏳ 倒计时 ${previewNum}...` : '🎊 预览 10 秒跨年 + 彩蛋'}
        </button>
      </div>
    </>
  );
}
