'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const router = useRouter();

  const handleLogin = async () => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (res.ok) {
      const data = await res.json();
      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.username);
      router.push('/admin');
    } else {
      setMsg('❌ 账号或密码错误');
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10vh' }}>
      <div className="glass" style={{ padding: 40, width: 360, textAlign: 'center' }}>
        <h2 style={{ marginBottom: 24 }}>🔐 管理员登录</h2>
        <input className="glass" style={{ width: '100%', padding: '12px 16px', marginBottom: 16, color: '#fff' }} placeholder="账号 (默认 admin)" onChange={(e) => setUsername(e.target.value)} />
        <input className="glass" type="password" style={{ width: '100%', padding: '12px 16px', marginBottom: 16, color: '#fff' }} placeholder="密码 (默认 admin123)" onChange={(e) => setPassword(e.target.value)} />
        <button className="glass" style={{ width: '100%', padding: '12px', cursor: 'pointer', color: '#fff' }} onClick={handleLogin}>进入系统</button>
        {msg && <p style={{ color: '#ff7b7b', marginTop: 12 }}>{msg}</p>}
      </div>
    </div>
  );
}