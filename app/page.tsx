'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import GlassCard from '@/components/GlassCard';
import UploadZone from '@/components/UploadZone';

export default function Home() {
  const [posts, setPosts] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/posts').then(res => res.json()).then(data => setPosts(data)).catch(() => {});
  }, []);

  return (
    <>
      <section className="hero"><h1>Glass Hub</h1><p>液态玻璃 · 光影流转 · 资源随取</p></section>
      
      <section id="resources">
        <h2 style={{ marginBottom: 8 }}>📄 最新文章</h2>
        <p style={{ opacity: 0.6, marginBottom: 20, fontSize: '0.9rem' }}>这里展示管理员发布的文章和资源介绍</p>
        <div className="grid">
          {posts.length === 0 && (
            <Link href="/admin">
              <GlassCard>
                <h3>暂无文章</h3>
                <p className="meta">点击此处进入后台，发布第一篇文章</p>
              </GlassCard>
            </Link>
          )}
          {posts.map((p: any) => (
            <GlassCard key={p.id}>
              {p.cover && <img className="cover" src={p.cover} alt={p.title} />}
              <h3>{p.title}</h3>
              <p className="meta">{new Date(p.created_at).toLocaleDateString('zh-CN')}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      <section id="upload" style={{ marginTop: 60 }}>
        <h2 style={{ marginBottom: 8 }}>📦 文件上传区</h2>
        <p style={{ opacity: 0.6, marginBottom: 20, fontSize: '0.9rem' }}>支持拖拽或点击上传，上传成功后文件将存入安全云端</p>
        <UploadZone />
      </section>
    </>
  );
}