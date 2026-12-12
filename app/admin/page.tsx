'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Admin() {
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [msg, setMsg] = useState('');
    const router = useRouter();

    useEffect(() => {
        if (!localStorage.getItem('token')) router.push('/login');
    }, [router]);

    const submit = async () => {
        if (!title || !content) { setMsg('❌ 标题和正文不能为空'); return; }

        // 直接获取 Token 并在原生 fetch 里带上，不再依赖 lib/api
        const token = localStorage.getItem('token');
        const res = await fetch('/api/posts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ title, content }),
        });

        if (res.ok) {
            setMsg('✅ 文章发布成功！可以在首页查看');
            setTitle(''); setContent('');
        } else {
            setMsg('❌ 发布失败：无权限或网络错误');
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        router.push('/login');
    };

    return (
        <div className="glass" style={{ padding: 32, maxWidth: 720, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h2>📝 文章发布系统</h2>
                <div>
                    <button onClick={() => router.push('/')} style={{ background: 'none', border: 'none', color: '#7cc4ff', cursor: 'pointer', marginRight: 16 }}>返回首页</button>
                    <button onClick={logout} style={{ background: 'none', border: 'none', color: '#ff7b7b', cursor: 'pointer' }}>退出登录</button>
                </div>
            </div>

            <input className="glass" style={{ width: '100%', padding: '12px 16px', marginBottom: 16, color: '#fff', background: 'rgba(255,255,255,0.06)' }} placeholder="文章标题" value={title} onChange={(e) => setTitle(e.target.value)} />
            <textarea className="glass" style={{ width: '100%', padding: '12px 16px', minHeight: 200, color: '#fff', background: 'rgba(255,255,255,0.06)' }} placeholder="在这里输入文章正文（支持 Markdown 格式）..." value={content} onChange={(e) => setContent(e.target.value)} />

            <div style={{ display: 'flex', alignItems: 'center', marginTop: 16 }}>
                <button className="glass" style={{ padding: '12px 32px', cursor: 'pointer', color: '#fff' }} onClick={submit}>确认发布</button>
                {msg && <p style={{ marginLeft: 16, color: msg.includes('✅') ? '#7cc4ff' : '#ff7b7b' }}>{msg}</p>}
            </div>
        </div>
    );
}