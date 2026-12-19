'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AppealPage() {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const token = () => localStorage.getItem('token') || '';

  useEffect(() => {
    if (!token()) {
      router.push('/login');
    }
  }, [router]);

  const submit = async () => {
    setMsg('');

    if (!reason.trim()) {
      setMsg('请填写申诉理由');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/appeal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token()}`,
        },
        body: JSON.stringify({ reason: reason.trim() }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setMsg('✅ 申诉已提交，请等待管理员审核');
        setReason('');
      } else {
        setMsg('❌ ' + (data.error || '提交失败'));
      }
    } catch {
      setMsg('❌ 网络错误');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8vh' }}>
      <div className="glass" style={{ padding: 32, width: 'min(520px, 94vw)' }}>
        <h2 style={{ marginBottom: 18, textAlign: 'center' }}>📩 账号申诉</h2>

        <p style={{ opacity: 0.8, lineHeight: 1.8, marginBottom: 18, fontSize: 14 }}>
          如果账号被误封禁，可以在这里说明原因。管理员审核通过后会自动解封。
        </p>

        <textarea
          className="glass"
          placeholder="请填写申诉理由..."
          value={reason}
          onChange={e => setReason(e.target.value)}
          style={{
            width: '100%',
            padding: 12,
            minHeight: 130,
            color: '#fff',
          }}
        />

        <button
          className="glass"
          onClick={submit}
          disabled={loading}
          style={{
            marginTop: 14,
            width: '100%',
            padding: '12px 24px',
            borderRadius: 999,
            cursor: 'pointer',
            color: '#FFE8A3',
            opacity: loading ? 0.6 : 1,
          }}
        >
          {loading ? '提交中…' : '提交申诉'}
        </button>

        {msg && <p style={{ marginTop: 12, textAlign: 'center' }}>{msg}</p>}

        <div style={{ marginTop: 18, textAlign: 'center', display: 'flex', gap: 16, justifyContent: 'center' }}>
          <Link href="/" style={{ color: '#7cc4ff', fontSize: 14 }}>
            返回首页
          </Link>
          <Link href="/login" style={{ color: '#b8a9ff', fontSize: 14 }}>
            重新登录
          </Link>
        </div>
      </div>
    </div>
  );
}
