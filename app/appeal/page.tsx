'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Appeal() {
    const [reason, setReason] = useState('');
    const [msg, setMsg] = useState('');
    const router = useRouter();

    const submit = async () => {
        if (!reason) { setMsg('请填写申诉理由'); return; }
        const token = localStorage.getItem('token');
        if (!token) { setMsg('请先登录'); return; }

        const res = await fetch('/api/appeal', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ reason }),
        });
        if (res.ok) {
            setMsg('✅ 申诉已提交，请等待管理员审核');
            setReason('');
        } else {
            setMsg('❌ 提交失败');
        }
    };

    return (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10vh' }}>
            <div className="glass" style={{ padding: 40, width: 400 }}>
                <h2 style={{ marginBottom: 20 }}>📩 账号申诉</h2>
                <textarea
                    className="glass"
                    style={{ width: '100%', padding: '12px', minHeight: 120, color: '#fff', marginBottom: 16 }}
                    placeholder="请填写申诉理由..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                />
                <button className="glass" style={{ width: '100%', padding: '12px', cursor: 'pointer', color: '#fff' }} onClick={submit}>提交申诉</button>
                <div style={{ marginTop: 16, textAlign: 'center' }}>
                    <a href="/login" style={{ color: '#7cc4ff' }}>返回登录</a>
                </div>
                {msg && <p style={{ marginTop: 12 }}>{msg}</p>}
            </div>
        </div>
    );
}