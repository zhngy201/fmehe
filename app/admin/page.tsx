'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Admin() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'posts' | 'files' | 'users' | 'appeals' | 'announce'>('posts');

    const tabs = [
        { id: 'posts', label: '📝 文章管理' },
        { id: 'files', label: '📁 文件管理' },
        { id: 'users', label: '👥 用户管理', adminOnly: true },
        { id: 'appeals', label: '📩 申诉处理', adminOnly: true },
        { id: 'announce', label: '📢 公告设置', adminOnly: true },
    ];

    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [msg, setMsg] = useState('');
    const [posts, setPosts] = useState<any[]>([]);
    const [files, setFiles] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [appeals, setAppeals] = useState<any[]>([]);
    const [myId, setMyId] = useState<number | null>(null);
    const [myRole, setMyRole] = useState('');
    const [banDays, setBanDays] = useState<{ [key: number]: number }>({});

    const [noticeText, setNoticeText] = useState('');
    const [currentNotice, setCurrentNotice] = useState('');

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

        fetch('/api/posts').then(r => r.json()).then(d => { if (Array.isArray(d)) setPosts(d); });
        fetch('/api/files').then(r => r.json()).then(d => { if (Array.isArray(d)) setFiles(d); });

        const uRes = await fetch('/api/admin/users', { headers });
        if (uRes.ok) { const d = await uRes.json(); if (Array.isArray(d)) setUsers(d); }

        const aRes = await fetch('/api/admin/appeals', { headers });
        if (aRes.ok) { const d = await aRes.json(); if (Array.isArray(d)) setAppeals(d); }

        const nRes = await fetch('/api/announcement');
        if (nRes.ok) { const d = await nRes.json(); if (d && d.content) setCurrentNotice(d.content); }
    };

    const submitPost = async () => {
        if (!title || !content) { setMsg('❌ 标题和正文不能为空'); return; }
        const token = localStorage.getItem('token');
        const res = await fetch('/api/posts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ title, content }),
        });
        const data = await res.json();
        if (res.ok) { setMsg('✅ 发布成功'); setTitle(''); setContent(''); refreshData(); }
        else { setMsg(`❌ ${data.error || '发布失败'}`); }
    };

    const handleUserAction = async (targetUserId: number, action: string) => {
        const token = localStorage.getItem('token');
        const days = banDays[targetUserId] || 1;
        await fetch('/api/admin/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ targetUserId, action, currentUserId: myId, banDays: days })
        });
        refreshData();
    };

    const handleAppeal = async (appealId: number, userId: number, action: string) => {
        const token = localStorage.getItem('token');
        await fetch('/api/admin/appeals', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ appealId, userId, action })
        });
        refreshData();
    };

    const updateNotice = async () => {
        if (!noticeText) { alert('公告内容不能为空'); return; }
        const token = localStorage.getItem('token');
        await fetch('/api/admin/announcement', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ content: noticeText })
        });
        alert('✅ 公告已发布！');
        setNoticeText('');
        refreshData();
    };

    return (
        <div className="glass" style={{ padding: 32, maxWidth: 900, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 16 }}>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    {tabs.map(tab => {
                        if (tab.adminOnly && myRole !== 'admin') return null;
                        return (
                            <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
                                style={{ background: 'none', border: 'none', color: activeTab === tab.id ? '#7cc4ff' : '#fff', fontSize: '1.1rem', cursor: 'pointer' }}>
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
                <button onClick={() => { localStorage.removeItem('token'); router.push('/login'); }} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>退出登录</button>
            </div>

            {activeTab === 'posts' && (
                <>
                    <input className="glass" style={{ width: '100%', padding: '12px', marginBottom: 16, color: '#fff' }} placeholder="文章标题" value={title} onChange={(e) => setTitle(e.target.value)} />
                    <textarea className="glass" style={{ width: '100%', padding: '12px', minHeight: 120, color: '#fff' }} placeholder="正文..." value={content} onChange={(e) => setContent(e.target.value)} />
                    <button className="glass" style={{ marginTop: 12, padding: '10px 24px', cursor: 'pointer', color: '#fff' }} onClick={submitPost}>发布文章</button>
                    {msg && <p style={{ color: msg.includes('✅') ? '#7cc4ff' : '#ff7b7b', marginTop: 12 }}>{msg}</p>}
                </>
            )}

            {activeTab === 'files' && (
                <ul>
                    {files.map(f => (
                        <li key={f.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                            <span>📄 {f.name}</span>
                            <button onClick={() => fetch('/api/admin/files', { method: 'DELETE', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` }, body: JSON.stringify({ id: f.id }) }).then(refreshData)} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>删除</button>
                        </li>
                    ))}
                </ul>
            )}

            {activeTab === 'users' && (
                <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                    <thead><tr style={{ borderBottom: '1px solid rgba(255,255,255,0.2)' }}><th>账号</th><th>身份</th><th>状态</th><th>操作</th></tr></thead>
                    <tbody>
                        {users.map(u => (
                            <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                <td style={{ padding: 10 }}>{u.username} {u.id === myId && '(我)'}</td>
                                <td>{u.role === 'admin' ? '👑 管理员' : '普通用户'}</td>
                                <td style={{ color: u.status === 'banned' ? '#ff7b7b' : '#7cc4ff' }}>{u.status === 'banned' ? '已封禁' : '正常'}</td>
                                <td style={{ display: 'flex', gap: 8, padding: 10 }}>
                                    {u.id !== myId && (
                                        <>
                                            {u.status === 'banned' ?
                                                <button className="glass" onClick={() => handleUserAction(u.id, 'unban')}>解封</button> :
                                                <div style={{ display: 'flex', gap: 4 }}>
                                                    <select onChange={(e) => setBanDays({ ...banDays, [u.id]: Number(e.target.value) })} style={{ background: '#24243e', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 4 }}>
                                                        <option value={1}>1天</option><option value={3}>3天</option><option value={7}>7天</option><option value={0}>永久</option>
                                                    </select>
                                                    <button className="glass" onClick={() => handleUserAction(u.id, 'ban')}>封禁</button>
                                                </div>
                                            }
                                            <button className="glass" onClick={() => handleUserAction(u.id, u.role === 'admin' ? 'demote' : 'promote')}>{u.role === 'admin' ? '降权' : '提权'}</button>
                                        </>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            {activeTab === 'appeals' && (
                <ul>
                    {appeals.map(a => (
                        <li key={a.id} style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                            <p>👤 <strong>{a.username}</strong> 申诉理由：{a.reason} <span style={{ color: '#ff7b7b' }}>[{a.status}]</span></p>
                            {a.status === 'pending' && (
                                <div style={{ marginTop: 8 }}>
                                    <button className="glass" onClick={() => handleAppeal(a.id, a.user_id, 'approve')}>同意并解封</button>
                                    <button className="glass" style={{ marginLeft: 8 }} onClick={() => handleAppeal(a.id, a.user_id, 'reject')}>驳回</button>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {activeTab === 'announce' && (
                <div>
                    <p style={{ marginBottom: 8 }}>当前公告：{currentNotice || '暂无公告'}</p>
                    <textarea className="glass" value={noticeText} onChange={(e) => setNoticeText(e.target.value)} placeholder="输入新公告内容...发布后将覆盖旧公告" style={{ width: '100%', height: 100, color: '#fff', padding: 10 }} />
                    <button className="glass" style={{ marginTop: 10, padding: '10px 24px', cursor: 'pointer' }} onClick={updateNotice}>发布新公告</button>
                </div>
            )}
        </div>
    );
}