'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function Register() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [msg, setMsg] = useState('');
    const router = useRouter();

    const handleRegister = async () => {
        if (!username || !password) {
            setMsg('请输入账号和密码');
            return;
        }

        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });

        const data = await res.json();

        if (res.ok) {
            setMsg('✅ 注册成功，即将跳转登录页...');
            setTimeout(() => router.push('/login'), 1500);
        } else {
            setMsg(`❌ ${data.error || '注册失败'}`);
        }
    };

    return (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10vh' }}>
            <div className="glass" style={{ padding: 40, width: 360, textAlign: 'center' }}>
                <h2 style={{ marginBottom: 24 }}>📝 用户注册</h2>
                <input
                    className="glass"
                    style={{ width: '100%', padding: '12px 16px', marginBottom: 16, color: '#fff' }}
                    placeholder="设置登录账号"
                    onChange={(e) => setUsername(e.target.value)}
                />
                <input
                    className="glass"
                    type="password"
                    style={{ width: '100%', padding: '12px 16px', marginBottom: 16, color: '#fff' }}
                    placeholder="设置密码（至少6位）"
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                />
                <button className="glass" style={{ width: '100%', padding: '12px', cursor: 'pointer', color: '#fff' }} onClick={handleRegister}>
                    注册新账号
                </button>

                <div style={{ marginTop: 20, fontSize: '0.9rem' }}>
                    已有账号？ <Link href="/login" style={{ color: '#7cc4ff' }}>去登录</Link>
                </div>

                {msg && <p style={{ color: msg.includes('✅') ? '#7cc4ff' : '#ff7b7b', marginTop: 12 }}>{msg}</p>}
            </div>
        </div>
    );
}