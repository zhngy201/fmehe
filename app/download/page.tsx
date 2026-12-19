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

export default function DownloadPage() {
  const [apps, setApps] = useState<AppItem[]>([]);
  const [clicked, setClicked] = useState(false);
  const [entered, setEntered] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [countdown, setCountdown] = useState({
    days: 0, hours: 0, minutes: 0, seconds: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/apps')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setApps(d); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const target = new Date(new Date().getFullYear() + 1, 0, 1, 0, 0, 0);
    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (diff <= 0) {
        setCelebrating(true);
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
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

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0, height = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    type Particle = {
      sx: number; sy: number;
      cx: number; cy: number;
      tx: number; ty: number;
      duration: number;
      delay: number;
      color: string;
      size: number;
      trail: { x: number; y: number }[];
    };

    type Burst = {
      x: number; y: number;
      vx: number; vy: number;
      alpha: number; decay: number;
      color: string; size: number;
      trail: { x: number; y: number }[];
    };

    const palette = [
      '#FFD700', '#FF5E7E', '#FFB7C5', '#7CE0FF',
      '#B48CFF', '#FFF2A6', '#FF9F43', '#5CFFC8',
    ];

    const particles: Particle[] = [];
    const bursts: Burst[] = [];
    let raf = 0;
    let stopped = false;
    let startedAt = 0;
    let started = false;

    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const collectTargets = () => {
      if (!contentRef.current) return [] as { x: number; y: number }[];
      const list: { x: number; y: number }[] = [];
      const els = contentRef.current.querySelectorAll('[data-fw]');
      els.forEach(el => {
        const r = el.getBoundingClientRect();
        const count = Math.max(6, Math.min(20, Math.floor((r.width * r.height) / 4500)));
        for (let i = 0; i < count; i++) {
          list.push({
            x: r.left + Math.random() * r.width,
            y: r.top + Math.random() * r.height,
          });
        }
      });
      return list;
    };

    const trigger = (clickX: number, clickY: number) => {
      if (started) return;
      started = true;
      startedAt = performance.now();

      // 爆炸粒子（不飞向目标，只扩散下落）
      const burstCount = 70;
      for (let i = 0; i < burstCount; i++) {
        const a = (Math.PI * 2 * i) / burstCount + Math.random() * 0.15;
        const sp = 1.5 + Math.random() * 4.5;
        bursts.push({
          x: clickX, y: clickY,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1,
          alpha: 1,
          decay: 0.008 + Math.random() * 0.012,
          color: palette[Math.floor(Math.random() * palette.length)],
          size: 1.2 + Math.random() * 2,
          trail: [],
        });
      }

      // 飞向页面各内容块的火星
      const targets = collectTargets();
      targets.forEach(t => {
        const color = palette[Math.floor(Math.random() * palette.length)];
        const mx = (clickX + t.x) / 2 + (Math.random() - 0.5) * 200;
        const my = (clickY + t.y) / 2 - 60 - Math.random() * 120;

        particles.push({
          sx: clickX + (Math.random() - 0.5) * 40,
          sy: clickY + (Math.random() - 0.5) * 40,
          cx: mx, cy: my,
          tx: t.x, ty: t.y,
          duration: 1.2 + Math.random() * 0.6,
          delay: Math.random() * 0.2,
          color,
          size: 1.5 + Math.random() * 2.2,
          trail: [],
        });
      });

      // 内容 1.5s 后开始显现
      setTimeout(() => setEntered(true), 1500);
    };

    const onDown = (e: PointerEvent) => {
      if (started) return;
      setClicked(true);
      trigger(e.clientX, e.clientY);
    };
    window.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      if (stopped) return;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const elapsed = started ? (now - startedAt) / 1000 : 0;

      // 爆炸粒子
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.vy += 0.04;
        b.vx *= 0.988;
        b.vy *= 0.988;
        b.x += b.vx;
        b.y += b.vy;
        b.alpha -= b.decay;

        if (b.alpha <= 0 || b.y > height + 40) {
          bursts.splice(i, 1);
          continue;
        }

        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 6) b.trail.shift();

        ctx.globalAlpha = Math.max(0, b.alpha);
        ctx.beginPath();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.size;
        ctx.lineCap = 'round';
        if (b.trail.length > 1) {
          ctx.moveTo(b.trail[0].x, b.trail[0].y);
          for (let j = 1; j < b.trail.length; j++) ctx.lineTo(b.trail[j].x, b.trail[j].y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.fillStyle = b.color;
        ctx.arc(b.x, b.y, b.size * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 飞向目标的火星
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const lt = (elapsed - p.delay) / p.duration;
        if (lt < 0) continue;

        const t = Math.min(1, lt);
        const e = easeOutCubic(t);

        const x = (1 - e) * (1 - e) * p.sx + 2 * (1 - e) * e * p.cx + e * e * p.tx;
        const y = (1 - e) * (1 - e) * p.sy + 2 * (1 - e) * e * p.cy + e * e * p.ty;

        p.trail.push({ x, y });
        if (p.trail.length > 8) p.trail.shift();

        let alpha = 1;
        let size = p.size;

        if (t >= 1) {
          const fadeT = (elapsed - p.delay - p.duration) / 0.7;
          if (fadeT < 0) alpha = 1;
          else if (fadeT < 0.25) {
            size = p.size * (1 + (1 - fadeT / 0.25) * 1.4);
            alpha = 1;
          } else {
            alpha = Math.max(0, 1 - (fadeT - 0.25) / 0.75);
          }
        }

        if (alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        // 到达目标时的闪光
        if (t >= 1 && elapsed - p.delay - p.duration < 0.5) {
          const ft = (elapsed - p.delay - p.duration) / 0.5;
          const grad = ctx.createRadialGradient(x, y, 0, x, y, 24);
          grad.addColorStop(0, `rgba(255, 255, 220, ${(1 - ft) * 0.9})`);
          grad.addColorStop(0.5, `rgba(255, 215, 120, ${(1 - ft) * 0.4})`);
          grad.addColorStop(1, 'rgba(255, 215, 120, 0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, 24, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = size;
        ctx.lineCap = 'round';
        if (p.trail.length > 1) {
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let j = 1; j < p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.fillStyle = p.color;
        ctx.arc(x, y, size * 0.9, 0, Math.PI * 2);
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
      window.removeEventListener('pointerdown', onDown);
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
          transition: opacity 1.2s ease;
        }
        .ny-hint {
          position: fixed; inset: 0; z-index: 4;
          display: flex; align-items: center; justify-content: center;
          flex-direction: column; gap: 14px; pointer-events: none;
          transition: opacity 0.4s ease;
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
        @media (max-width: 640px) {
          .ny-content { padding: 18px 14px 90px; }
          .ny-card { padding: 20px; }
        }
      `}</style>

      <div className="ny-root">
        <div className="ny-aurora ny-aurora-1" />
        <div className="ny-aurora ny-aurora-2" />
        <div className="ny-stars" />
        <canvas ref={canvasRef} className="ny-canvas" aria-hidden="true" />

        <div className="ny-hint" style={{ opacity: clicked ? 0 : 1 }}>
          <div style={{ fontSize: '1.4rem', color: '#FFE8A3', fontWeight: 800, textAlign: 'center', padding: '0 20px' }}>
            🎆 点击屏幕任意位置
          </div>
          <div style={{ opacity: 0.82, color: '#DCE5FF', textAlign: 'center', padding: '0 20px' }}>
            烟花炸开，火星飞向各处，组成下载页内容
          </div>
        </div>

        <div
          ref={contentRef}
          className="ny-content"
          style={{
            opacity: entered ? 1 : 0,
            pointerEvents: entered ? 'auto' : 'none',
          }}
        >
          <div data-fw style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 800, letterSpacing: 1, color: '#EAF2FF' }}>
              ✨ Glass Hub · 跨年夜
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <Link href="/" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}>🏠 首页</Link>
              <Link href="/admin" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}>🛠️ 后台</Link>
            </div>
          </div>

          <div data-fw style={{ textAlign: 'center', padding: '40px 0 20px' }}>
            <div className="glass" style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, color: '#FFE8A3' }}>
              🎆 公历跨年倒计时
            </div>
            <h1 className="ny-title">软件下载 · 跨年夜</h1>
            <p style={{ opacity: 0.84, color: '#D9E3FF', marginTop: 10 }}>
              烟花盛放的瞬间，下载按钮飞回原位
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

          {celebrating && (
            <div data-fw style={{ marginTop: 16, color: '#FFE8A3', fontWeight: 800, textAlign: 'center' }}>
              🎉 新年快乐！Happy New Year！
            </div>
          )}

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
      </div>
    </>
  );
}
