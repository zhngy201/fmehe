'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export default function DownloadPage() {
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [celebrating, setCelebrating] = useState(false);
  const [showDownload, setShowDownload] = useState(false);
  const [apps, setApps] = useState<any[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const target = new Date(new Date().getFullYear() + 1, 0, 1, 0, 0, 0);
    const tick = () => {
      const now = Date.now();
      const diff = target.getTime() - now;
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
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetch('/api/apps')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setApps(d); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    type P = {
      x: number; y: number; px: number; py: number;
      vx: number; vy: number; alpha: number; decay: number;
      color: string; size: number;
    };
    type R = {
      x: number; y: number; tx: number; ty: number;
      vx: number; vy: number; color: string; trail: { x: number; y: number }[];
    };

    const colors = ['#FFD700', '#FF7A7A', '#FFB7C5', '#7CC4FF', '#B8A9FF', '#FFF1A8'];
    let particles: P[] = [];
    let rockets: R[] = [];
    let raf = 0;
    let stopped = false;

    const explode = (x: number, y: number) => {
      const count = 60 + Math.floor(Math.random() * 30);
      const main = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.2;
        const sp = 1.2 + Math.random() * 4.4;
        particles.push({
          x, y, px: x, py: y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.016,
          color: Math.random() < 0.35 ? colors[Math.floor(Math.random() * colors.length)] : main,
          size: 1.2 + Math.random() * 2,
        });
      }
      setShowDownload(true);
    };

    const launch = (tx?: number, ty?: number) => {
      const sx = tx ?? w * (0.15 + Math.random() * 0.7);
      const sy = h + 10;
      const targetX = tx ?? sx + (Math.random() - 0.5) * 160;
      const targetY = ty ?? h * (0.18 + Math.random() * 0.32);
      rockets.push({
        x: sx, y: sy, tx: targetX, ty: targetY,
        vx: (targetX - sx) / 48,
        vy: (targetY - sy) / 48,
        color: colors[Math.floor(Math.random() * colors.length)],
        trail: [],
      });
    };

    const onDown = (e: PointerEvent) => {
      explode(e.clientX, e.clientY);
      setTimeout(() => launch(e.clientX, Math.max(80, e.clientY - 120)), 100);
    };

    window.addEventListener('pointerdown', onDown);

    let lastAuto = 0;

    const loop = (now: number) => {
      if (stopped) return;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      if (now - lastAuto > 1500 + Math.random() * 900) {
        lastAuto = now;
        if (rockets.length < 3) launch();
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 8) r.trail.shift();
        r.x += r.vx;
        r.y += r.vy;

        ctx.beginPath();
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2;
        if (r.trail.length > 1) {
          ctx.moveTo(r.trail[0].x, r.trail[0].y);
          for (let j = 1; j < r.trail.length; j++) ctx.lineTo(r.trail[j].x, r.trail[j].y);
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.fillStyle = '#FFF8DC';
        ctx.arc(r.x, r.y, 1.8, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.ty) {
          explode(r.x, r.y);
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.px = p.x;
        p.py = p.y;
        p.vy += 0.035;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > h + 40) {
          particles.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = Math.max(p.alpha, 0);
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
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
    <div style={{ position: 'relative', minHeight: '100vh', background: 'linear-gradient(180deg,#050716,#0b1030 45%,#140b2a)', overflow: 'hidden' }}>
      <canvas ref={canvasRef} style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2 }} />

      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          background:
            'radial-gradient(circle at 20% 10%, rgba(80,120,255,.28), transparent 45%), radial-gradient(circle at 80% 20%, rgba(180,90,255,.24), transparent 45%)',
          animation: 'aurora 16s ease-in-out infinite alternate',
        }}
      />

      <div style={{ position: 'relative', zIndex: 5, maxWidth: 1000, margin: '0 auto', padding: '30px 20px 90px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ fontWeight: 800, letterSpacing: 1 }}>Glass Hub · 跨年</div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link href="/" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#fff' }}>首页</Link>
            <Link href="/admin" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#fff' }}>后台</Link>
          </div>
        </div>

        <div style={{ textAlign: 'center', padding: '50px 0 20px' }}>
          <div className="glass" style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, color: '#FFE8A3' }}>
            🎆 公历跨年 · 点击屏幕放烟花
          </div>

          <h1
            style={{
              fontSize: 'clamp(2.4rem,6vw,4rem)',
              marginTop: 18,
              background: 'linear-gradient(100deg,#FFE8A3,#FFB7C5,#7CC4FF,#FFD700)',
              backgroundSize: '300% 100%',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              animation: 'titleFlow 6s linear infinite',
            }}
          >
            软件下载 · 跨年夜
          </h1>

          <p style={{ opacity: 0.85, marginTop: 10 }}>
            烟花绽开的瞬间，新版本客户端正式出现
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(70px,1fr))', gap: 12, maxWidth: 560, margin: '26px auto 0' }}>
            {[
              ['DAYS', countdown.days],
              ['HOURS', countdown.hours],
              ['MINS', countdown.minutes],
              ['SECS', countdown.seconds],
            ].map(([label, val]) => (
              <div key={label as string} className="glass" style={{ padding: '14px 8px', borderRadius: 18 }}>
                <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#FFE8A3' }}>
                  {String(val).padStart(2, '0')}
                </div>
                <div style={{ fontSize: 12, opacity: 0.7, letterSpacing: 1 }}>{label}</div>
              </div>
            ))}
          </div>

          {celebrating && (
            <div style={{ marginTop: 16, color: '#FFE8A3', fontWeight: 800 }}>
              🎉 新年快乐！Happy New Year！
            </div>
          )}
        </div>

        <div
          className="glass"
          style={{
            marginTop: 26,
            padding: 30,
            borderRadius: 28,
            textAlign: 'center',
            transition: 'all .6s ease',
            opacity: showDownload ? 1 : 0.72,
            transform: showDownload ? 'translateY(0) scale(1)' : 'translateY(14px) scale(.98)',
          }}
        >
          {latest ? (
            <>
              <h2 style={{ fontSize: '1.6rem' }}>📱 {latest.name}</h2>
              <p style={{ opacity: 0.8, marginTop: 8 }}>{latest.version}</p>

              <div
                style={{
                  marginTop: 18,
                  display: 'inline-flex',
                  gap: 12,
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  filter: showDownload ? 'none' : 'blur(2px)',
                  transition: 'filter .6s ease',
                }}
              >
                <a
                  href={latest.download_url}
                  className="glass"
                  style={{
                    padding: '14px 32px',
                    borderRadius: 999,
                    color: '#241634',
                    fontWeight: 800,
                    background: 'linear-gradient(120deg,#FFD86B,#FF8A8A,#FFB7C5,#FFD86B)',
                    backgroundSize: '260% 100%',
                    animation: 'btnFlow 3.5s linear infinite',
                  }}
                >
                  ⬇️ 立即下载 APK
                </a>
              </div>

              {!showDownload && (
                <p style={{ marginTop: 14, opacity: 0.75, fontSize: 14 }}>
                  点击屏幕任意位置放烟花，烟花炸开后下载按钮出现
                </p>
              )}

              {latest.changelog && (
                <pre style={{ marginTop: 20, whiteSpace: 'pre-wrap', opacity: 0.85 }}>
                  {latest.changelog}
                </pre>
              )}
            </>
          ) : (
            <>
              <h2>📱 客户端即将发布</h2>
              <p style={{ opacity: 0.8, marginTop: 8 }}>
                点击屏幕放烟花，跨年之后来这里下载
              </p>
            </>
          )}
        </div>
      </div>

      <style jsx>{`
        @keyframes titleFlow {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes btnFlow {
          0
