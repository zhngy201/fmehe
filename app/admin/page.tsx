'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<'posts' | 'files' | 'announce' | 'users' | 'appeals'>('posts');

  const [myId, setMyId] = useState<number | null>(null);

  const [posts, setPosts] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [appeals, setAppeals] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [bookName, setBookName] = useState('');
  const [postPassword, setPostPassword] = useState('');
  const [postMsg, setPostMsg] = useState('');

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticeTop, setNoticeTop] = useState('普通公告');
  const [noticeActive, setNoticeActive] = useState('立即显示');

  const token = () => localStorage.getItem('token') || '';

  useEffect(() => {
    const t = localStorage.getItem('token');
    if (!t) {
      router.push('/login');
      return;
    }
    try {
      const payload = JSON.parse(atob(t.split('.')[1]));
      setMyId(payload.id);
    } catch {}
    refresh();
  }, [router]);

  const refresh = async () => {
    fetch('/api/posts')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setPosts(d); })
      .catch(() => {});

    fetch('/api/files')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setFiles(d); })
      .catch(() => {});

    const headers = { Authorization: `Bearer ${token()}` };

    const ur = await fetch('/api/admin/users', { headers });
    if (ur.ok) {
      const d = await ur.json();
      if (Array.isArray(d)) setUsers(d);
    }

    const ar = await fetch('/api/admin/appeals', { headers });
    if (ar.ok) {
      const d = await ar.json();
      if (Array.isArray(d)) setAppeals(d);
    }

    const nr = await fetch('/api/ann/history');
    if (nr.ok) {
      const d = await nr.json();
      if (Array.isArray(d)) setAnnouncements(d);
    }
  };

  const publishPost = async () => {
    setPostMsg('');
    if (!title || !content) {
      setPostMsg('请先写标题和正文');
      return;
    }

    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({
        title,
        content,
        book_id: bookName || null,
        password: postPassword || null,
        sort_order: 0,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      setPostMsg('✅ 文章已发布');
      setTitle('');
      setContent('');
      setBookName('');
      setPostPassword('');
      refresh();
    } else {
      setPostMsg('❌ ' + (data.error || '发布失败'));
    }
  };

  const deletePost = async (id: number) => {
    if (!confirm('确定删除这篇文章？')) return;
    await fetch('/api/admin/posts', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({ id }),
    });
    refresh();
  };

  const publishNotice = async () => {
    if (!noticeContent) {
      alert('请写公告内容');
      return;
    }

    const weight = noticeTop === '重要公告（置顶）' ? 100 : 0;
    const active = noticeActive === '立即显示' ? 1 : 0;

    const res = await fetch('/api/admin/announcement', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({
        title: noticeTitle,
        content: noticeContent,
        weight,
        active,
      }),
    });

    if (res.ok) {
      setNoticeTitle('');
      setNoticeContent('');
      setNoticeTop('普通公告');
      setNoticeActive('立即显示');
      refresh();
    } else {
      const t = await res.text();
      alert('公告发布失败：' + t);
    }
  };

  const deleteNotice = async (id: number) => {
    if (!confirm('确定删除这条公告？')) return;
    await fetch('/api/admin/announcement', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({ id }),
    });
    refresh();
  };

  const toggleNotice = async (a: any) => {
    await fetch('/api/admin/announcement', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({ id: a.id, active: a.active ? 0 : 1 }),
    });
    refresh();
  };

  const saveFile = async (id: number, displayName: string, folder: string) => {
    await fetch('/api/admin/rename-file', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({ id, display_name: displayName, folder }),
    });
    refresh();
  };

  const deleteFile = async (id: number) => {
    if (!confirm('确定删除这个文件？')) return;
    await fetch('/api/admin/files', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({ id }),
    });
    refresh();
  };

  const handleUserAction = async (targetUserId: number, action: string) => {
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({
        targetUserId,
        action,
        currentUserId: myId,
        banDays: 1,
      }),
    });

    if (res.ok) refresh();
    else alert('操作失败');
  };

  const handleAppeal = async (appealId: number, userId: number, action: string) => {
    const res = await fetch('/api/admin/appeals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({ appealId, userId, action }),
    });

    if (res.ok) refresh();
  };

  return (
    <div className="glass" style={{ padding: 28, maxWidth: 1000, margin: '0 auto' }}>
      <h2 style={{ marginBottom: 18 }}>🛠️ 管理面板</h2>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        {[
          ['posts', '📝 发文章'],
          ['files', '📁 管文件'],
          ['announce', '📢 管公告'],
          ['users', '👥 管用户'],
          ['appeals', '📩 申诉'],
        ].map(([id, label]) => (
          <button
            key={id}
            className="glass"
            onClick={() => setTab(id as any)}
            style={{
              padding: '8px 16px',
              borderRadius: 999,
              cursor: 'pointer',
              color: tab === id ? '#7cc4ff' : '#fff',
            }}
          >
            {label}
          </button>
        ))}

        <button
          className="glass"
          onClick={() => {
            localStorage.removeItem('token');
            router.push('/login');
          }}
          style={{
            marginLeft: 'auto',
            padding: '8px 16px',
            borderRadius: 999,
            color: '#ff7b7b',
          }}
        >
          退出登录
        </button>
      </div>

      {tab === 'posts' && (
        <>
          <h3>写一篇新文章</h3>

          <input
            className="glass"
            placeholder="文章标题"
            value={title}
            onChange={e => setTitle(e.target.value)}
            style={{ width: '100%', padding: 12, marginTop: 10, color: '#fff' }}
          />

          <input
            type="file"
            accept=".txt,.md,.markdown"
            onChange={async e => {
              const file = e.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              setContent(text);
              if (!title) {
                setTitle(file.name.replace(/\.(txt|md|markdown)$/i, ''));
              }
            }}
            className="glass"
            style={{ marginTop: 10, padding: 8, color: '#fff' }}
          />

          <textarea
            className="glass"
            placeholder="文章正文"
            value={content}
            onChange={e => setContent(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              minHeight: 160,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <div style={{ display: 'flex', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
            <input
              className="glass"
              placeholder="放入文集/分类（可不填）"
              value={bookName}
              onChange={e => setBookName(e.target.value)}
              style={{ flex: 1, padding: 12, color: '#fff' }}
            />

            <input
              className="glass"
              placeholder="阅读密码（可不填）"
              value={postPassword}
              onChange={e => setPostPassword(e.target.value)}
              style={{ flex: 1, padding: 12, color: '#fff' }}
            />
          </div>

          <button
            className="glass"
            onClick={publishPost}
            style={{ marginTop: 12, padding: '10px 24px', cursor: 'pointer' }}
          >
            发布文章
          </button>

          {postMsg && <p style={{ marginTop: 10 }}>{postMsg}</p>}

          <h3 style={{ marginTop: 28 }}>已有的文章</h3>
          <ul>
            {posts.map(p => (
              <li
                key={p.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: 8,
                  borderBottom: '1px solid rgba(255,255,255,.08)',
                }}
              >
                <a href={`/post?id=${p.id}`} style={{ color: '#7cc4ff' }}>
                  {p.title}
                </a>
                <button
                  onClick={() => deletePost(p.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#ff7b7b',
                    cursor: 'pointer',
                  }}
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
          <h3>管理文件和分类</h3>
          <p style={{ opacity: 0.7, fontSize: '0.9rem', marginTop: 6 }}>
            分类就是文件夹，比如：壁纸、文档、视频。
          </p>

          <ul style={{ marginTop: 16 }}>
            {files.map(f => (
              <li
                key={f.id}
                style={{ padding: 12, borderBottom: '1px solid rgba(255,255,255,.08)' }}
              >
                <div>📄 {f.name}</div>

                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <input
                    className="glass"
                    defaultValue={f.display_name || f.name}
                    placeholder="展示名称"
                    onBlur={e =>
                      saveFile(f.id, e.target.value, f.folder || '根目录')
                    }
                    style={{ padding: 8, color: '#fff' }}
                  />

                  <input
                    className="glass"
                    defaultValue={f.folder || '根目录'}
                    placeholder="文件夹"
                    onBlur={e =>
                      saveFile(f.id, f.display_name || f.name, e.target.value)
                    }
                    style={{ padding: 8, color: '#fff' }}
                  />

                  <button
                    onClick={() => deleteFile(f.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#ff7b7b',
                      cursor: 'pointer',
                    }}
                  >
                    删除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'announce' && (
        <>
          <h3>发公告</h3>

          <input
            className="glass"
            placeholder="公告标题"
            value={noticeTitle}
            onChange={e => setNoticeTitle(e.target.value)}
            style={{ width: '100%', padding: 12, marginTop: 10, color: '#fff' }}
          />

          <textarea
            className="glass"
            placeholder="公告内容"
            value={noticeContent}
            onChange={e => setNoticeContent(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              minHeight: 100,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
            <select
              className="glass"
              value={noticeTop}
              onChange={e => setNoticeTop(e.target.value)}
              style={{ padding: 12, color: '#fff', background: '#24243e' }}
            >
              <option value="普通公告">普通公告</option>
              <option value="重要公告（置顶）">重要公告（置顶）</option>
            </select>

            <select
              className="glass"
              value={noticeActive}
              onChange={e => setNoticeActive(e.target.value)}
              style={{ padding: 12, color: '#fff', background: '#24243e' }}
            >
              <option value="立即显示">立即显示</option>
              <option value="先隐藏">先隐藏</option>
            </select>
          </div>

          <button
            className="glass"
            onClick={publishNotice}
            style={{ marginTop: 12, padding: '10px 24px', cursor: 'pointer' }}
          >
            发布公告
          </button>

          <h3 style={{ marginTop: 28 }}>已有公告</h3>
          <ul>
            {announcements.map(a => (
              <li
                key={a.id}
                style={{ padding: 12, borderBottom: '1px solid rgba(255,255,255,.08)' }}
              >
                <div>
                  [{a.active ? '显示中' : '已隐藏'}] {a.title || '无标题'}
                </div>

                <div style={{ marginTop: 6 }}>{a.content}</div>

                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button
                    className="glass"
                    onClick={() => toggleNotice(a)}
                    style={{ padding: '4px 10px', cursor: 'pointer' }}
                  >
                    {a.active ? '隐藏' : '显示'}
                  </button>

                  <button
                    className="glass"
                    onClick={() => deleteNotice(a.id)}
                    style={{ padding: '4px 10px', color: '#ff7b7b', cursor: 'pointer' }}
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
              <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,.08)' }}>
                <td>{u.username} {u.id === myId && '(我)'}</td>
                <td>{u.role === 'admin' ? '管理员' : '普通用户'}</td>
                <td>{u.status === 'banned' ? '已封禁' : '正常'}</td>
                <td style={{ display: 'flex', gap: 8, padding: 8 }}>
                  {u.id !== myId && (
                    <>
                      <button
                        className="glass"
                        onClick={() =>
                          handleUserAction(u.id, u.status === 'banned' ? 'unban' : 'ban')
                        }
                      >
                        {u.status === 'banned' ? '解封' : '封禁'}
                      </button>

                      <button
                        className="glass"
                        onClick={() =>
                          handleUserAction(u.id, u.role === 'admin' ? 'demote' : 'promote')
                        }
                      >
                        {u.role === 'admin' ? '降权' : '提权'}
                      </button>

                      <button
                        className="glass"
                        onClick={() => handleUserAction(u.id, 'delete')}
                      >
                        删除
                      </button>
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
            <li key={a.id} style={{ padding: 12, borderBottom: '1px solid rgba(255,255,255,.08)' }}>
              <p>{a.username}：{a.reason} [{a.status}]</p>
              {a.status === 'pending' && (
                <>
                  <button
                    className="glass"
                    onClick={() => handleAppeal(a.id, a.user_id, 'approve')}
                  >
                    同意
                  </button>
                  <button
                    className="glass"
                    onClick={() => handleAppeal(a.id, a.user_id, 'reject')}
                  >
                    驳回
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
