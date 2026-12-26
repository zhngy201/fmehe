'use client';
// @ts-nocheck
import { useEffect, useRef, useState } from 'react';

const PALETTE = ['#FFD700','#FF3B5C','#FF7AB8','#4FD8FF','#B77CFF','#FFF08A','#FF9F43','#5CFFB8'];
const BLESS = ['新年快乐','万事如意','心想事成','大吉大利','阖家幸福'];

function samplePoints(text, w, h, cx, cy, big) {
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const c = off.getContext('2d');
  if (!c) return [];
  const size = big ? Math.min(w * 0.4, 360) : Math.min(w * 0.68 / text.length, 120);
  c.font = `900 ${size}px "Microsoft YaHei","PingFang SC",sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
  c.fillText(text, cx, cy);
  const data = c.getImageData(0, 0, w, h).data;
  const step = big ? 4 : 3;
  const pts = [];
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step)
      if (data[(y * w + x) * 4 + 3] > 90) pts.push({ x, y });
  const max = big ? 260 : 520;
  if (pts.length > max) {
    const out = []; const r = pts.length / max;
    for (let i = 0; i < max; i++) out.push(pts[Math.floor(i * r)]);
    return out;
  }
  return pts;
}

export default function DownloadPage() {
  const [apps, setApps] = useState([]);
  const [cd, setCd] = useState({ d: 0, h: 0, m: 0, s: 0 });
  const [previewNum, setPreviewNum] = useState(null);
  const [egg, setEgg] = useState(false);
  const [banner, setBanner] = useState('');
  const canvasRef = useRef(null);
  const previewRef = useRef(false);
  const triggeredRef = useRef(false);
  const eggRef = useRef(false);
  const lastSecFired = useRef(-1);

  const engine = useRef({
    bursts: [], texts: [], bg: [], confetti: [],
    nextBg: 0, egg: false, started: false,
    spawnText: null, spawnCount: null, activateEgg: null,
  });

  useEffect(() => { eggRef.current = egg; engine.current.egg = egg; }, [egg]);

  useEffect(() => {
    fetch('/api/apps').then(r => r.json()).then(d => { if (Array.isArray(d)) setApps(d); }).catch(() => {});
  }, []);

  useEffect(() => {
    const target = new Date(new Date().getFullYear() + 1, 0, 1, 0, 0, 0);
    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (diff <= 0) {
        setCd({ d: 0, h: 0, m: 0, s: 0 });
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          engine.current.activateEgg?.();
        }
        return;
      }
      const s = Math.floor(diff / 1000);
      setCd({ d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 });
      if (diff <= 10000 && diff > 0) {
        const sec = Math.ceil(diff / 1000);
        if (sec !== lastSecFired.current) {
          lastSecFired.current = sec;
          engine.current.spawnCount?.(String(sec));
        }
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!egg) return;
    const fire = () => {
      if (engine.current.texts.length === 0) {
        engine.current.spawnText?.(BLESS[Math.floor(Math.random() * BLESS.length)]);
      }
    };
    const first = setTimeout(fire, 1500);
    const id = setInterval(fire, 9000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [egg]);

  const startPreview = () => {
    if (previewRef.current) return;
    previewRef.current = true;
    let n = 10;
    setPreviewNum(n);
    engine.current.spawnCount?.(String(n));
    const id = setInterval(() => {
      n--;
      if (n >= 1) {
        setPreviewNum(n);
        engine.current.spawnCount?.(String(n));
      } else {
        clearInterval(id);
        setPreviewNum(null);
        previewRef.current = false;
        engine.current.activateEgg?.();
      }
    }, 1000);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const ease = t => 1 - Math.pow(1 - t, 3);

    const mkBurst = (x, y, color, count = 24, speed = 3) => {
      const arr = [];
      for (let i = 0; i < count; i++) {
        const a = Math.PI * 2 * i / count + Math.random() * 0.2;
        const sp = speed * (0.7 + Math.random() * 0.8);
        arr.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          alpha: 1, decay: 0.012 + Math.random() * 0.01,
          color: Math.random() < 0.4 ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : color,
          size: 1.5 + Math.random() * 1.5, gravity: 0.03, drag: 0.99,
          trail: [], trailLen: 3,
        });
      }
      return arr;
    };

    const mkBg = (x, y, kind) => {
      const main = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const arr = [];
      if (kind === 'heart') {
        for (let i = 0; i < 26; i++) {
          const t = Math.PI * 2 * i / 26;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const sc = 0.22 + Math.random() * 0.04;
          arr.push({ x, y, vx: hx * sc, vy: hy * sc, alpha: 1, decay: 0.01 + Math.random() * 0.005, color: Math.random() < 0.7 ? '#FF3B5C' : '#FF7AB8', size: 1.6 + Math.random(), gravity: 0.02, drag: 0.988, trail: [], trailLen: 3 });
        }
      } else if (kind === 'willow') {
        for (let i = 0; i < 20; i++) {
          const a = Math.PI * 2 * i / 20 + Math.random() * 0.2;
          const sp = 2 + Math.random() * 1.5;
          arr.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.4, alpha: 1, decay: 0.007 + Math.random() * 0.005, color: '#FFD700', size: 1.4 + Math.random(), gravity: 0.06, drag: 0.993, trail: [], trailLen: 5 });
        }
      } else {
        for (let i = 0; i < 24; i++) {
          const a = Math.PI * 2 * i / 24 + Math.random() * 0.15;
          const sp = 2.5 + Math.random() * 2;
          arr.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, alpha: 1, decay: 0.01 + Math.random() * 0.006, color: Math.random() < 0.6 ? main : '#fff', size: 1.5 + Math.random(), gravity: 0.03, drag: 0.987, trail: [], trailLen: 3 });
        }
      }
      return arr;
    };

    const spawnTextBase = (text, isCount) => {
      const cx = isCount ? W * 0.5 : W * (0.3 + Math.random() * 0.4);
      const cy = isCount ? H * 0.36 : H * (0.18 + Math.random() * 0.14);
      const pts = samplePoints(text, W, H, cx, cy, isCount);
      if (!pts.length) return;
      const particles = pts.map(p => {
        const sx = p.x + (Math.random() - 0.5) * 60;
        const sy = H + 20 + Math.random() * 50;
        return {
          sx, sy,
          cx: sx + (p.x - sx) * (isCount ? 0.5 : 0.55) + (Math.random() - 0.5) * 60,
          cy: H * (isCount ? 0.5 : 0.42) + (Math.random() - 0.5) * 50,
          tx: p.x, ty: p.y,
          t: 0,
          dur: isCount ? 0.25 + Math.random() * 0.1 : 1.2 + Math.random() * 0.4,
          delay: Math.random() * (isCount ? 0.03 : 0.3),
          color: isCount ? (Math.random() < 0.7 ? '#fff' : '#FFD700') : (Math.random() < 0.6 ? '#FFE8A3' : PALETTE[Math.floor(Math.random() * PALETTE.length)]),
          size: isCount ? 1.8 + Math.random() : 1.4 + Math.random(),
          trail: [], trailLen: isCount ? 3 : 5,
        };
      });
      engine.current.texts.length = 0;
      engine.current.texts.push({ particles, isCount, bornAt: performance.now(), text, cx, cy });
      if (!isCount) {
        engine.current.bursts.push(...mkBurst(cx, H * 0.5, '#FFD700', 16, 2.5));
      }
    };

    engine.current.spawnText = t => spawnTextBase(t, false);
    engine.current.spawnCount = n => spawnTextBase(n, true);

    engine.current.activateEgg = () => {
      setEgg(true);
      setBanner('🎊 新年快乐！');
      setTimeout(() => setBanner(''), 8000);
      engine.current.egg = true;
      for (let i = 0; i < 6; i++) {
        const x = W * (0.15 + Math.random() * 0.7);
        const y = H * (0.15 + Math.random() * 0.25);
        const kinds = ['peony', 'chrysanthemum', 'willow', 'ring', 'heart'];
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        engine.current.bg.push({ x, y, kind, particles: mkBg(x, y, kind), at: performance.now() });
      }
      for (let i = 0; i < 120; i++) {
        engine.current.confetti.push({
          x: Math.random() * W, y: -20 - Math.random() * H * 0.3,
          vx: (Math.random() - 0.5) * 40, vy: 50 + Math.random() * 100,
          size: 2 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          life: 5 + Math.random() * 4, bornAt: performance.now(),
        });
      }
      setTimeout(() => {
        engine.current.spawnText?.(BLESS[Math.floor(Math.random() * BLESS.length)]);
      }, 700);
    };

    const onDown = e => {
      if (engine.current.started) return;
      engine.current.started = true;
      engine.current.bursts.push(...mkBurst(e.clientX, e.clientY, '#FFD700', 30, 3.5));
      engine.current.nextBg = performance.now() + 300;
    };
    window.addEventListener('pointerdown', onDown);

    let raf = 0;
    let last = performance.now();
    let stopped = false;

    const loop = now => {
      if (stopped) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      if (now >= engine.current.nextBg) {
        const eggOn = eggRef.current || engine.current.egg;
        if (engine.current.bg.length < (eggOn ? 7 : 3)) {
          const x = W * (0.1 + Math.random() * 0.8);
          const y = H * (0.12 + Math.random() * 0.3);
          const kinds = ['peony', 'chrysanthemum', 'willow', 'ring', 'heart'];
          const kind = kinds[Math.floor(Math.random() * kinds.length)];
          engine.current.bg.push({ x, y, kind, particles: mkBg(x, y, kind), at: now });
        }
        engine.current.nextBg = now + (eggOn ? 450 : 1100) + Math.random() * 400;
      }

      for (let i = engine.current.bg.length - 1; i >= 0; i--) {
        const fw = engine.current.bg[i];
        if (now - fw.at > 1800) { engine.current.bg.splice(i, 1); continue; }
        for (const p of fw.particles) {
          if (p.alpha <= 0) continue;
          p.vy += p.gravity; p.vx *= p.drag; p.vy *= p.drag;
          p.x += p.vx; p.y += p.vy; p.alpha -= p.decay;
          if (p.alpha <= 0) continue;
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > p.trailLen) p.trail.shift();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          if (p.trail.length > 1) {
            ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.7;
            ctx.beginPath(); ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (let j = 1; j < p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
            ctx.stroke();
          }
          ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
        }
      }

      for (let i = engine.current.bursts.length - 1; i >= 0; i--) {
        const p = engine.current.bursts[i];
        p.vy += p.gravity; p.vx *= p.drag; p.vy *= p.drag;
        p.x += p.vx; p.y += p.vy; p.alpha -= p.decay;
        if (p.alpha <= 0 || p.y > H + 40) { engine.current.bursts.splice(i, 1); continue; }
        if (p.trailLen > 0) {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > p.trailLen) p.trail.shift();
        }
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.trail.length > 1) {
          ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.7;
          ctx.beginPath(); ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let j = 1; j < p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
          ctx.stroke();
        }
        ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      }

      for (let i = engine.current.texts.length - 1; i >= 0; i--) {
        const tf = engine.current.texts[i];
        const age = (now - tf.bornAt) / 1000;
        const maxAge = tf.isCount ? 0.98 : 6.5;
        if (age > maxAge) { engine.current.texts.splice(i, 1); continue; }
        const fade = age > maxAge - 1.5 ? Math.max(0, (maxAge - age) / 1.5) : 1;

        for (const p of tf.particles) {
          if (p.delay > 0) { p.delay -= dt; continue; }
          p.t = Math.min(1, p.t + dt / p.dur);
          const e = ease(p.t);
          const x = (1 - e) * (1 - e) * p.sx + 2 * (1 - e) * e * p.cx + e * e * p.tx;
          const y = (1 - e) * (1 - e) * p.sy + 2 * (1 - e) * e * p.cy + e * e * p.ty;
          p.trail.push({ x, y });
          if (p.trail.length > p.trailLen) p.trail.shift();
          ctx.globalAlpha = fade * (1 - p.t * 0.7);
          ctx.strokeStyle = p.color; ctx.fillStyle = p.color;
          ctx.lineWidth = p.size * 0.7;
          if (p.trail.length > 1) {
            ctx.beginPath(); ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (let j = 1; j < p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
            ctx.stroke();
          }
          ctx.fillRect(x - p.size, y - p.size, p.size * 2, p.size * 2);
        }

        if (age > (tf.isCount ? 0.28 : 1.5)) {
          const alpha = fade * (tf.isCount ? 0.9 : 0.5);
          ctx.globalAlpha = alpha;
          ctx.font = `900 ${tf.isCount ? Math.min(W * 0.4, 360) : Math.min(W * 0.68 / tf.text.length, 120)}px "Microsoft YaHei","PingFang SC",sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.shadowColor = tf.isCount ? '#FF8A00' : '#FFB700';
          ctx.shadowBlur = tf.isCount ? 40 : 30;
          ctx.fillStyle = tf.isCount ? '#FFD700' : '#FFE8A3';
          ctx.fillText(tf.text, tf.cx, tf.cy);
          ctx.shadowBlur = 0;
        }
      }

      for (let i = engine.current.confetti.length - 1; i >= 0; i--) {
        const cf = engine.current.confetti[i];
        const age = (now - cf.bornAt) / 1000;
        if (age > cf.life) { engine.current.confetti.splice(i, 1); continue; }
        cf.vy += 20 * dt; cf.x += cf.vx * dt; cf.y += cf.vy * dt; cf.rot += cf.vr * dt;
        ctx.globalAlpha = age > cf.life - 1 ? Math.max(0, (cf.life - age) / 1) : 1;
        ctx.save(); ctx.translate(cf.x, cf.y); ctx.rotate(cf.rot);
        ctx.fillStyle = cf.color; ctx.fillRect(-cf.size / 2, -cf.size, cf.size, cf.size * 2);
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
  return (
    <>
      <style>{`
        .ny-root{position:relative;min-height:100vh;background:radial-gradient(circle at 20% 10%,rgba(55,95,220,.38),transparent 45%),radial-gradient(circle at 80% 20%,rgba(170,80,255,.32),transparent 45%),linear-gradient(180deg,#050716,#0a1030 45%,#150b2e);color:#fff;overflow-x:hidden}
        .ny-canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
        .ny-stars{position:fixed;inset:0;z-index:0;pointer-events:none;background-image:radial-gradient(1.5px 1.5px at 12% 18%,rgba(255,255,255,.85) 50%,transparent 51%),radial-gradient(1.2px 1.2px at 28% 42%,rgba(255,240,200,.75) 50%,transparent 51%),radial-gradient(1.6px 1.6px at 46% 14%,rgba(190,220,255,.8) 50%,transparent 51%),radial-gradient(1.2px 1.2px at 64% 32%,rgba(255,255,255,.7) 50%,transparent 51%),radial-gradient(1.4px 1.4px at 78% 20%,rgba(255,215,150,.75) 50%,transparent 51%);opacity:.8}
        .ny-content{position:relative;z-index:2;max-width:960px;margin:0 auto;padding:30px 20px 120px}
        .ny-title{font-size:clamp(2rem,6vw,3.8rem);line-height:1.15;margin:16px 0;background:linear-gradient(100deg,#FFE8A3,#FFB7C5,#7CC4FF,#FFD700);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyTitle 6s linear infinite}
        @keyframes nyTitle{0%{background-position:0% 50%}100%{background-position:300% 50%}}
        .ny-card{padding:28px;border-radius:24px;background:rgba(255,255,255,.06);border:1px solid rgba(255,225,150,.3);backdrop-filter:blur(16px)}
        .ny-btn{display:inline-block;padding:12px 28px;border-radius:999px;background:linear-gradient(120deg,#FFD86B,#FF8A8A,#FFB7C5);color:#241634;font-weight:800;text-decoration:none}
        .ny-fixed-btn{position:fixed;right:16px;bottom:16px;z-index:1000;padding:10px 18px;border-radius:999px;background:rgba(20,14,45,.8);border:1px solid rgba(255,220,140,.5);color:#FFE8A3;font-size:.9rem;cursor:pointer;backdrop-filter:blur(10px)}
        .ny-banner{position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:1001;padding:10px 20px;border-radius:999px;background:rgba(20,14,45,.9);border:1px solid rgba(255,220,140,.6);color:#FFE8A3;font-weight:700}
      `}</style>
      <div className="ny-root">
        <div className="ny-stars" />
        <canvas ref={canvasRef} className="ny-canvas" />
        {banner && <div className="ny-banner">{banner}</div>}
        <div className="ny-content">
          <div style={{ textAlign: 'center', paddingTop: 20 }}>
            <div style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, background: 'rgba(255,255,255,.08)', color: '#FFE8A3' }}>🎆 跨年夜 v4</div>
            <h1 className="ny-title">{egg ? '🎊 新年快乐' : '软件下载 · 跨年夜'}</h1>
            <p style={{ opacity: .8 }}>{egg ? '彩蛋已开启，祝福烟花常驻' : '最后 10 秒一起倒数'}</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, maxWidth: 520, margin: '24px auto' }}>
            {[['天', cd.d], ['时', cd.h], ['分', cd.m], ['秒', cd.s]].map(([l, v]) => (
              <div key={l} className="ny-card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 28, fontWeight: 800, color: '#FFE8A3' }}>{String(v).padStart(2, '0')}</div>
                <div style={{ fontSize: 12, opacity: .6 }}>{l}</div>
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
        <button className="ny-fixed-btn" onClick={startPreview}>
          {previewNum !== null ? `⏳ 倒计时 ${previewNum}...` : '🎊 预览 10 秒跨年'}
        </button>
      </div>
    </>
  );
}
