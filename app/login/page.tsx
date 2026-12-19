'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const router = useRouter();

  const handleLogin = async () => {
    if (!username || !password) { setMsg('请输入账号和密码'); return; }
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (res.ok) {
      const data = await res.json();
      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.username);
      localStorage.setItem('role', data.role);
      router.push(data.role === 'admin' ? '/admin' : '/admin');
    } else {
      setMsg('❌ 账号或密码错误，请重试');
    }
  };

    <div style={{ marginTop: 20, fontSize: '0.9rem' }}>
        还没有账号？ <Link href="/register" style={{ color: '#7cc4ff' }}>立即注册</Link>
    </div>
  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10vh' }}>
      <div className="glass" style={{ padding: 40, width: 360, textAlign: 'center' }}>
        <h2 style={{ marginBottom: 24 }}>🔐 用户登录</h2>
        <input className="glass" style={{ width: '100%', padding: '12px 16px', marginBottom: 16, color: '#fff' }} placeholder="请输入你的账号" onChange={(e) => setUsername(e.target.value)} />
        <input className="glass" type="password" style={{ width: '100%', padding: '12px 16px', marginBottom: 16, color: '#fff' }} placeholder="请输入密码" onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} />
        <button className="glass" style={{ width: '100%', padding: '12px', cursor: 'pointer', color: '#fff' }} onClick={handleLogin}>进入系统</button>
        {msg && <p style={{ color: '#ff7b7b', marginTop: 12 }}>{msg}</p>}
      </div>
    </div>
  );
}
<div style={{ marginTop: 10 }}>
    <Link href="/appeal" style={{ color: '#ff7b7b', fontSize: '0.85rem' }}>账号被封禁？点此申诉</Link>
</div>
