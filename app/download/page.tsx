'use client';
// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const COLORS = ['#FFD700','#FF3B5C','#FF7AB8','#4FD8FF','#B77CFF','#FFF08A','#FF9F43','#5CFFB8'];
const BLESS = ['新年快乐','万事如意','心想事成','大吉大利','阖家幸福'];

function fireParticles(x, y, big = false) {
  const arr = [];
  const n = big ? 48 : 32;
  const main = COLORS[Math.floor(Math.random() * COLORS.length)];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.2;
    const sp = (big ? 4 : 2.8) + Math.random() * 2.2;
    arr.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      alpha: 1,
      decay: 0.008 + Math.random() * 0.006,
      color: Math.random() < 0.4 ? COLORS[Math.floor(Math.random() * COLORS.length)] : main,
      size: 2.5 + Math.random() * 2,
      gravity: 0.04,
      drag: 0.985,
      trail: [],
      trailLen: 4,
    });
  }
  return arr;
}

export default function DownloadPage() {
  const [apps, setApps] = useState([]);
  const [cd, setCd] = useState({ d: 0, h: 0, m: 0, s: 0 });
  const [previewNum, setPreviewNum] = useState(null);
  const [egg, setEgg] = useState(false);
  const [isJan1, setIsJan1] = useState(false);

  const canvasRef = useRef(null);
  const previewing = useRef(false);
  const eggRef = useRef(false);
  const timers = useRef([]);
  const engine = useRef({
    bursts: [],
    texts: [],
    previewMode: false,
    eggMode: false,
    spawnCount: null,
    spawnText: null,
  });

  const now0 = new Date();
  const newYearNum = (now0.getMonth() === 0 && now0.getDate() === 1) ? now0.getFullYear() : now0.getFullYear() + 1;

  useEffect(() => {
    fetch('/api/apps').then(r => r.json()).then(d => { if (Array.isArray(d)) setApps(d); }).catch(() => {});
  }, []);

  useEffect(() => {
    const d = new Date();
    setIsJan1(d.getMonth() === 0 && d.getDate() === 1);
    if (d.getMonth() === 0 && d.getDate() === 1) {
      setEgg(true);
      eggRef.current = true;
      engine.current.eggMode = true;
    }
  }, []);

  useEffect(() => {
    eggRef.current = egg;
    engine.current.eggMode = egg;
  }, [egg]);

  useEffect(() => () => {
    timers.current.forEach(t => { clearTimeout(t); clearInterval(t); });
  }, []);

  useEffect(() => {
    const target = new Date(new Date().getFullYear() + 1, 0, 1, 0, 0, 0);
    let lastFired = -1;
    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (diff <= 0) { setCd({ d: 0, h: 0, m: 0, s: 0 }); return; }
      const s = Math.floor(diff / 1000);
      setCd({ d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 });
      if (diff <= 10000 && diff > 0 && !previewing.current) {
        const sec = Math.ceil(diff / 1000);
        if (sec !== lastFired) { lastFired = sec; engine.current.spawnCount?.(sec); }
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, []);

  const startPreview = () => {
    if (previewing.current) return;
    previewing.current = true;
    engine.current.previewMode = true;
    setEgg(false);
    engine.current.eggMode = false;
    setPreviewNum(10);

    let n = 10;
    const fire = () => {
      setPreviewNum(n);
      engine.current.spawnCount?.(n);
      n--;
      if (n < 1) {
        clearInterval(id);
        setPreviewNum(null);
        previewing.current = false;
        engine.current.previewMode = false;
        setEgg(true);
        eggRef.current = true;
        engine.current.eggMode = true;
        const t = setTimeout(() => engine.current.spawnText?.('新年快乐'), 400);
        timers.current.push(t);
      }
    };
    fire();
    const id = setInterval(fire, 1000);
    timers.current.push(id);
  };

  useEffect(() => {
    if (!egg) return;
    let c = false;
    let timer = 0;
    const tick = () => {
      if (c) return;
      if (!document.hidden && !previewing.current && engine.current.texts.length === 0) {
        engine.current.spawnText?.(BLESS[Math.floor(Math.random() * BLESS.length)]);
      }
      timer = setTimeout(tick, 2800);
    };
    timer = setTimeout(tick, 1200);
    return () => { c = true; clearTimeout(timer); };
  }, [egg]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = window.innerWidth;
    let H = window.innerHeight;

    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let lastBgAt = 0;

    const spawnCount = (num) => {
      engine.current.texts = [];
      engine.current.bursts.push(...fireParticles(W * 0.25, H * 0.3, true));
      engine.current.bursts.push(...fireParticles(W * 0.75, H * 0.3, true));
      engine.current.texts.push({
        text: String(num), cx: W * 0.5, cy: H * 0.35,
        bornAt: performance.now(), isCount: true,
      });
    };

    const spawnText = (text) => {
      engine.current.texts = [{
        text, cx: W * (0.35 + Math.random() * 0.3), cy: H * (0.2 + Math.random() * 0.1),
        bornAt: performance.now(), isCount: false,
      }];
      engine.current.bursts.push(...fireParticles(W * 0.2, H * 0.25, false));
      engine.current.bursts.push(...fireParticles(W * 0.8, H * 0.25, false));
    };

    engine.current.spawnCount = spawnCount;
    engine.current.spawnText = spawnText;

    const onDown = (e) => engine.current.bursts.push(...fireParticles(e.clientX, e.clientY, true));
    window.addEventListener('pointerdown', onDown);

    let raf = 0, stopped = false, last = performance.now();

    const loop = (now) => {
      if (stopped) return;
      if (document.hidden) { last = now; raf = requestAnimationFrame(loop); return; }
      last = now;

      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      const fast = engine.current.previewMode || engine.current.eggMode;
      const interval = fast ? 260 : 750;
      if (now - lastBgAt > interval) {
        lastBgAt = now;
        const x = W * (0.15 + Math.random() * 0.7);
        const y = H * (0.15 + Math.random() * 0.3);
        engine.current.bursts.push(...fireParticles(x, y, false));
      }

      for (let i = engine.current.bursts.length - 1; i >= 0; i--) {
        const p = engine.current.bursts[i];
        p.vy += p.gravity; p.vx *= p.drag; p.vy *= p.drag;
        p.x += p.vx; p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0) { engine.current.bursts.splice(i, 1); continue; }

        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > p.trailLen) p.trail.shift();

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.trail.length > 1) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.5;
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let j = 1; j < p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = engine.current.texts.length - 1; i >= 0; i--) {
        const tf = engine.current.texts[i];
        const age = (now - tf.bornAt) / 1000;
        const maxAge = tf.isCount ? 1 : 6;
        if (age > maxAge) { engine.current.texts.splice(i, 1); continue; }
        const fade = age > maxAge - 0.5 ? Math.max(0, (maxAge - age) / 0.5) : Math.min(1, age / 0.3);
        const fs = tf.isCount ? Math.min(W * 0.35, 280) : Math.min(W * 0.7 / Math.max(1, tf.text.length), 100);
        ctx.globalAlpha = fade * (tf.isCount ? 0.95 : 0.7);
        ctx.font = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = tf.isCount ? '#FF8A00' : '#FFB700';
        ctx.shadowBlur = fs * 0.5;
        ctx.fillStyle = tf.isCount ? '#FFD700' : '#FFE8A3';
        ctx.fillText(tf.text, tf.cx, tf.cy);
        ctx.shadowBlur = 0;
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
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <>
      <style>{`
        .ny-root{position:relative;min-height:100vh;overflow-x:hidden;background:radial-gradient(circle at 20% 10%,rgba(55,95,220,.38),transparent 45%),radial-gradient(circle at 80% 20%,rgba(170,80,255,.32),transparent 45%),linear-gradient(180deg,#050716 0%,#0a1030 45%,#150b2e 100%);color:#fff;touch-action:manipulation}
        .ny-canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
        .ny-content{position:relative;z-index:5;max-width:960px;margin:0 auto;padding:30px 20px 120px}
        .ny-title{font-size:clamp(2rem,6vw,3.8rem);line-height:1.15;margin:16px 0;background:linear-gradient(100deg,#FFE8A3,#FFB7C5,#7CC4FF,#FFD700);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyTitle 6s linear infinite}
        @keyframes nyTitle{0%{background-position:0% 50%}100%{background-position:300% 50%}}
        .ny-card{padding:24px;border-radius:20px;background:rgba(255,255,255,.06);border:1px solid rgba(255,225,150,.3);backdrop-filter:blur(16px)}
        .ny-btn{display:inline-block;padding:12px 28px;border-radius:999px;background:linear-gradient(120deg,#FFD86B,#FF8A8A,#FFB7C5);color:#241634;font-weight:800;text-decoration:none}
        .ny-fixed-btn{position:fixed;right:16px;bottom:16px;z-index:1000;padding:10px 18px;border-radius:999px;background:rgba(20,14,45,.8);border:1px solid rgba(255,220,140,.5);color:#FFE8A3;font-size:.9rem;cursor:pointer;backdrop-filter:blur(10px)}
        .ny-fixed-btn:disabled{opacity:.75;cursor:wait}
        @media(max-width:640px){.ny-content{padding:18px 14px 110px}.ny-card{padding:18px}}
      `}</style>

      <div className="ny-root">
        <canvas ref={canvasRef} className="ny-canvas" aria-hidden="true" />
        <div className="ny-content">
          <div style={{ textAlign: 'center', paddingTop: 20 }}>
            <div style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, background: 'rgba(255,255,255,.08)', color: '#FFE8A3' }}>
              {isJan1 ? `🎊 ${newYearNum} 元旦快乐` : `🎆 距离 ${newYearNum} 元旦`}
            </div>
            <h1 className="ny-title">{egg ? '🎊 新年快乐' : '软件下载 · 跨年夜'}</h1>
            <p style={{ opacity: .8 }}>
              {egg ? '彩蛋已开启，祝福烟花常驻' : '最后 10 秒一起倒数，零点烟花齐射'}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, maxWidth: 520, margin: '24px auto' }}>
            {([['天', cd.d], ['时', cd.h], ['分', cd.m], ['秒', cd.s]]).map(([label, val]) => (
              <div key={label} className="ny-card" style={{ textAlign: 'center' }}>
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
