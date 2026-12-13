'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import GlassCard from '@/components/GlassCard';
import UploadZone from '@/components/UploadZone';

export default function Home() {
    const [posts, setPosts] = useState<any[]>([]);
    const [files, setFiles] = useState<any[]>([]);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        fetch('/api/posts')
            .then(res => res.json())
            .then(data => { if (Array.isArray(data)) setPosts(data); })
            .catch(() => { });

        fetch('/api/files')
            .then(res => res.json())
            .then(data => { if (Array.isArray(data)) setFiles(data); })
            .catch(() => { });

        fetch('/api/announcement')
            .then(res => res.json())
            .then(data => setNotice(data.content || ''))
            .catch(() => { });
    }, []);

    return (
        <>
            <section className="hero"><h1>Glass Hub</h1><p>液态玻璃 · 光影流转 · 资源随取</p></section>

            {notice && (
                <div className="glass" style={{ padding: '16px 24px', marginBottom: 20, borderLeft: '4px solid #7cc4ff', color: '#fff', background: 'rgba(124, 196, 255, 0.1)' }}>
                    📢 <strong>系统公告：</strong> {notice}
                </div>
            )}

            <section id="resources">
                <h2 style={{ marginBottom: 8 }}>📄 最新文章</h2>
                <div className="grid">
                    {posts.map((p: any) => (
                        <GlassCard key={p.id}>
                            <h3>{p.title}</h3>
                            <p className="meta">{new Date(p.created_at).toLocaleDateString('zh-CN')}</p>
                        </GlassCard>
                    ))}
                </div>
            </section>

            <section id="upload" style={{ marginTop: 60 }}>
                <h2 style={{ marginBottom: 8 }}>📦 文件上传区</h2>
                <UploadZone />
            </section>

            <section id="files" style={{ marginTop: 60, paddingBottom: 80 }}>
                <h2 style={{ marginBottom: 8 }}>📁 已上传资源库</h2>
                <div className="grid">
                    {files.map((f: any) => (
                        <a key={f.id} href={`/api/download/${f.id}`} download>
                            <GlassCard>
                                <h3 style={{ wordBreak: 'break-all', color: '#7cc4ff' }}>📄 {f.name}</h3>
                                <p className="meta">大小: {(f.size / 1024 / 1024).toFixed(2)} MB</p>
                            </GlassCard>
                        </a>
                    ))}
                </div>
            </section>
        </>
    );
}