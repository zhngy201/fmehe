'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Admin() {
    const [activeTab, setActiveTab] = useState<'posts' | 'files' | 'users'>('posts');
    const router = useRouter();

    // 发文章数据
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [msg, setMsg] = useState('');

    // 列表数据
    const [posts, setPosts] = useState<any[]>([]);
    const [files, setFiles] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [myId, setMyId] = useState<number | null>(null);
    const [myRole, setMyRole] = useState('');

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) { router.push('/login'); return; }
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            setMyId(payload.id); setMyRole(payload.role);
        } catch (e) { }
        refreshData();
    }, [router]);

    const refreshData = async () => {
        const token = localStorage.getItem('token');
        const headers = { 'Authorization': `Bearer ${token}` };

        fetch('/api/posts').then(r => r.json()).then(d => setPosts(d));
        fetch('/api/files').then(r => r.json()).then(d => setFiles(d));

        const uRes = await fetch('/api/admin/users', { headers });
        if (uRes.ok) setUsers(await uRes.json());
    };

    const deleteItem = async (type: 'posts' | 'files', id: number) => {
        if (!confirm('确定要彻底删除吗？不可恢复！')) return;
        const token = localStorage.getItem('token');
        await fetch(`/api/admin/${type}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ id })
        });
        refreshData();
    };

    const submitPost = async () => {
        if (!title || !content) { setMsg('❌ 标题和正文不能为空'); return; }
        const token = localStorage.getItem('token');
        const res = await fetch('/api/posts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ title, content }),
        });
        if (res.ok) { setMsg('✅ 发布成功'); setTitle(''); setContent(''); refreshData(); }
        else { setMsg('❌ 发布失败'); }
    };

    const handleUserAction = async (targetUserId: number, action: string) => {
        if (!confirm('确定要执行此操作吗？')) return;
        const token = localStorage.getItem('token');
        await fetch('/api/admin/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ targetUserId, action, currentUserId: myId })
        });
        refreshData();
    };

    return (
        <div className="glass" style={{ padding: 32, maxWidth: 900, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 16 }}>
                <div style={{ display: 'flex', gap: 16 }}>
                    {['posts', 'files'].map(tab => (
                        <button key={tab} onClick={() => setActiveTab(tab as any)}
                            style={{ background: 'none', border: 'none', color: activeTab === tab ? '#7cc4ff' : '#fff', fontSize: '1.1rem', cursor: 'pointer' }}>
                            {tab === 'posts' ? '📝 文章管理' : '📁 文件管理'}
                        </button>
                    ))}
                    {myRole === 'admin' && (
                        <button onClick={() => setActiveTab('users')}
                            style={{ background: 'none', border: 'none', color: activeTab === 'users' ? '#7cc4ff' : '#fff', fontSize: '1.1rem', cursor: 'pointer' }}>
                            👥 用户管理
                        </button>
                    )}
                </div>
                <button onClick={() => { localStorage.removeItem('token'); router.push('/login'); }} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>退出登录</button>
            </div>

            {activeTab === 'posts' && (
                <>
                    <input className="glass" style={{ width: '100%', padding: '12px', marginBottom: 16, color: '#fff' }} placeholder="文章标题" value={title} onChange={(e) => setTitle(e.target.value)} />
                    <textarea className="glass" style={{ width: '100%', padding: '12px', minHeight: 150, color: '#fff' }} placeholder="正文..." value={content} onChange={(e) => setContent(e.target.value)} />
                    <button className="glass" style={{ marginTop: 12, marginBottom: 24, padding: '10px 24px', cursor: 'pointer', color: '#fff' }} onClick={submitPost}>发布文章</button>
                    {msg && <p>{msg}</p>}

                    <h3>已发布文章列表</h3>
                    <ul style={{ marginTop: 16 }}>
                        {posts.map(p => (
                            <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                <span>{p.title}</span>
                                <button onClick={() => deleteItem('posts', p.id)} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>删除</button>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {activeTab === 'files' && (
                <ul>
                    {files.map(f => (
                        <li key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                            <span>📄 {f.name} ({(f.size / 1024 / 1024).toFixed(2)} MB)</span>
                            <div>
                                <a href={`/api/download/${f.id}`} download style={{ color: '#7cc4ff', marginRight: 16 }}>下载</a>
                                <button onClick={() => deleteItem('files', f.id)} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>删除</button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {activeTab === 'users' && (
                <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
                            <th style={{ padding: 10 }}>账号</th><th style={{ padding: 10 }}>身份</th><th style={{ padding: 10 }}>状态</th><th style={{ padding: 10 }}>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map(u => (
                            <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                <td style={{ padding: 10 }}>{u.username} {u.id === myId && '(我)'}</td>
                                <td style={{ padding: 10 }}>{u.role === 'admin' ? '👑 管理员' : '普通用户'}</td>
                                <td style={{ padding: 10, color: u.status === 'banned' ? '#ff7b7b' : '#7cc4ff' }}>{u.status === 'banned' ? '已封禁' : '正常'}</td>
                                <td style={{ padding: 10, display: 'flex', gap: 8 }}>
                                    {u.id !== myId && (
                                        <>
                                            {u.status === 'banned' ? <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer' }} onClick={() => handleUserAction(u.id, 'unban')}>解封</button> : <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer' }} onClick={() => handleUserAction(u.id, 'ban')}>封禁</button>}
                                            {u.role === 'admin' ? <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer' }} onClick={() => handleUserAction(u.id, 'demote')}>降权</button> : <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer' }} onClick={() => handleUserAction(u.id, 'promote')}>提权</button>}
                                            <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer', color: '#ff7b7b' }} onClick={() => handleUserAction(u.id, 'delete')}>删除</button>
                                        </>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}