'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchWithAuth } from '@/lib/api';

export default function Admin() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [msg, setMsg] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (!localStorage.getItem('token')) router.push('/login');
  }, [router]);

  const submit = async () => {
    const res = await fetchWithAuth('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content }),
    });
    setMsg(res.ok ? '✅ 发布成功' : '❌ 发布失败：无权限');
    if (res.ok) { setTitle(''); setContent(''); }
  };

  const logout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  return (
    <div className="glass" style={{ padding: 32, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2>📝 发文章</h2>
        <button onClick={logout} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>退出登录</button>
      </div>
      <input className="glass" style={{ width: '100%', padding: '12px 16px', marginBottom: 16, color: '#fff', background: 'rgba(255,255,255,0.06)' }} placeholder="标题" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="glass" style={{ width: '100%', padding: '12px 16px', minHeight: 200, color: '#fff', background: 'rgba(255,255,255,0.06)' }} placeholder="正文" value={content} onChange={(e) => setContent(e.target.value)} />
      <button className="glass" style={{ marginTop: 16, padding: '12px 32px', cursor: 'pointer', color: '#fff' }} onClick={submit}>发布</button>
      {msg && <p style={{ marginTop: 12 }}>{msg}</p>}
    </div>
  );
}