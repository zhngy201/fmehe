'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export default function DownloadPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [celebrating, setCelebrating] = useState(false);
  const [showDownload, setShowDownload] = useState(false);
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // 拉取软件列表
  useEffect(() => {
    fetch('/api/apps')
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d)) setApps(d);
      })
      .catch(() => {});
  }, []);

  // 公历跨年倒计时
  useEffect(() => {
    const getTarget = () => {
      const now = new Date();
      return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
    };

    let target = getTarget();

    const tick = () => {
      const now = Date.now();
      let diff = target.getTime() - now;

      if (diff <= 0) {
        setCelebrating(true);
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        if (now - target.getTime() > 60 * 1000) {
          target = getTarget();
        }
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

  // 盛放烟花背景
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;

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
      x: number;
      y: number;
      px: number;
      py: number;
      vx: number;
      vy: number;
      alpha: number;
      decay: number;
      color: string;
      size: number;
      gravity: number;
      friction: number;
    };

    type Rocket = {
      x: number;
      y: number;
      tx: number;
      ty: number;
      vx: number;
      vy: number;
      color: string;
      trail: { x: number; y: number }[];
    };

    type Flash = {
      x: number;
      y: number;
      radius: number;
      alpha: number;
    };

    const palette = [
      '#FFD700',
      '#FF5E7E',
      '#FFB7C5',
      '#7CE0FF',
      '#B48CFF',
      '#FFF2A6',
      '#FF9F43',
      '#5CFFC8',
    ];

    let particles: Particle[] = [];
    let rockets: Rocket[] = [];
    let flashes: Flash[] = [];
    let rafId = 0;
    let stopped = false;
    let lastAuto = 0;

    const explode = (x: number, y: number, baseColor?: string) => {
      const mainColor = baseColor || palette[Math.floor(Math.random() * palette.length)];
      const count = 72 + Math.floor(Math.random() * 36);

      flashes.push({ x, y, radius: 16, alpha: 1 });

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.18;
        const speed = 1.2 + Math.random() * 5.2;
        const color =
          Math.random() < 0.38
            ? palette[Math.floor(Math.random() * palette.length)]
            : mainColor;

        particles.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.016,
          color,
          size: 1.2 + Math.random() * 2.2,
          gravity: 0.035,
          friction: 0.985,
        });
      }

      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * 2;
        particles.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          alpha: 1,
          decay: 0.035,
          color: '#FFFFFF',
          size: 2,
          gravity: 0.015,
          friction: 0.95,
        });
      }

      setShowDownload(true);
    };

    const launch = (targetX?: number, targetY?: number) => {
      const startX =
        targetX !== undefined
          ? targetX + (Math.random() - 0.5) * 40
          : width * (0.12 + Math.random() * 0.76);

      const startY = height + 12;

      const tx =
        targetX !== undefined
          ? targetX
          : startX + (Math.random() - 0.5) * 180;

      const ty =
        targetY !== undefined
          ? targetY
          : height * (0.12 + Math.random() * 0.36);

      rockets.push({
        x: startX,
        y: startY,
        tx,
        ty,
        vx: (tx - startX) / 48,
        vy: (ty - startY) / 48,
        color: palette[Math.floor(Math.random() * palette.length)],
        trail: [],
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      explode(e.clientX, e.clientY);
      if (Math.random() < 0.45) {
        setTimeout(
          () => launch(e.clientX, Math.max(70, e.clientY - 120)),
          100
        );
      }
    };

    window.addEventListener('pointerdown', onPointerDown);

    const t1 = setTimeout(() => launch(), 350);
    const t2 = setTimeout(() => launch(), 900);
    const t3 = setTimeout(() => launch(), 1450);

    const loop = (now: number) => {
      if (stopped) return;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      // 自动持续盛放烟花
      const gap = celebrating ? 520 : 1200;
      if (now - lastAuto > gap + Math.random() * 800) {
        lastAuto = now;

        if (rockets.length < 4) {
          if (Math.random() < 0.8) launch();
          else {
            explode(
              width * (0.2 + Math.random() * 0.6),
              height * (0.16 + Math.random() * 0.32)
            );
          }
        }

        if (celebrating && Math.random() < 0.5) launch();
      }

      // 爆炸中心闪光
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.radius += 2.2;
        f.alpha -= 0.08;

        if (f.alpha <= 0) {
          flashes.splice(i, 1);
          continue;
        }

        const grad = ctx.createRadialGradient(
          f.x,
          f.y,
          0,
          f.x,
          f.y,
          f.radius
        );

        grad.addColorStop(0, `rgba(255,250,230,${f.alpha})`);
        grad.addColorStop(0.4, `rgba(255,215,120,${f.alpha * 0.4})`);
        grad.addColorStop(1, 'rgba(255,215,120,0)');

        ctx.globalAlpha = 1;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 上升火箭
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];

        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 10) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;

        ctx.beginPath();
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';

        if (r.trail.length > 1) {
          ctx.moveTo(r.trail[0].x, r.trail[0].y);
          for (let j = 1; j < r.trail.length; j++) {
            ctx.lineTo(r.trail[j].x, r.trail[j].y);
          }
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.fillStyle = '#FFF8DC';
        ctx.arc(r.x, r.y, 2, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.ty || Math.abs(r.x - r.tx) < 12) {
          explode(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      // 烟花粒子
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];

        p.px = p.x;
        p.py = p.y;

        p.vy += p.gravity;
        p.vx *= p.friction;
        p.vy *= p.friction;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > height + 50) {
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

      if (particles.length > 1800) {
        particles = particles.slice(particles.length - 1500);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [celebrating]);

  const latest = apps[0];

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <>
      <style>{`
        .ny-root {
          position: relative;
          min-height: 100vh;
          overflow-x: hidden;
          background:
            radial-gradient(circle at 20% 10%, rgba(55, 95, 220, .38), transparent 45%),
            radial-gradient(circle at 80% 20%, rgba(170, 80, 255, .32), transparent 45%),
            linear-gradient(180deg, #050716 0%, #0a1030 45%, #150b2e 100%);
        }
        .ny-canvas {
          position: fixed;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 2;
        }
        .ny-aurora {
          position: fixed;
          border-radius: 50%;
          filter: blur(95px);
          opacity: .42;
          pointer-events: none;
          z-index: 0;
          animation: nyAurora 16s ease-in-out infinite alternate;
        }
        .ny-aurora-1 {
          width: 46vw; height: 46vw; left: -12vw; top: -10vw;
          background: radial-gradient(circle, rgba(90,130,255,.75), rgba(150,100,255,.18) 55%, transparent 72%);
        }
        .ny-aurora-2 {
          width: 42vw; height: 42vw; right: -10vw; top: 14vh;
          background: radial-gradient(circle, rgba(255,90,140,.55), rgba(124,196,255,.16) 55%, transparent 72%);
          animation-delay: -5s;
        }
        .ny-aurora-3 {
          width: 52vw; height: 52vw; left: 20vw; bottom: -24vw;
          background: radial-gradient(circle, rgba(255,200,90,.32), rgba(120,90,255,.16) 52%, transparent 72%);
          animation-delay: -9s;
        }
        @keyframes nyAurora {
          0% { transform: translate3d(0,0,0) scale(1); }
          50% { transform: translate3d(4vw,-3vh,0) scale(1.12); }
          100% { transform: translate3d(-3vw,4vh,0) scale(.96); }
        }
        .ny-stars {
          position: fixed;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          background-image:
            radial-gradient(1.5px 1.5px at 12% 18%, rgba(255,255,255,.85) 50%, transparent 51%),
            radial-gradient(1.2px 1.2px at 28% 42%, rgba(255,240,200,.75) 50%, transparent 51%),
            radial-gradient(1.6px 1.6px at 46% 14%, rgba(190,220,255,.8) 50%, transparent 51%),
            radial-gradient(1.2px 1.2px at 64% 32%, rgba(255,255,255,.7) 50%, transparent 51%),
            radial-gradient(1.4px 1.4px at 78% 20%, rgba(255,215,150,.75) 50%, transparent 51%),
            radial-gradient(1.3px 1.3px at 88% 48%, rgba(190,220,255,.7) 50%, transparent 51%),
            radial-gradient(1.2px 1.2px at 18% 68%, rgba(255,255,255,.55) 50%, transparent 51%),
            radial-gradient(1.4px 1.4px at 72% 76%, rgba(255,215,150,.55) 50%, transparent 51%);
          opacity: .8;
          animation: nyStar 5s ease-in-out infinite alternate;
        }
        @keyframes nyStar {
          0% { opacity: .55; }
          100% { opacity: .95; }
        }
        .ny-content {
          position: relative;
          z-index: 5;
          max-width: 1000px;
          margin: 0 auto;
          padding: 26px 20px 90px;
        }
        .ny-title {
          font-size: clamp(2.4rem, 6.4vw, 4rem);
          line-height: 1.15;
          margin-top: 18px;
          background: linear-gradient(100deg, #FFE8A3, #FFB7C5, #7CC4FF, #FFD700);
          background-size: 300% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: nyTitle 6s linear infinite;
        }
        @keyframes nyTitle {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        .ny-card {
          position: relative;
          padding: 30px;
          border-radius: 28px;
          background: linear-gradient(145deg, rgba(255,255,255,.10), rgba(255,255,255,.04));
          border: 1px solid rgba(255,225,150,.30);
          box-shadow: 0 12px 50px rgba(0,0,0,.35), inset 0 1px 1px rgba(255,255,255,.5);
          backdrop-filter: blur(20px);
          overflow: hidden;
          transition: all .7s ease;
        }
        .ny-gold-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 14px 32px;
          border-radius: 999px;
          border: 1px solid rgba(255,230,160,.7);
          background: linear-gradient(120deg, #FFD86B, #FF8A8A, #FFB7C5, #FFD86B);
          background-size: 260% 100%;
          color: #241634;
          font-weight: 800;
          box-shadow: 0 8px 28px rgba(255,170,90,.38), inset 0 1px 1px rgba(255,255,255,.8);
          animation: nyBtn 3.5s linear infinite;
          transition: transform .25s ease;
        }
        .ny-gold-btn:hover { transform: translateY(-2px) scale(1.02); }
        @keyframes nyBtn {
          0% { background-position: 0% 50%; }
          100% { background-position: 260% 50%; }
        }
        @media (max-width: 640px) {
          .ny-content { padding: 18px 14px 90px; }
          .ny-card { padding: 22px; }
        }
      `}</style>

      <div className="ny-root">
        <div className="ny-aurora ny-aurora-1" />
        <div className="ny-aurora ny-aurora-2" />
        <div className="ny-aurora ny-aurora-3" />
        <div className="ny-stars" />
        <canvas ref={canvasRef} className="ny-canvas" aria-hidden="true" />

        <div className="ny-content">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 800, letterSpacing: 1, color: '#EAF2FF' }}>
              ✨ Glass Hub · 跨年夜
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <Link href="/" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}>
                🏠 首页
              </Link>
              <Link href="/admin" className="glass" style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}>
                🛠️ 后台
              </Link>
            </div>
          </div>

          <div style={{ textAlign: 'center', padding: '46px 0 22px' }}>
            <div className="glass" style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, color: '#FFE8A3' }}>
              🎆 公历跨年倒计时 · 点击屏幕放烟花
            </div>

            <h1 className="ny-title">软件下载 · 跨年夜</h1>

            <p style={{ opacity: .84, color: '#D9E3FF', marginTop: 10 }}>
              烟花盛放的瞬间，下载按钮为你亮起
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(72px, 1fr))',
                gap: 12,
                maxWidth: 600,
                margin: '26px auto 0',
              }}
            >
              {[
                ['DAYS 天', countdown.days],
                ['HOURS 时', countdown.hours],
                ['MINS 分', countdown.minutes],
                ['SECS 秒', countdown.seconds],
              ].map(([label, val]) => (
                <div key={label as string} className="glass" style={{ padding: '16px 8px', borderRadius: 20 }}>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#FFE8A3', fontVariantNumeric: 'tabular-nums' }}>
                    {pad(Number(val))}
                  </div>
                  <div style={{ fontSize: '.72rem', opacity: .7, marginTop: 4, letterSpacing: 1 }}>
                    {label}
                  </div>
                </div>
              ))}
            </div>

            {celebrating && (
              <div style={{ marginTop: 16, color: '#FFE8A3', fontWeight: 800, fontSize: '1.15rem' }}>
                🎉 新年快乐！Happy New Year！
              </div>
            )}
          </div>

          <div
            className="ny-card"
            style={{
              marginTop: 10,
              textAlign: 'center',
              opacity: showDownload ? 1 : 0.78,
              transform: showDownload ? 'translateY(0) scale(1)' : 'translateY(14px) scale(.98)',
            }}
          >
            {latest ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: '1.6rem', margin: 0, color: '#F3F6FF' }}>
                    📱 {latest.name}
                  </h2>
                  <span className="glass" style={{ padding: '4px 12px', borderRadius: 999, color: '#7CC4FF', fontSize: '.84rem' }}>
                    {latest.version}
                  </span>
                </div>

                <p style={{ marginTop: 12, color: '#DCE5FF', opacity: .86 }}>
                  {latest.description || 'Glass Hub 安卓客户端'}
                </p>

                <div
                  style={{
                    marginTop: 22,
                    display: 'inline-flex',
                    gap: 12,
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    filter: showDownload ? 'none' : 'blur(2px)',
                    transition: 'filter .6s ease',
                  }}
                >
                  <a href={latest.download_url} className="ny-gold-btn">
                    ⬇️ 立即下载 APK
                  </a>
                </div>

                {!showDownload && (
                  <p style={{ marginTop: 14, opacity: .75, color: '#DCE5FF', fontSize: '.9rem' }}>
                    点击屏幕任意位置放烟花，烟花炸开后下载按钮清晰出现
                  </p>
                )}

                {latest.changelog && (
                  <div
                    style={{
                      marginTop: 20,
                      padding: 16,
                      borderRadius: 16,
                      background: 'rgba(255,255,255,.06)',
                      border: '1px solid rgba(255,255,255,.12)',
                      whiteSpace: 'pre-wrap',
                      color: '#E6ECFF',
                      textAlign: 'left',
                    }}
                  >
                    <strong style={{ color: '#FFE8A3' }}>🎉 更新日志</strong>
                    {'\n'}
                    {latest.changelog}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 style={{ color: '#F3F6FF' }}>📱 客户端即将发布</h2>
                <p style={{ marginTop: 10, color: '#DCE5FF', opacity: .85 }}>
                  点击屏幕放烟花，后台发布版本后这里会出现下载按钮
                </p>
              </>
            )}
          </div>

          {apps.length > 1 && (
            <section style={{ marginTop: 42 }}>
              <h2 style={{ color: '#F3F6FF', marginBottom: 16 }}>📚 历史版本</h2>
              <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
                {apps.slice(1).map(app => (
                  <div key={app.id} className="glass" style={{ padding: 20, borderRadius: 22 }}>
                    <h3 style={{ color: '#F3F6FF' }}>📦 {app.name}</h3>
                    <p style={{ color: '#7CC4FF', fontSize: '.86rem' }}>{app.version}</p>
                    <p style={{ opacity: .8, marginTop: 8, color: '#DCE5FF' }}>{app.description}</p>
                    <a
                      href={app.download_url}
                      className="glass"
                      style={{ display: 'inline-block', marginTop: 14, padding: '8px 18px', borderRadius: 999, color: '#FFE8A3' }}
                    >
                      ⬇️ 下载
                    </a>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
