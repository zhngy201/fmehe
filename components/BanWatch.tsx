'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type BanInfo = {
  message: string;
  bannedUntil: number;
};

export default function BanWatch() {
  const [ban, setBan] = useState<BanInfo | null>(null);
  const router = useRouter();

  useEffect(() => {
    const originalFetch = window.fetch;

    window.fetch = async (...args) => {
      const res = await originalFetch(...args);

      if (res.status === 403) {
        try {
          const data = await res.clone().json();
          if (data?.banned) {
            setBan({
              message: data.error || '账号已被封禁',
              bannedUntil: Number(data.banned_until || 0),
            });
          }
        } catch {}
      }

      return res;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  const fmt = (v: number) => {
    if (!v || v === 0) return '永久封禁';

    const d = new Date(v + 8 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');

    return `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(
      d.getUTCDate()
    )} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  };

  const goAppeal = () => {
    setBan(null);
    router.push('/appeal');
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setBan(null);
    router.push('/login');
  };

  if (!ban) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        background: 'rgba(5, 8, 25, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="glass"
        style={{
          width: 'min(480px, 94vw)',
          padding: 28,
          borderRadius: 24,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 42, marginBottom: 8 }}>🚫</div>

        <h2 style={{ color: '#ff7b7b', marginBottom: 12 }}>账号已被封禁</h2>

        <p style={{ color: '#E8ECFF', lineHeight: 1.8, marginBottom: 6 }}>
          {ban.bannedUntil > 0
            ? `封禁至：${fmt(ban.bannedUntil)}（北京时间）`
            : '封禁时间：永久'}
        </p>

        <p style={{ fontSize: 13, opacity: 0.7, marginBottom: 22 }}>
          如认为有误，可以提交申诉，管理员审核后解封。
        </p>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            className="glass"
            onClick={goAppeal}
            style={{
              padding: '10px 24px',
              borderRadius: 999,
              color: '#FFE8A3',
              cursor: 'pointer',
            }}
          >
            📩 去申诉
          </button>

          <button
            className="glass"
            onClick={logout}
            style={{
              padding: '10px 24px',
              borderRadius: 999,
              color: '#7cc4ff',
              cursor: 'pointer',
            }}
          >
            退出登录
          </button>
        </div>
      </div>
    </div>
  );
}
