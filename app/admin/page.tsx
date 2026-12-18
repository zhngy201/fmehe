'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<'posts' | 'files' | 'users' | 'appeals' | 'announce'>('posts');
  const [msg, setMsg] = useState('');
  const [myId, setMyId] = useState<number | null>(null);
  const [myRole, setMyRole] = useState('');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [bookId, setBookId] = useState('');
  const [postPassword, setPostPassword] = useState('');
  const [sortOrder, setSortOrder] = useState('0');

  const [posts, setPosts] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [appeals, setAppeals] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [banDays, setBanDays] = useState<{ [key: number]: number }>({});

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticeWeight, setNoticeWeight] = useState('0');
  const [noticeActive, setNoticeActive] = useState('1');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      setMyId(payload.id);
      setMyRole(payload.role);
    } catch {}
    refreshAll();
  }, [router]);

  const getToken = () => localStorage.getItem('token') || '';

  const refreshAll = async () => {
    const headers = { Authorization: `Bearer ${getToken()}` };

    fetch('/api/posts')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setPosts(d); })
      .catch(() => {});

    fetch('/api/files')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setFiles(d); })
      .catch(() => {});

    const uRes = await fetch('/api/admin/users', { headers });
    if (uRes.ok) {
      const d = await uRes.json();
      if (Array.isArray(d)) setUsers(d);
    }

    const aRes = await fetch('/api/admin/appeals', { headers });
    if (aRes.ok) {
      const d = await aRes.json();
      if (Array.isArray(d)) setAppeals(d);
    }

    const nRes = await fetch('/api/announcement/history');
    if (nRes.ok) {
      const d = await nRes.json();
      if (Array.isArray(d)) setAnnouncements(d);
    }
  };

  const submitPost = async () => {
    if (!title || !content) {
      setMsg('❌ 标题和正文不能为空');
      return;
    }

    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({
        title,
        content,
        book_id: bookId ? Number(bookId) : null,
        password: postPassword || null,
        sort_order: Number(sortOrder) || 0,
      }),
    });

    if (res.ok) {
      setMsg('✅ 文章发布成功');
      setTitle('');
      setContent('');
      setBookId('');
      setPostPassword('');
      setSortOrder('0');
      refreshAll();
    } else {
      const t = await res.text();
      setMsg(`❌ 发布失败：${t}`);
    }
  };

  const deletePost = async (id: number) => {
    if (!confirm('确定删除这篇文章？')) return;
    const res = await fetch('/api/admin/posts', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({ id }),
    });
    if (res.ok) refreshAll();
  };

  const renameFile = async (id: number, display_name: string, folder: string) => {
    const res = await fetch('/api/admin/rename-file', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({ id, display_name, folder }),
    });
    if (res.ok) refreshAll();
  };

  const deleteFile = async (id: number) => {
    if (!confirm('确定删除该文件？')) return;
    const res = await fetch('/api/admin/files', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({ id }),
    });
    if (res.ok) refreshAll();
  };

  const submitAnnouncement = async () => {
    if (!noticeContent) {
      alert('公告内容不能为空');
      return;
    }

    const res = await fetch('/api/admin/announcement', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({
        title: noticeTitle,
        content: noticeContent,
        weight: Number(noticeWeight) || 0,
        active: Number(noticeActive),
      }),
    });

    if (res.ok) {
      alert('✅ 公告已发布');
      setNoticeTitle('');
      setNoticeContent('');
      setNoticeWeight('0');
      setNoticeActive('1');
      refreshAll();
    } else {
      alert('发布失败');
    }
  };

  const deleteAnnouncement = async (id: number) => {
    if (!confirm('确定删除这条公告？')) return;
    const res = await fetch('/api/admin/announcement', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({ id }),
    });
    if (res.ok) refreshAll();
  };

  const toggleAnnouncement = async (id: number, active: number) => {
    const res = await fetch('/api/admin/announcement', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({ id, active: active ? 0 : 1 }),
    });
    if (res.ok) refreshAll();
  };

  const handleUserAction = async (targetUserId: number, action: string) => {
    const days = banDays[targetUserId] || 1;
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({
        targetUserId,
        action,
        currentUserId: myId,
        banDays: days,
      }),
    });
    if (res.ok) refreshAll();
    else alert('操作失败');
  };

  const handleAppeal = async (appealId: number, userId: number, action: string) => {
    const res = await fetch('/api/admin/appeals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({ appealId, userId, action }),
    });
    if (res.ok) refreshAll();
  };

  return (
    <div className="glass" style={{ padding: 32, maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 24, borderBottom: '1px solid rgba(255,255,255,0.12)', paddingBottom: 16 }}>
        {[
          ['posts', '📝 文章'],
          ['files', '📁 文件'],
          ['users', '👥 用户'],
          ['appeals', '📩 申诉'],
          ['announce', '📢 公告'],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id as any)}
            style={{
              background: 'none',
              border: 'none',
              color: tab === id ? '#7cc4ff' : '#fff',
              fontSize: '1.05rem',
              cursor: 'pointer',
            }}
          >
            {label}
          </button>
        ))}
        <button
          onClick={() => {
            localStorage.removeItem('token');
            router.push('/login');
          }}
          style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}
        >
          退出登录
        </button>
      </div>

      {tab === 'posts' && (
        <>
          <h3>发布文章</h3>
          <input
            className="glass"
            placeholder="标题"
            value={title}
            onChange={e => setTitle(e.target.value)}
            style={{ width: '100%', padding: 12, marginTop: 10, color: '#fff' }}
          />
          <textarea
            className="glass"
            placeholder="正文"
            value={content}
            onChange={e => setContent(e.target.value)}
            style={{ width: '100%', padding: 12, minHeight: 140, marginTop: 10, color: '#fff' }}
          />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 10 }}>
            <input
              className="glass"
              placeholder="册子 ID（可空）"
              value={bookId}
              onChange={e => setBookId(e.target.value)}
              style={{ flex: 1, padding: 12, color: '#fff' }}
            />
            <input
              className="glass"
              placeholder="文章密码（可空）"
              value={postPassword}
              onChange={e => setPostPassword(e.target.value)}
              style={{ flex: 1, padding: 12, color: '#fff' }}
            />
            <input
              className="glass"
              placeholder="排序"
              value={sortOrder}
              onChange={e => setSortOrder(e.target.value)}
              style={{ width: 100, padding: 12, color: '#fff' }}
            />
          </div>
          <button
            className="glass"
            onClick={submitPost}
            style={{ marginTop: 14, padding: '10px 24px', cursor: 'pointer', color: '#fff' }}
          >
            发布文章
          </button>
          {msg && <p style={{ marginTop: 10 }}>{msg}</p>}

          <h3 style={{ marginTop: 30 }}>文章列表</h3>
          <ul>
            {posts.map(p => (
              <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <span>{p.title}</span>
                <button
                  onClick={() => deletePost(p.id)}
                  style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'files' && (
        <>
          <h3>文件管理</h3>
          <ul>
            {files.map(f => (
              <li key={f.id} style={{ padding: 12, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <div>📄 {f.name}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <input
                    className="glass"
                    defaultValue={f.display_name || f.name}
                    onBlur={e => {
                      if (e.target.value !== (f.display_name || f.name)) {
                        renameFile(f.id, e.target.value, f.folder || '根目录');
                      }
                    }}
                    style={{ padding: 8, color: '#fff' }}
                  />
                  <input
                    className="glass"
                    defaultValue={f.folder || '根目录'}
                    onBlur={e => {
                      if (e.target.value !== (f.folder || '根目录')) {
                        renameFile(f.id, f.display_name || f.name, e.target.value);
                      }
                    }}
                    style={{ padding: 8, color: '#fff' }}
                  />
                  <button
                    onClick={() => deleteFile(f.id)}
                    style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}
                  >
                    删除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'users' && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th>账号</th>
              <th>身份</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <td>{u.username} {u.id === myId && '(我)'}</td>
                <td>{u.role === 'admin' ? '管理员' : '普通用户'}</td>
                <td>{u.status === 'banned' ? '已封禁' : '正常'}</td>
                <td style={{ display: 'flex', gap: 8, padding: 8 }}>
                  {u.id !== myId && (
                    <>
                      {u.status === 'banned' ? (
                        <button onClick={() => handleUserAction(u.id, 'unban')}>解封</button>
                      ) : (
                        <>
                          <select
                            value={banDays[u.id] || 1}
                            onChange={e =>
                              setBanDays({ ...banDays, [u.id]: Number(e.target.value) })
                            }
                          >
                            <option value={1}>1天</option>
                            <option value={3}>3天</option>
                            <option value={7}>7天</option>
                            <option value={0}>永久</option>
                          </select>
                          <button onClick={() => handleUserAction(u.id, 'ban')}>封禁</button>
                        </>
                      )}
                      <button onClick={() => handleUserAction(u.id, u.role === 'admin' ? 'demote' : 'promote')}>
                        {u.role === 'admin' ? '降权' : '提权'}
                      </button>
                      <button onClick={() => handleUserAction(u.id, 'delete')}>删除</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'appeals' && (
        <ul>
          {appeals.map(a => (
            <li key={a.id} style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <p>{a.username}：{a.reason} [{a.status}]</p>
              {a.status === 'pending' && (
                <>
                  <button onClick={() => handleAppeal(a.id, a.user_id, 'approve')}>同意</button>
                  <button onClick={() => handleAppeal(a.id, a.user_id, 'reject')}>驳回</button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === 'announce' && (
        <>
          <h3>发布公告</h3>
          <input
            className="glass"
            placeholder="标题"
            value={noticeTitle}
            onChange={e => setNoticeTitle(e.target.value)}
            style={{ width: '100%', padding: 12, marginTop: 10, color: '#fff' }}
          />
          <textarea
            className="glass"
            placeholder="内容"
            value={noticeContent}
            onChange={e => setNoticeContent(e.target.value)}
            style={{ width: '100%', padding: 12, minHeight: 100, marginTop: 10, color: '#fff' }}
          />
          <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
            <input
              className="glass"
              placeholder="权重（越大越前）"
              value={noticeWeight}
              onChange={e => setNoticeWeight(e.target.value)}
              style={{ padding: 12, color: '#fff' }}
            />
            <select
              value={noticeActive}
              onChange={e => setNoticeActive(e.target.value)}
              style={{ padding: 12, color: '#fff', background: '#24243e' }}
            >
              <option value="1">启用</option>
              <option value="0">隐藏</option>
            </select>
          </div>
          <button
            onClick={submitAnnouncement}
            className="glass"
            style={{ marginTop: 14, padding: '10px 24px', cursor: 'pointer' }}
          >
            发布公告
          </button>

          <h3 style={{ marginTop: 30 }}>历史公告</h3>
          <ul>
            {announcements.map(a => (
              <li key={a.id} style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <div>
                  [{a.active ? '启用' : '隐藏'}] {a.title || '无标题'} — 权重 {a.weight}
                </div>
                <div>{a.content}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <button onClick={() => toggleAnnouncement(a.id, a.active)}>
                    {a.active ? '隐藏' : '启用'}
                  </button>
                  <button onClick={() => deleteAnnouncement(a.id)}>删除</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
