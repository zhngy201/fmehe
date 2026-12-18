'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import GlassCard from '@/components/GlassCard';
import UploadZone from '@/components/UploadZone';'use client';
import { useEffect, useState } from 'react';
import GlassCard from '@/components/GlassCard';
import UploadZone from '@/components/UploadZone';

export default function Home() {
  const [posts, setPosts] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [notice, setNotice] = useState<any>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [previewFile, setPreviewFile] = useState<any | null>(null);
  const [previewType, setPreviewType] = useState<'image' | 'video' | 'text' | 'other'>('other');
  const [textContent, setTextContent] = useState('');

  useEffect(() => {
    fetch('/api/posts').then(r => r.json()).then(d => { if (Array.isArray(d)) setPosts(d); }).catch(() => {});
    fetch('/api/files').then(r => r.json()).then(d => { if (Array.isArray(d)) setFiles(d); }).catch(() => {});
    fetch('/api/announcement').then(r => r.json()).then(d => { if (d && d.content) setNotice(d); }).catch(() => {});
  }, []);

  const formatTime = (timeStr: any) => {
    if (!timeStr) return '刚刚';
    const str = String(timeStr).replace('T', ' ').replace('Z', '');
    const match = str.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ ](\d{1,2}):(\d{1,2})/);
    return match ? `${match[1]}/${match[2]}/${match[3]} ${match[4]}:${match[5]}` : str;
  };

  const getKind = (name: string): 'image' | 'video' | 'text' | 'other' => {
    const ext = name.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
    if (['txt', 'md', 'json', 'js', 'ts', 'css', 'html', 'xml', 'csv'].includes(ext)) return 'text';
    return 'other';
  };

  // 下载：当前页 Blob 保存，不跳转
  const handleDownload = async (f: any) => {
    try {
      setDownloadingId(f.id);
      const res = await fetch(`/api/download?id=${f.id}`);
      if (!res.ok) throw new Error('下载失败');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      alert('下载失败，请检查文件是否还在 B2 中');
    } finally {
      setDownloadingId(null);
    }
  };

  // 查看：页面内弹层
  const handlePreview = async (f: any) => {
    const kind = getKind(f.name);
    setPreviewFile(f);
    setPreviewType(kind);
    setTextContent('');

    if (kind === 'text') {
      try {
        const res = await fetch(`/api/download?id=${f.id}`);
        if (res.ok) setTextContent(await res.text());
        else setTextContent('读取失败');
      } catch {
        setTextContent('读取失败');
      }
    }
  };

  const closePreview = () => {
    setPreviewFile(null);
    setTextContent('');
  };

  return (
    <>
      <section className="hero">
        <h1>Glass Hub</h1>
        <p>液态玻璃 · 光影流转 · 资源随取</p>
      </section>

      {notice && (
        <div className="glass" style={{ padding: '16px 24px', marginBottom: 40, borderLeft: '4px solid #7cc4ff', background: 'rgba(124, 196, 255, 0.1)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <h3 style={{ color: '#7cc4ff', margin: 0 }}>📢 系统公告</h3>
            <span style={{ fontSize: '0.85rem', color: '#b8a9ff' }}>发布于: {formatTime(notice.created_at)}</span>
          </div>
          <p style={{ color: '#fff', lineHeight: 1.5 }}>{notice.content}</p>
        </div>
      )}

      <section id="resources">
        <h2 style={{ marginBottom: 8 }}>📄 最新文章</h2>
        <div className="grid">
          {posts.map((p: any) => (
            <GlassCard key={p.id}>
              <h3>{p.title}</h3>
              <p className="meta" style={{ color: '#b8a9ff', fontSize: '0.85rem', marginTop: 8 }}>
                🕒 {formatTime(p.created_at)}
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
            <GlassCard key={f.id}>
              <h3 style={{ wordBreak: 'break-all', color: '#7cc4ff' }}>📄 {f.name}</h3>
              <p className="meta" style={{ marginTop: 8 }}>大小: {(f.size / 1024 / 1024).toFixed(2)} MB</p>
              <p className="meta" style={{ color: '#b8a9ff', fontSize: '0.85rem' }}>
                🕒 {formatTime(f.created_at)}
              </p>

              <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handlePreview(f)}
                  className="glass"
                  style={{ padding: '6px 14px', borderRadius: 999, fontSize: '0.85rem', color: '#7cc4ff', cursor: 'pointer' }}
                >
                  👁 查看
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload(f)}
                  disabled={downloadingId === f.id}
                  className="glass"
                  style={{ padding: '6px 14px', borderRadius: 999, fontSize: '0.85rem', color: '#fff', cursor: 'pointer', opacity: downloadingId === f.id ? 0.6 : 1 }}
                >
                  {downloadingId === f.id ? '下载中…' : '⬇️ 下载'}
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      </section>

      {previewFile && (
        <div
          onClick={closePreview}
          style={{
            position: 'fixed', inset: 0, zIndex: 999,
            background: 'rgba(5, 8, 25, 0.82)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="glass"
            style={{
              width: 'min(920px, 96vw)',
              maxHeight: '88vh',
              overflow: 'auto',
              padding: 22,
              position: 'relative',
              borderRadius: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <h3 style={{ margin: 0, wordBreak: 'break-all', color: '#7cc4ff' }}>👁 {previewFile.name}</h3>
              <button
                type="button"
                onClick={closePreview}
                style={{
                  background: 'rgba(255,255,255,0.12)', border: 'none', color: '#fff',
                  width: 34, height: 34, borderRadius: '50%', cursor: 'pointer', fontSize: '1rem',
                }}
              >
                ✕
              </button>
            </div>

            {previewType === 'image' && (
              <img
                src={`/api/download?id=${previewFile.id}`}
                alt={previewFile.name}
                style={{ width: '100%', borderRadius: 14, display: 'block' }}
              />
            )}

            {previewType === 'video' && (
              <video
                src={`/api/download?id=${previewFile.id}`}
                controls
                style={{ width: '100%', borderRadius: 14, display: 'block', maxHeight: '70vh', background: '#000' }}
              />
            )}

            {previewType === 'text' && (
              <pre
                style={{
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  background: 'rgba(0,0,0,0.35)',
                  padding: 16,
                  borderRadius: 14,
                  color: '#E8ECFF',
                  maxHeight: '64vh',
                  overflow: 'auto',
                  fontSize: '0.9rem',
                  lineHeight: 1.7,
                }}
              >
                {textContent || '读取中…'}
              </pre>
            )}

            {previewType === 'other' && (
              <div style={{ padding: 28, textAlign: 'center', opacity: 0.85, lineHeight: 1.8 }}>
                该文件类型不支持在线预览，请直接下载查看。
                <div style={{ marginTop: 16 }}>
                  <button
                    type="button"
                    className="glass"
                    onClick={() => handleDownload(previewFile)}
                    style={{ padding: '10px 24px', borderRadius: 999, color: '#fff', cursor: 'pointer' }}
                  >
                    ⬇️ 立即下载
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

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

    const formatTime = (timeStr: any) => {
        if (!timeStr) return '刚刚';
        const str = String(timeStr).replace('T', ' ').replace('Z', '');
        const match = str.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ ](\d{1,2}):(\d{1,2})/);
        return match
            ? `${match[1]}/${match[2]}/${match[3]} ${match[4]}:${match[5]}`
            : str;
    };

    return (
        <>
            <section className="hero">
                <h1>Glass Hub</h1>
                <p>液态玻璃 · 光影流转 · 资源随取</p>
            </section>

            {notice && (
                <div
                    className="glass"
                    style={{
                        padding: '16px 24px',
                        marginBottom: 40,
                        borderLeft: '4px solid #7cc4ff',
                        background: 'rgba(124, 196, 255, 0.1)',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 8,
                        }}
                    >
                        <h3 style={{ color: '#7cc4ff', margin: 0 }}>📢 系统公告</h3>
                        <span style={{ fontSize: '0.85rem', color: '#b8a9ff' }}>
                            发布于: {formatTime(notice.created_at)}
                        </span>
                    </div>
                    <p style={{ color: '#fff', fontSize: '1rem', lineHeight: 1.5 }}>
                        {notice.content}
                    </p>
                </div>
            )}

            <section id="resources">
                <h2 style={{ marginBottom: 8 }}>📄 最新文章</h2>
                <div className="grid">
                    {posts.map((p: any) => (
                        <GlassCard key={p.id}>
                            <h3>{p.title}</h3>
                            <p
                                className="meta"
                                style={{ color: '#b8a9ff', fontSize: '0.85rem', marginTop: 8 }}
                            >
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
                        <GlassCard key={f.id}>
                            <h3 style={{ wordBreak: 'break-all', color: '#7cc4ff' }}>
                                📄 {f.name}
                            </h3>
                            <p className="meta" style={{ marginTop: 8 }}>
                                大小: {(f.size / 1024 / 1024).toFixed(2)} MB
                            </p>
                            <p
                                className="meta"
                                style={{ color: '#b8a9ff', fontSize: '0.85rem' }}
                            >
                                🕒 上传于: {formatTime(f.created_at)}
                            </p>

                            <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                                <a
                                    href={`/api/download?id=${f.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="glass"
                                    style={{
                                        padding: '6px 14px',
                                        borderRadius: 999,
                                        fontSize: '0.85rem',
                                        color: '#7cc4ff',
                                    }}
                                >
                                    👁 查看
                                </a>

                                <a
                                    href={`/api/download?id=${f.id}&download=1`}
                                    className="glass"
                                    style={{
                                        padding: '6px 14px',
                                        borderRadius: 999,
                                        fontSize: '0.85rem',
                                        color: '#fff',
                                    }}
                                >
                                    ⬇️ 下载
                                </a>
                            </div>
                        </GlassCard>
                    ))}
                </div>
            </section>
        </>
    );
}
