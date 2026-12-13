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

    // ⚠️ 暴力解析时间
    const formatTime = (timeStr: any) => {
        // 如果后端压根没传字段
        if (!timeStr) return '刚刚';

        // 把时间转成字符串，如果带 T 就换回空格
        let str = String(timeStr).replace('T', ' ').replace('Z', '');

        // 暴力提取：抓取 "年-月-日 时:分:秒" 的数字组合
        const match = str.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ ](\d{1,2}):(\d{1,2})/);

        if (match) {
            return `${match[1]}/${match[2]}/${match[3]} ${match[4]}:${match[5]}`;
        }

        // 如果连上面的都匹配不到，说明格式彻底废了，直接显示原始字符串
        return str;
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