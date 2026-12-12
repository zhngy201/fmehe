'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Admin() {
    const [activeTab, setActiveTab] = useState<'posts' | 'users'>('posts');
    const router = useRouter();

    // --- 发文章相关 ---
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [msg, setMsg] = useState('');

    // --- 用户管理相关 ---
    const [users, setUsers] = useState<any[]>([]);
    const [myId, setMyId] = useState<number | null>(null);
    const [myRole, setMyRole] = useState('');

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            router.push('/login');
            return;
        }
        // 解析 token 获取自己的 id 和身份（为了在表格里区分自己）
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            setMyId(payload.id);
            setMyRole(payload.role);
        } catch (e) { }

        fetchUsers();
    }, [router]);

    const fetchUsers = async () => {
        const token = localStorage.getItem('token');
        const res = await fetch('/api/admin/users', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) setUsers(await res.json());
    };

    const handleUserAction = async (targetUserId: number, action: string) => {
        if (!confirm('确定要执行此操作吗？')) return;
        const token = localStorage.getItem('token');
        const res = await fetch('/api/admin/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ targetUserId, action, currentUserId: myId })
        });
        if (res.ok) {
            alert('操作成功');
            fetchUsers(); // 刷新列表
        } else {
            const data = await res.json();
            alert(`操作失败：${data.error}`);
        }
    };

    const submitPost = async () => {
        if (!title || !content) { setMsg('❌ 标题和正文不能为空'); return; }
        const token = localStorage.getItem('token');
        const res = await fetch('/api/posts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ title, content }),
        });
        if (res.ok) {
            setMsg('✅ 发布成功');
            setTitle(''); setContent('');
        } else {
            setMsg('❌ 发布失败，可能账号已被封禁');
        }
    };

    return (
        <div className="glass" style={{ padding: 32, maxWidth: 800, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
                <div style={{ display: 'flex', gap: 16 }}>
                    <button
                        onClick={() => setActiveTab('posts')}
                        style={{ background: 'none', border: 'none', color: activeTab === 'posts' ? '#7cc4ff' : '#fff', fontSize: '1.2rem', cursor: 'pointer', borderBottom: activeTab === 'posts' ? '2px solid #7cc4ff' : 'none' }}
                    >📝 文章发布</button>

                    {myRole === 'admin' && (
                        <button
                            onClick={() => setActiveTab('users')}
                            style={{ background: 'none', border: 'none', color: activeTab === 'users' ? '#7cc4ff' : '#fff', fontSize: '1.2rem', cursor: 'pointer', borderBottom: activeTab === 'users' ? '2px solid #7cc4ff' : 'none' }}
                        >👥 用户管理</button>
                    )}
                </div>
                <button onClick={() => { localStorage.removeItem('token'); router.push('/login'); }} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>退出登录</button>
            </div>

            {activeTab === 'posts' && (
                <>
                    <input className="glass" style={{ width: '100%', padding: '12px', marginBottom: 16, color: '#fff' }} placeholder="文章标题" value={title} onChange={(e) => setTitle(e.target.value)} />
                    <textarea className="glass" style={{ width: '100%', padding: '12px', minHeight: 200, color: '#fff' }} placeholder="正文..." value={content} onChange={(e) => setContent(e.target.value)} />
                    <button className="glass" style={{ marginTop: 16, padding: '12px 32px', cursor: 'pointer', color: '#fff' }} onClick={submitPost}>发布文章</button>
                    {msg && <p style={{ marginTop: 12 }}>{msg}</p>}
                </>
            )}

            {activeTab === 'users' && (
                <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
                            <th style={{ padding: 10 }}>账号</th>
                            <th style={{ padding: 10 }}>身份</th>
                            <th style={{ padding: 10 }}>状态</th>
                            <th style={{ padding: 10 }}>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map(u => (
                            <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                <td style={{ padding: 10 }}>{u.username} {u.id === myId && '(我)'}</td>
                                <td style={{ padding: 10 }}>{u.role === 'admin' ? '👑 管理员' : '普通用户'}</td>
                                <td style={{ padding: 10, color: u.status === 'banned' ? '#ff7b7b' : '#7cc4ff' }}>
                                    {u.status === 'banned' ? '已封禁' : '正常'}
                                </td>
                                <td style={{ padding: 10, display: 'flex', gap: 8 }}>
                                    {u.id !== myId && (
                                        <>
                                            {u.status === 'banned'
                                                ? <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer' }} onClick={() => handleUserAction(u.id, 'unban')}>解封</button>
                                                : <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer' }} onClick={() => handleUserAction(u.id, 'ban')}>封禁</button>
                                            }
                                            {u.role === 'admin'
                                                ? <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer' }} onClick={() => handleUserAction(u.id, 'demote')}>降权</button>
                                                : <button className="glass" style={{ padding: '4px 8px', cursor: 'pointer' }} onClick={() => handleUserAction(u.id, 'promote')}>提权</button>
                                            }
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