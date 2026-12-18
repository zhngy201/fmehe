'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<'posts' | 'files' | 'users' | 'appeals' | 'announce'>('posts');
  const [myId, setMyId] = useState<number | null>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [appeals, setAppeals] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [bookId, setBookId] = useState('');
  const [postPassword, setPostPassword] = useState('');
  const [msg, setMsg] = useState('');

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticeWeight, setNoticeWeight] = useState('0');
  const [noticeActive, setNoticeActive] = useState('1');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/login'); return; }
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      setMyId(payload.id);
    } catch {}
    refresh();
  }, [router]);

  const token = () => localStorage.getItem('token') || '';

  const refresh = async () => {
    fetch('/api/posts').then(r => r.json()).then(d => Array.isArray(d) && setPosts(d));
    fetch('/api/files').then(r => r.json()).then(d => Array.isArray(d) && setFiles(d));
    const headers = { Authorization: `Bearer ${token()}` };
    const ur = await fetch('/api/admin/users', { headers });
    if (ur.ok) setUsers(await ur.json());
    const ar = await fetch('/api/admin/appeals', { headers });
    if (ar.ok) setAppeals(await ar.json());
    const nr = await fetch('/api/announcement/history');
    if (nr.ok) setAnnouncements(await nr.json());
  };

  const postArticle = async () => {
    setMsg('');
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({
        title,
        content,
        book_id: bookId ? Number(bookId) : null,
        password: postPassword || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setMsg('✅ 发布成功');
      setTitle(''); setContent(''); setBookId(''); setPostPassword('');
      refresh();
    } else {
      setMsg(`❌ ${data.error || '发布失败'} ${data.message || ''}`);
    }
  };

  const delPost = async (id: number) => {
    if (!confirm('确定删除这篇文章？')) return;
    await fetch('/api/admin/posts', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({ id }),
    });
    refresh();
  };

  const delNotice = async (id: number) => {
    if (!confirm('确定删除这条公告？')) return;
    await fetch('/api/admin/announcement', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({ id }),
    });
    refresh();
  };

  const toggleNotice = async (id: number, active: number) => {
    await fetch('/api/admin/announcement', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({ id, active: active ? 0 : 1 }),
    });
    refresh();
  };

  const publishNotice = async () => {
    const res = await fetch('/api/admin/announcement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({
        title: noticeTitle,
        content: noticeContent,
        weight: Number(noticeWeight) || 0,
        active: Number(noticeActive),
      }),
    });
    if (res.ok) {
      setNoticeTitle(''); setNoticeContent('');
      refresh();
    } else {
      alert('公告发布失败');
    }
  };

  const saveFile = async (id: number, display_name: string, folder: string) => {
    await fetch('/api/admin/rename-file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({ id, display_name, folder }),
    });
    refresh();
  };

  return (
    <div className="glass" style={{ padding: 28, maxWidth: 980, margin: '0 auto' }}>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 20 }}>
        {[
          ['posts', '📝 发文章'],
          ['files', '📁 管文件'],
          ['announce', '📢 管公告'],
          ['users', '👥 管用户'],
          ['appeals', '📩 申诉'],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id as any)}
            className="glass"
            style={{ padding: '8px 16px', borderRadius: 999, cursor: 'pointer', color: tab === id ? '#7cc4ff' : '#fff' }}
          >
            {label}
          </button>
        ))}
        <button className="glass" onClick={() => { localStorage.removeItem('token'); router.push('/login'); }} style={{ marginLeft: 'auto', padding: '8px 16px', borderRadius: 999, color: '#ff7b7b' }}>
          退出
        </button>
      </div>

      {tab === 'posts' && (
        <>
          <h3>写一篇新文章</h3>
          <input className="glass" placeholder="标题" value={title} onChange={e => setTitle(e.target.value)} style={{ width: '100%', padding: 12, marginTop: 10, color: '#fff' }} />
          <textarea className="glass" placeholder="正文内容" value={content} onChange={e => setContent(e.target.value)} style={{ width: '100%', padding: 12, minHeight: 160, marginTop: 10, color: '#fff' }} />
          <div style={{ display: 'flex', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
            <input className="glass" placeholder="册子编号（可不填）" value={bookId} onChange={e => setBookId(e.target.value)} style={{ flex: 1, padding: 12, color: '#fff' }} />
            <input className="glass" placeholder="阅读密码（可不填）" value={postPassword} onChange={e => setPostPassword(e.target.value)} style={{ flex: 1, padding: 12, color: '#fff' }} />
          </div>
          <button className="glass" onClick={postArticle} style={{ marginTop: 12, padding: '10px 24px', cursor: 'pointer' }}>
            发布
          </button>
          {msg && <p style={{ marginTop: 10 }}>{msg}</p>}

          <h3 style={{ marginTop: 28 }}>已有文章（点标题可打开）</h3>
          <ul>
            {posts.map(p => (
              <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: 8, borderBottom: '1px solid rgba(255,255,255,.08)' }}>
                <a href={`/post?id=${p.id}`} style={{ color: '#7cc4ff' }}>{p.title}</a>
                <button onClick={() => delPost(p.id)} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>删除</button>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'files' && (
        <>
          <h3>文件和文件夹</h3>
          <ul>
            {files.map(f => (
              <li key={f.id} style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,.08)' }}>
                <div>📄 {f.name}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <input className="glass" defaultValue={f.display_name || f.name} onBlur={e => saveFile(f.id, e.target.value, f.folder || '根目录')} style={{ padding: 8, color: '#fff' }} />
                  <input className="glass" defaultValue={f.folder || '根目录'} onBlur={e => saveFile(f.id, f.display_name || f.name, e.target.value)} style={{ padding: 8, color: '#fff' }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'announce' && (
        <>
          <h3>发一条新公告</h3>
          <input className="glass" placeholder="公告标题" value={noticeTitle} onChange={e => setNoticeTitle(e.target.value)} style={{ width: '100%', padding: 12, marginTop: 10, color: '#fff' }} />
          <textarea className="glass" placeholder="公告内容" value={noticeContent} onChange={e => setNoticeContent(e.target.value)} style={{ width: '100%', padding: 12, minHeight: 100, marginTop: 10, color: '#fff' }} />
          <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
            <input className="glass" placeholder="权重（越大越靠前）" value={noticeWeight} onChange={e => setNoticeWeight(e.target.value)} style={{ padding: 12, color: '#fff' }} />
            <select className="glass" value={noticeActive} onChange={e => setNoticeActive(e.target.value)} style={{ padding: 12, color: '#fff', background: '#24243e' }}>
              <option value="1">立即显示</option>
              <option value="0">先隐藏</option>
            </select>
          </div>
          <button className="glass" onClick={publishNotice} style={{ marginTop: 12, padding: '10px 24px', cursor: 'pointer' }}>
            发布公告
          </button>

          <h3 style={{ marginTop: 28 }}>已有公告</h3>
          <ul>
            {announcements.map(a => (
              <li key={a.id} style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,.08)' }}>
                <div>[{a.active ? '显示中' : '已隐藏'}] {a.title || '无标题'}（权重 {a.weight}）</div>
                <div>{a.content}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <button className="glass" onClick={() => toggleNotice(a.id, a.active)} style={{ padding: '4px 10px' }}>
                    {a.active ? '隐藏' : '显示'}
                  </button>
                  <button className="glass" onClick={() => delNotice(a.id)} style={{ padding: '4px 10px', color: '#ff7b7b' }}>
                    删除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'users' && (
        <p>用户管理沿用之前的表格逻辑即可。</p>
      )}

      {tab === 'appeals' && (
        <p>申诉管理沿用之前的逻辑即可。</p>
      )}
    </div>
  );
}
