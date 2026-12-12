'use client';
import { useEffect, useState } from 'react';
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
      <section id="resources"><h2 style={{ marginBottom: 8 }}>📦 最新资源</h2>
        <div className="grid">
          {posts.length === 0 && <GlassCard><h3>还没有文章</h3><p className="meta">去 /admin 发第一篇吧</p></GlassCard>}
          {posts.map((p) => (
            <GlassCard key={p.id}>
              {p.cover && <img className="cover" src={p.cover} alt={p.title} />}
              <h3>{p.title}</h3><p className="meta">{new Date(p.created_at).toLocaleDateString('zh-CN')}</p>
            </GlassCard>
          ))}
        </div>
      </section>
      <section id="upload"><h2 style={{ marginBottom: 8 }}>⬆️ 上传文件</h2><UploadZone /></section>
    </>
  );
}