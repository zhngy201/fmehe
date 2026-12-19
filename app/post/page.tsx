'use client';
import { useEffect, useState } from 'react';

export default function PostPage() {
  const [post, setPost] = useState<any>(null);
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');

  const fmt = (timeStr: any) => {
    if (!timeStr) return '刚刚';
    const str = String(timeStr).replace('T', ' ').replace('Z', '').slice(0, 19);
    const [dPart, tPart] = str.split(' ');
    if (!dPart) return str;
    const [y, m, d] = dPart.split('-').map(Number);
    const [hh, mm, ss] = (tPart || '00:00:00').split(':').map(Number);
    const utc = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0);
    const cst = new Date(utc + 8 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${cst.getUTCFullYear()}/${pad(cst.getUTCMonth() + 1)}/${pad(
      cst.getUTCDate()
    )} ${pad(cst.getUTCHours())}:${pad(cst.getUTCMinutes())}`;
  };

  const load = async () => {
    if (typeof window === 'undefined') return;
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) return;

    const res = await fetch(`/api/post?id=${id}`);
    const data = await res.json();
    if (res.ok) setPost(data);
    else setMsg(data.error || '文章不存在');
  };

  useEffect(() => {
    load();
  }, []);

  const unlock = async () => {
    const res = await fetch('/api/post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: post.id, password }),
    });
    const data = await res.json();
    if (res.ok) setPost(data);
    else setMsg(data.error || '密码错误');
  };

  const legacyImages = (() => {
    try {
      if (!post?.images) return [];
      return JSON.parse(post.images);
    } catch {
      return [];
    }
  })();

  const renderContent = (text: string) => {
    const lines = String(text || '').split('\n');

    return lines.map((line, idx) => {
      const m = line.match(/^!\[.*?\]\((.*?)\)$/);
      if (m) {
        return (
          <img
            key={idx}
            src={m[1]}
            alt=""
            style={{
              width: '100%',
              borderRadius: 14,
              margin: '12px 0',
              display: 'block',
            }}
          />
        );
      }

      return (
        <p
          key={idx}
          style={{
            margin: '0 0 10px',
            lineHeight: 1.8,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            color: '#eef1ff',
          }}
        >
          {line}
        </p>
      );
    });
  };

  if (!post) {
    return (
      <div className="glass" style={{ padding: 30, maxWidth: 800, margin: '0 auto' }}>
        {msg || '正在加载文章…'}
      </div>
    );
  }

  return (
    <div className="glass" style={{ padding: 30, maxWidth: 860, margin: '0 auto' }}>
      <h1 style={{ marginBottom: 12 }}>{post.title}</h1>
      <p style={{ opacity: 0.7, marginBottom: 20 }}>🕒 {fmt(post.created_at)}</p>

      {post.locked && !post.content ? (
        <div>
          <p style={{ marginBottom: 12 }}>这篇文章已加密，请输入密码查看。</p>
          <input
            className="glass"
            type="password"
            placeholder="输入阅读密码"
            value={password}
            onChange={e => setPassword(e.target.value)}
            style={{ width: '100%', padding: 12, color: '#fff' }}
          />
          <button
            className="glass"
            onClick={unlock}
            style={{ marginTop: 12, padding: '10px 24px', cursor: 'pointer' }}
          >
            解锁查看
          </button>
          {msg && <p style={{ color: '#ff7b7b', marginTop: 10 }}>{msg}</p>}
        </div>
      ) : (
        <>
          <div>{renderContent(post.content)}</div>

          {legacyImages.length > 0 && (
            <div style={{ display: 'grid', gap: 16, marginTop: 28 }}>
              {legacyImages.map((img: string, i: number) => (
                <img
                  key={i}
                  src={img}
                  alt={`image-${i}`}
                  style={{ width: '100%', borderRadius: 16, display: 'block' }}
                />
              ))}
            </div>
          )}
        </>
      )}

      <div style={{ marginTop: 24 }}>
        <a
          href="/"
          className="glass"
          style={{ padding: '8px 18px', borderRadius: 999, color: '#7cc4ff' }}
        >
          ← 返回首页
        </a>
      </div>
    </div>
  );
}
