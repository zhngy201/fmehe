'use client';
import { useEffect, useState } from 'react';
import GlassCard from '@/components/GlassCard';
import UploadZone from '@/components/UploadZone';

export default function Home() {
    const [posts, setPosts] = useState<any[]>([]);
    const [files, setFiles] = useState<any[]>([]);
    const [notice, setNotice] = useState<any>(null);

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
            .then(data => { if (data && data.content) setNotice(data); })
            .catch(() => { });
    }, []);

    // ⚠️ 核心修复：超级安全的时间格式化函数
    const formatTime = (timeStr: string) => {
        if (!timeStr) return '未知时间';
        // 把数据库返回的空格替换成 T，让浏览器能正确识别
        const safeStr = timeStr.replace(' ', 'T');
        const date = new Date(safeStr);

        // 如果解析出来是 Invalid Date（无效时间），就直接显示原始文本
        if (isNaN(date.getTime())) return timeStr;

        return date.toLocaleString('zh-CN', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit'
        });
    };

    return (
        <>
            <section className="hero"><h1>Glass Hub</h1><p>液态玻璃 · 光影流转 · 资源随取</p></section>

            {notice && (
                <div className="glass" style={{ padding: '16px 24px', marginBottom: 40, borderLeft: '4px solid #7cc4ff', background: 'rgba(124, 196, 255, 0.1)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <h3 style={{ color: '#7cc4ff', margin: 0 }}>📢 系统公告</h3>
                        <span style={{ fontSize: '0.85rem', color: '#b8a9ff' }}>
                            发布于: {formatTime(notice.created_at)}
                        </span>
                    </div>
                    <p style={{ color: '#fff', fontSize: '1rem', lineHeight: 1.5 }}>{notice.content}</p>
                </div>
            )}

            <section id="resources">
                <h2 style={{ marginBottom: 8 }}>📄 最新文章</h2>
                <div className="grid">
                    {posts.map((p: any) => (
                        <GlassCard key={p.id}>
                            <h3>{p.title}</h3>
                            <p className="meta" style={{ color: '#b8a9ff', fontSize: '0.85rem', marginTop: 8 }}>
                                🕒 发布于: {formatTime(p.created_at)}
                            </p>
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
                                <p className="meta" style={{ marginTop: 8 }}>
                                    大小: {(f.size / 1024 / 1024).toFixed(2)} MB
                                </p>
                                <p className="meta" style={{ color: '#b8a9ff', fontSize: '0.85rem' }}>
                                    🕒 上传于: {formatTime(f.created_at)}
                                </p>
                            </GlassCard>
                        </a>
                    ))}
                </div>
            </section>
        </>
    );
}