'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import GlassCard from '@/components/GlassCard';
import UploadZone from '@/components/UploadZone';

export default function Home() {
    const [posts, setPosts] = useState<any[]>([]);
    const [files, setFiles] = useState<any[]>([]);

    useEffect(() => {
        fetch('/api/posts').then(res => res.json()).then(data => setPosts(data)).catch(() => { });
        fetch('/api/files').then(res => res.json()).then(data => setFiles(data)).catch(() => { });
    }, []);

    return (
        <>
            <section className="hero"><h1>Glass Hub</h1><p>液态玻璃 · 光影流转 · 资源随取</p></section>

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
                        // ⚠️ 核心：用 a 标签包裹，指向我们刚写的代理下载接口
                        <a key={f.id} href={`/api/download/${f.id}`} download>
                            <GlassCard>
                                <h3 style={{ wordBreak: 'break-all', color: '#7cc4ff' }}>📄 {f.name}</h3>
                                <p className="meta">大小: {(f.size / 1024 / 1024).toFixed(2)} MB</p>
                                <p className="meta">点击下载</p>
                            </GlassCard>
                        </a>
                    ))}
                </div>
            </section>
        </>
    );
}