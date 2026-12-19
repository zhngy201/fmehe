'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export default function DownloadPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [entered, setEntered] = useState(false);
  const [btnStyle, setBtnStyle] = useState({
    transform: 'translate(0, 0) scale(0.3)',
    opacity: 0,
  });
  const [celebrating, setCelebrating] = useState(false);
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const enteredRef = useRef(false);
  const btnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    enteredRef.current = entered;
  }, [entered]);

  useEffect(() => {
    fetch('/api/apps')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setApps(d); })
      .catch(() => {});
  }, []);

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
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        if (now - target.getTime() > 60000) target = getTarget();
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

    type P = {
      x: number; y: number; px: number; py: number;
      vx: number; vy: number; alpha: number; decay: number;
      color: string; size: number; gravity: number; friction: number;
      delay: number;
    };

    type R = {
      x: number; y: number; tx: number; ty: number;
      vx: number; vy: number; color: string;
      trail: { x: number; y: number }[];
    };

    type F = { x: number; y: number; radius: number; alpha: number };

    const palette = [
      '#FFD700', '#FF5E7E', '#FFB7C5', '#7CE0FF',
      '#B48CFF', '#FFF2A6', '#FF9F43', '#5CFFC8',
    ];

    let particles: P[] = [];
    let rockets: R[] = [];
    let flashes: F[] = [];
    let raf = 0;
    let stopped = false;
    let lastAuto = 0;

    const explode = (x: number, y: number, base?: string) => {
      const main = base || palette[Math.floor(Math.random() * palette.length)];
      const count = 110 + Math.floor(Math.random() * 40);

      flashes.push({ x, y, radius: 18, alpha: 1 });

      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.22;
        const sp = 1.5 + Math.random() * 6.2;
        particles.push({
          x, y, px: x, py: y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.4,
          alpha: 1,
          decay: 0.008 + Math.random() * 0.013,
          color: Math.random() < 0.42
            ? palette[Math.floor(Math.random() * palette.length)]
            : main,
          size: 1.3 + Math.random() * 2.4,
          gravity: 0.048,
          friction: 0.988,
          delay: 0,
        });
      }

      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * 2.4;
        particles.push({
          x, y, px: x, py: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          alpha: 1,
          decay: 0.032,
          color: '#FFFFFF',
          size: 2,
          gravity: 0.02,
          friction: 0.95,
          delay: 0,
        });
      }
    };

    const launch = (tx?: number, ty?: number) => {
      const sx = tx !== undefined
        ? tx + (Math.random() - 0.5) * 40
        : width * (0.12 + Math.random() * 0.76);
      const sy = height + 12;
      const targetX = tx !== undefined ? tx : sx + (Math.random() - 0.5) * 180;
      const targetY = ty !== undefined ? ty : height * (0.12 + Math.random() * 0.34);

      rockets.push({
        x: sx, y: sy, tx: targetX, ty: targetY,
        vx: (targetX - sx) / 48,
        vy: (targetY - sy) / 48,
        color: palette[Math.floor(Math.random() * palette.length)],
        trail: [],
      });
    };

    const onDown = (e: PointerEvent) => {
      explode(e.clientX, e.clientY);

      if (Math.random() < 0.55) {
        setTimeout(
          () => launch(e.clientX, Math.max(70, e.clientY - 120)),
          100
        );
      }

      if (!enteredRef.current) {
        // 1) 立刻让按钮瞬移到点击位置（无过渡）
        const el = btnRef.current;
        if (el) {
          const r = el.getBoundingClientRect();
          const centerX = r.left + r.width / 2;
          const centerY = r.top + r.height / 2;
          const offsetX = e.clientX - centerX;
          const offsetY = e.clientY - centerY;

          setBtnStyle({
            transform: `translate(${offsetX}px, ${offsetY}px) scale(0.3)`,
            opacity: 0,
          });

          // 2) 下一帧开启过渡，让按钮从点击位置飞回原位
          setTimeout(() => {
            setBtnStyle({
              transform: 'translate(0, 0) scale(1)',
              opacity: 1,
            });
            setEntered(true);
          }, 60);
        } else {
          setEntered(true);
        }
      }
    };

    window.addEventListener('pointerdown', onDown);

    const t1 = setTimeout(() => launch(), 350);
    const t2 = setTimeout(() => launch(), 1000);

    const loop = (now: number) => {
      if (stopped) return;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const gap = celebrating ? 520 : 1200;
      if (now - lastAuto > gap + Math.random() * 800) {
        lastAuto = now;
        if (rockets.length < 4) {
          if (Math.random() < 0.8) launch();
          else explode(
            width * (0.2 + Math.random() * 0.6),
            height * (0.16 + Math.random() * 0.32)
          );
        }
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.radius += 2.4;
        f.alpha -= 0.085;
        if (f.alpha <= 0) { flashes.splice(i, 1); continue; }

        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
        grad.addColorStop(0, `rgba(255,250,230,${f.alpha})`);
        grad.addColorStop(0.4, `rgba(255,215,120,${f.alpha * 0.4})`);
        grad.addColorStop(1, 'rgba(255,215,120,0)');

        ctx.globalAlpha = 1;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }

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
          for (let j = 1; j < r.trail.length; j++) ctx.lineTo(r.trail[j].x, r.trail[j].y);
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

        if (p.alpha <= 0 || p.y > height + 60) {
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

      if (particles.length > 2200) particles = particles.slice(particles.length - 1800);

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onDown);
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
          position: fixed; inset: 0; width: 100%; height: 100%;
          pointer-events: none; z-index: 2;
        }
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
        .ny-aurora-1 {
          width: 46vw; height: 46vw; left: -12vw; top: -10vw;
          background: radial-gradient(circle, rgba(90,130,255,.75), rgba(150,100,255,.18) 55%, transparent 72%);
        }
        .ny-aurora-2 {
          width: 42vw; height: 42vw; right: -10vw; top: 14vh;
          background: radial-gradient(circle, rgba(255,90,140,.55), rgba(124,196,255,.16) 55%, transparent 72%);
          animation-delay: -5s;
        }
        @keyframes nyAurora {
          0% { transform: translate3d(0,0,0) scale(1); }
          50% { transform: translate3d(4vw,-3vh,0) scale(1.12); }
          100% { transform: translate3d(-3vw,4vh,0) scale(.96); }
        }
        .ny-content {
          position: relative; z-index: 5;
          max-width: 1000px; margin: 0 auto; padding: 26px 20px 90px;
          opacity: ${entered ? 1 : 0};
          transition: opacity 0.9s ease;
          pointer-events: ${entered ? 'auto' : 'none'};
        }
        .ny-hint {
          position: fixed; inset: 0; z-index: 4;
          display: ${entered ? 'none' : 'flex'};
          align-items: center; justify-content: center;
          flex-direction: column; gap: 14px;
          pointer-events: none;
        }
        .ny-title {
          font-size: clamp(2rem, 6.4vw, 4rem);
          line-height: 1.15; margin-top: 18px;
          background: linear-gradient(100deg, #FFE8A3, #FFB7C5, #7CC4FF, #FFD700);
          background-size: 300% 100%;
          -webkit-background-clip: text; background-clip: text;
          color: transparent;
          animation: nyTitle 6s linear infinite;
        }
        @keyframes nyTitle {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        .ny-card {
          position: relative; padding: 30px; border-radius: 28px;
          background: linear-gradient(145deg, rgba(255,255,255,.10), rgba(255,255,255,.04));
          border: 1px solid rgba(255,225,150,.30);
          box-shadow: 0 12px 50px rgba(0,0,0,.35), inset 0 1px 1px rgba(255,255,255,.5);
          backdrop-filter: blur(20px);
          overflow: hidden;
        }
        .ny-gold-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          padding: 14px 32px; border-radius: 999px;
          border: 1px solid rgba(255,230,160,.7);
          background: linear-gradient(120deg, #FFD86B, #FF8A8A, #FFB7C5, #FFD86B);
          background-size: 260% 100%;
          color: #241634; font-weight: 800;
          box-shadow: 0 8px 28px rgba(255,170,90,.38), inset 0 1px 1px rgba(255,255,255,.8);
          animation: nyBtn 3.5s linear infinite;
        }
        @keyframes nyBtn {
          0% { background-position: 0% 50%; }
          100% { background-position: 260% 50%; }
        }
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

        {!entered && (
          <div className="ny-hint">
            <div
              style={{
                fontSize: '1.4rem',
                color: '#FFE8A3',
                fontWeight: 800,
                textAlign: 'center',
                padding: '0 20px',
              }}
            >
              🎆 点击屏幕任意位置
            </div>
            <div
              style={{
                opacity: 0.82,
                color: '#DCE5FF',
                textAlign: 'center',
                padding: '0 20px',
              }}
            >
              烟花炸开、四散落下，下载按钮从落点飞回原位
            </div>
          </div>
        )}

        <div className="ny-content">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontWeight: 800, letterSpacing: 1, color: '#EAF2FF' }}>
              ✨ Glass Hub · 跨年夜
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <Link
                href="/"
                className="glass"
                style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}
              >
                🏠 首页
              </Link>
              <Link
                href="/admin"
                className="glass"
                style={{ padding: '8px 16px', borderRadius: 999, color: '#E8ECFF' }}
              >
                🛠️ 后台
              </Link>
            </div>
          </div>

          <div style={{ textAlign: 'center', padding: '40px 0 20px' }}>
            <div
              className="glass"
              style={{
                display: 'inline-block',
                padding: '8px 18px',
                borderRadius: 999,
                color: '#FFE8A3',
              }}
            >
              🎆 公历跨年倒计时
            </div>

            <h1 className="ny-title">软件下载 · 跨年夜</h1>

            <p style={{ opacity: 0.84, color: '#D9E3FF', marginTop: 10 }}>
              烟花盛放的瞬间，下载按钮飞回原位
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(64px, 1fr))',
                gap: 10,
                maxWidth: 560,
                margin: '24px auto 0',
              }}
            >
              {[
                ['DAYS 天', countdown.days],
                ['HOURS 时', countdown.hours],
                ['MINS 分', countdown.minutes],
                ['SECS 秒', countdown.seconds],
              ].map(([label, val]) => (
                <div
                  key={label as string}
                  className="glass"
                  style={{ padding: '14px 6px', borderRadius: 18 }}
                >
                  <div
                    style={{
                      fontSize: '1.7rem',
                      fontWeight: 800,
                      color: '#FFE8A3',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {pad(Number(val))}
                  </div>
                  <div
                    style={{
                      fontSize: '.7rem',
                      opacity: 0.7,
                      marginTop: 4,
                      letterSpacing: 1,
                    }}
                  >
                    {label}
                  </div>
                </div>
              ))}
            </div>

            {celebrating && (
              <div style={{ marginTop: 16, color: '#FFE8A3', fontWeight: 800 }}>
                🎉 新年快乐！Happy New Year！
              </div>
            )}
          </div>

          <div className="ny-card" style={{ marginTop: 10, textAlign: 'center' }}>
            {latest ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <h2 style={{ fontSize: '1.5rem', margin: 0, color: '#F3F6FF' }}>
                    📱 {latest.name}
                  </h2>
                  <span
                    className="glass"
                    style={{
                      padding: '4px 12px',
                      borderRadius: 999,
                      color: '#7CC4FF',
                      fontSize: '.84rem',
                    }}
                  >
                    {latest.version}
                  </span>
                </div>

                <p style={{ marginTop: 12, color: '#DCE5FF', opacity: 0.86 }}>
                  {latest.description || 'Glass Hub 安卓客户端'}
                </p>

                <div
                  ref={btnRef}
                  style={{
                    marginTop: 22,
                    display: 'inline-flex',
                    gap: 12,
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    transition:
                      'transform 1.4s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.6s ease',
                    ...btnStyle,
                  }}
                >
                  <a href={latest.download_url} className="ny-gold-btn">
                    ⬇️ 立即下载 APK
                  </a>
                </div>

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
