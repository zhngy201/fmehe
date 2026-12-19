'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Admin() {
  const router = useRouter();
  const [tab, setTab] = useState<'posts' | 'files' | 'announce' | 'users' | 'appeals' | 'apps'>('posts');

  const [myId, setMyId] = useState<number | null>(null);
  const [myRole, setMyRole] = useState('user');

  const [posts, setPosts] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [appeals, setAppeals] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [apps, setApps] = useState<any[]>([]);

  const [postSearch, setPostSearch] = useState('');
  const [fileSearch, setFileSearch] = useState('');
  const [noticeSearch, setNoticeSearch] = useState('');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [bookName, setBookName] = useState('');
  const [postPassword, setPostPassword] = useState('');
  const [postMsg, setPostMsg] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticeTop, setNoticeTop] = useState('普通公告');
  const [noticeActive, setNoticeActive] = useState('立即显示');

  const [appName, setAppName] = useState('');
  const [appVersion, setAppVersion] = useState('');
  const [appSize, setAppSize] = useState('');
  const [appDesc, setAppDesc] = useState('');
  const [appChangelog, setAppChangelog] = useState('');
  const [appUrl, setAppUrl] = useState('');
  const [appMsg, setAppMsg] = useState('');

  const [banInputMap, setBanInputMap] = useState<Record<number, string>>({});

  const token = () => localStorage.getItem('token') || '';

  useEffect(() => {
    const t = localStorage.getItem('token');
    if (!t) {
      router.push('/login');
      return;
    }

    let role = 'user';

    try {
      const payload = JSON.parse(atob(t.split('.')[1]));
      setMyId(payload.id);
      role = payload.role || 'user';
      setMyRole(role);
    } catch {
      router.push('/login');
      return;
    }

    refresh(role);
  }, [router]);

  const refresh = async (roleOverride?: string) => {
    const role = roleOverride || myRole;

    fetch('/api/posts')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setPosts(d); })
      .catch(() => {});

    fetch('/api/files')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setFiles(d); })
      .catch(() => {});

    const nr = await fetch('/api/ann/history');
    if (nr.ok) {
      const d = await nr.json();
      if (Array.isArray(d)) setAnnouncements(d);
    }

    const apr = await fetch('/api/apps');
    if (apr.ok) {
      const d = await apr.json();
      if (Array.isArray(d)) setApps(d);
    }

    if (role !== 'admin') return;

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
  };

  const uploadArticleImage = async (file: File) => {
    setUploadingImg(true);

    try {
      const form = new FormData();
      form.append('file', file);
      form.append('folder', '文章图片');
      form.append('display_name', file.name);

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token()}`,
        },
        body: form,
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.id) {
        const url = `/api/download?id=${data.id}`;
        setContent(prev => `${prev}\n![](${url})\n`);
      } else {
        alert('图片上传失败：' + (data.error || res.status));
      }
    } catch {
      alert('图片上传网络错误');
    } finally {
      setUploadingImg(false);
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
        images: [],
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

    await fetch('/api/posts', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({ id }),
    });

    refresh();
  };

  const saveFile = async (id: number, displayName: string, folder: string) => {
    await fetch('/api/rename-file', {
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

    await fetch('/api/files', {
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

  const handleUserAction = async (
    targetUserId: number,
    action: string,
    banDays = 1
  ) => {
    if (!confirm('确定执行此操作？')) return;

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
        banDays,
      }),
    });

    if (res.ok) {
      refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      alert('操作失败：' + (d.error || res.status));
    }
  };

  const handleAppeal = async (
    appealId: number,
    userId: number,
    action: string
  ) => {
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

  const deleteAppeal = async (id: number) => {
    if (!confirm('确定删除这条申诉记录？')) return;

    const res = await fetch(`/api/admin/appeals?id=${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token()}`,
      },
    });

    if (res.ok) {
      refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      alert('删除失败：' + (d.error || res.status));
    }
  };

  const publishApp = async () => {
    setAppMsg('');

    if (!appName || !appVersion || !appUrl) {
      setAppMsg('软件名、版本号、下载地址不能为空');
      return;
    }

    const res = await fetch('/api/admin/apps', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({
        name: appName,
        version: appVersion,
        size: appSize,
        description: appDesc,
        changelog: appChangelog,
        download_url: appUrl,
      }),
    });

    if (res.ok) {
      setAppMsg('✅ 软件版本已发布');
      setAppName('');
      setAppVersion('');
      setAppSize('');
      setAppDesc('');
      setAppChangelog('');
      setAppUrl('');
      refresh();
    } else {
      const t = await res.text();
      setAppMsg('❌ ' + t);
    }
  };

  const deleteApp = async (id: number) => {
    if (!confirm('确定删除这个软件版本？')) return;

    await fetch('/api/admin/apps', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token()}`,
      },
      body: JSON.stringify({ id }),
    });

    refresh();
  };

  const filteredPosts = posts.filter(
    p =>
      !postSearch ||
      (p.title || '').toLowerCase().includes(postSearch.toLowerCase())
  );

  const filteredFiles = files.filter(
    f =>
      !fileSearch ||
      (f.name || '').toLowerCase().includes(fileSearch.toLowerCase()) ||
      (f.display_name || '').toLowerCase().includes(fileSearch.toLowerCase())
  );

  const filteredNotices = announcements.filter(
    a =>
      !noticeSearch ||
      (a.title || '').toLowerCase().includes(noticeSearch.toLowerCase()) ||
      (a.content || '').toLowerCase().includes(noticeSearch.toLowerCase())
  );

  const fmtBan = (u: any) => {
    if (u.status !== 'banned') return '正常';
    if (!u.banned_until || u.banned_until === 0) return '永久封禁';

    const d = new Date(Number(u.banned_until) + 8 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');

    return `封禁至 ${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(
      d.getUTCDate()
    )} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  };

  const tabs = [
    ['posts', '📝 发文章'],
    ['files', '📁 管文件'],
    ...(myRole === 'admin'
      ? [
          ['announce', '📢 管公告'],
          ['users', '👥 管用户'],
          ['appeals', '📩 申诉'],
          ['apps', '📱 管软件'],
        ]
      : []),
  ];

  return (
    <div className="glass" style={{ padding: 28, maxWidth: 1000, margin: '0 auto' }}>
      <h2 style={{ marginBottom: 18 }}>🛠️ 管理面板</h2>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        {tabs.map(([id, label]) => (
          <button
            key={id as string}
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
            localStorage.removeItem('role');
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
            placeholder="文章正文（支持 Markdown）"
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

          <div style={{ marginTop: 10 }}>
            <label style={{ fontSize: 13, opacity: 0.8 }}>插入图片：</label>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploadingImg}
              onChange={async e => {
                const files = Array.from(e.target.files || []);
                for (const file of files) {
                  await uploadArticleImage(file);
                }
              }}
              className="glass"
              style={{ marginLeft: 8, padding: 6, color: '#fff' }}
            />
            {uploadingImg && (
              <span style={{ marginLeft: 8, fontSize: 13 }}>上传中…</span>
            )}
          </div>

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

          <input
            className="glass"
            placeholder="搜索文章标题"
            value={postSearch}
            onChange={e => setPostSearch(e.target.value)}
            style={{
              width: '100%',
              padding: 10,
              marginBottom: 10,
              color: '#fff',
            }}
          />

          <ul>
            {filteredPosts.map(p => {
              const canDelete = myRole === 'admin' || p.user_id === myId;

              return (
                <li
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 8,
                    borderBottom: '1px solid rgba(255,255,255,.08)',
                  }}
                >
                  <a href={`/post?id=${p.id}`} style={{ color: '#7cc4ff' }}>
                    {p.title}
                  </a>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {p.user_id === myId && (
                      <span style={{ fontSize: 12, color: '#b8a9ff' }}>我的</span>
                    )}

                    {canDelete && (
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
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {tab === 'files' && (
        <>
          <h3>管理文件和分类</h3>

          <input
            className="glass"
            placeholder="搜索文件名"
            value={fileSearch}
            onChange={e => setFileSearch(e.target.value)}
            style={{
              width: '100%',
              padding: 10,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <ul style={{ marginTop: 16 }}>
            {filteredFiles.map(f => {
              const canManage = myRole === 'admin' || f.user_id === myId;

              return (
                <li
                  key={f.id}
                  style={{
                    padding: 12,
                    borderBottom: '1px solid rgba(255,255,255,.08)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span>📄 {f.name}</span>
                    {f.user_id === myId && (
                      <span style={{ fontSize: 12, color: '#b8a9ff' }}>我的</span>
                    )}
                  </div>

                  {canManage ? (
                    <div
                      style={{
                        display: 'flex',
                        gap: 8,
                        marginTop: 8,
                        flexWrap: 'wrap',
                      }}
                    >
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
                          saveFile(
                            f.id,
                            f.display_name || f.name,
                            e.target.value
                          )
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
                  ) : (
                    <div
                      style={{
                        marginTop: 8,
                        opacity: 0.75,
                        fontSize: 13,
                      }}
                    >
                      名称：{f.display_name || f.name} · 文件夹：
                      {f.folder || '根目录'}
                    </div>
                  )}
                </li>
              );
            })}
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
            style={{
              width: '100%',
              padding: 12,
              marginTop: 10,
              color: '#fff',
            }}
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
              style={{
                padding: 12,
                color: '#fff',
                background: '#24243e',
              }}
            >
              <option value="普通公告">普通公告</option>
              <option value="重要公告（置顶）">重要公告（置顶）</option>
            </select>

            <select
              className="glass"
              value={noticeActive}
              onChange={e => setNoticeActive(e.target.value)}
              style={{
                padding: 12,
                color: '#fff',
                background: '#24243e',
              }}
            >
              <option value="立即显示">立即显示</option>
              <option value="先隐藏">先隐藏</option>
            </select>
          </div>

          <button
            className="glass"
            onClick={publishNotice}
            style={{
              marginTop: 12,
              padding: '10px 24px',
              cursor: 'pointer',
            }}
          >
            发布公告
          </button>

          <h3 style={{ marginTop: 28 }}>已有公告</h3>

          <input
            className="glass"
            placeholder="搜索公告"
            value={noticeSearch}
            onChange={e => setNoticeSearch(e.target.value)}
            style={{
              width: '100%',
              padding: 10,
              marginBottom: 10,
              color: '#fff',
            }}
          />

          <ul>
            {filteredNotices.map(a => (
              <li
                key={a.id}
                style={{
                  padding: 12,
                  borderBottom: '1px solid rgba(255,255,255,.08)',
                }}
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
                    style={{
                      padding: '4px 10px',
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
              <tr
                key={u.id}
                style={{ borderBottom: '1px solid rgba(255,255,255,.08)' }}
              >
                <td>
                  {u.username} {u.id === myId && '(我)'}
                </td>
                <td>{u.role === 'admin' ? '管理员' : '普通用户'}</td>
                <td
                  style={{
                    color: u.status === 'banned' ? '#ff7b7b' : '#7cc4ff',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {fmtBan(u)}
                </td>
                <td
                  style={{
                    display: 'flex',
                    gap: 8,
                    padding: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  {u.id !== myId && (
                    <>
                      {u.status === 'banned' ? (
                        <button
                          className="glass"
                          onClick={() => handleUserAction(u.id, 'unban')}
                        >
                          解封
                        </button>
                      ) : (
                        <>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className="glass"
                            value={banInputMap[u.id] ?? '1'}
                            onChange={e =>
                              setBanInputMap({
                                ...banInputMap,
                                [u.id]: e.target.value,
                              })
                            }
                            style={{ width: 70, padding: 6, color: '#fff' }}
                          />
                          <span style={{ fontSize: 12, opacity: 0.75 }}>
                            天(0永久)
                          </span>

                          <button
                            className="glass"
                            onClick={() =>
                              handleUserAction(
                                u.id,
                                'ban',
                                Number(banInputMap[u.id] ?? 1)
                              )
                            }
                          >
                            封禁
                          </button>
                        </>
                      )}

                      <button
                        className="glass"
                        onClick={() =>
                          handleUserAction(
                            u.id,
                            u.role === 'admin' ? 'demote' : 'promote'
                          )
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
            <li
              key={a.id}
              style={{
                padding: 12,
                borderBottom: '1px solid rgba(255,255,255,.08)',
              }}
            >
              <p style={{ marginBottom: 6 }}>
                {a.username}：{a.reason}{' '}
                <span
                  style={{
                    color:
                      a.status === 'pending'
                        ? '#FFE8A3'
                        : a.status === 'approved'
                        ? '#7cc4ff'
                        : '#ff7b7b',
                  }}
                >
                  [{a.status}]
                </span>
              </p>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {a.status === 'pending' ? (
                  <>
                    <button
                      className="glass"
                      onClick={() =>
                        handleAppeal(a.id, a.user_id, 'approve')
                      }
                    >
                      同意
                    </button>
                    <button
                      className="glass"
                      onClick={() =>
                        handleAppeal(a.id, a.user_id, 'reject')
                      }
                    >
                      驳回
                    </button>
                  </>
                ) : (
                  <button
                    className="glass"
                    onClick={() => deleteAppeal(a.id)}
                    style={{ color: '#ff7b7b' }}
                  >
                    删除申诉
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {tab === 'apps' && (
        <>
          <h3>发布软件版本</h3>

          <input
            className="glass"
            placeholder="软件名，例如 Glass Hub"
            value={appName}
            onChange={e => setAppName(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <input
            className="glass"
            placeholder="版本号，例如 v1.0.0"
            value={appVersion}
            onChange={e => setAppVersion(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <input
            className="glass"
            placeholder="安装包大小，例如 15 MB"
            value={appSize}
            onChange={e => setAppSize(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <textarea
            className="glass"
            placeholder="软件描述"
            value={appDesc}
            onChange={e => setAppDesc(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              minHeight: 80,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <textarea
            className="glass"
            placeholder="更新日志"
            value={appChangelog}
            onChange={e => setAppChangelog(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              minHeight: 80,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <input
            className="glass"
            placeholder="下载地址，例如 /api/download?id=12&download=1"
            value={appUrl}
            onChange={e => setAppUrl(e.target.value)}
            style={{
              width: '100%',
              padding: 12,
              marginTop: 10,
              color: '#fff',
            }}
          />

          <button
            className="glass"
            onClick={publishApp}
            style={{
              marginTop: 12,
              padding: '10px 24px',
              cursor: 'pointer',
            }}
          >
            发布软件版本
          </button>

          {appMsg && <p style={{ marginTop: 10 }}>{appMsg}</p>}

          <h3 style={{ marginTop: 28 }}>已发布软件</h3>
          <ul>
            {apps.map(a => (
              <li
                key={a.id}
                style={{
                  padding: 12,
                  borderBottom: '1px solid rgba(255,255,255,.08)',
                }}
              >
                <div>
                  📱 {a.name} {a.version}
                </div>
                <div style={{ opacity: 0.7, fontSize: 13 }}>{a.size}</div>
                <div style={{ marginTop: 6 }}>{a.description}</div>

                <button
                  className="glass"
                  onClick={() => deleteApp(a.id)}
                  style={{
                    marginTop: 8,
                    padding: '4px 10px',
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
    </div>
  );
}
