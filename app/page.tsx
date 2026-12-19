'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import GlassCard from '@/components/GlassCard';
import UploadZone from '@/components/UploadZone';

export default function Home() {
  const [posts, setPosts] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [currentFolder, setCurrentFolder] = useState('全部');
  const [keyword, setKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const [previewFile, setPreviewFile] = useState<any>(null);
  const [previewType, setPreviewType] = useState('other');
  const [textContent, setTextContent] = useState('');
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const loadPosts = async (q = '') => {
    setSearching(true);
    try {
      const url = q ? `/api/posts?q=${encodeURIComponent(q)}` : '/api/posts';
      const res = await fetch(url);
      const d = await res.json();
      if (Array.isArray(d)) setPosts(d);
    } catch {}
    setSearching(false);
  };

  useEffect(() => {
    loadPosts();

    fetch('/api/ann/history')
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d)) {
          setNotices(d.filter((x: any) => x.active === 1).slice(0, 5));
        }
      })
      .catch(() => {});

    fetch('/api/files')
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d)) {
          setFiles(d);
          setFolders(Array.from(new Set(d.map((x: any) => x.folder || '根目录'))));
        }
      })
      .catch(() => {});
  }, []);

  const fmt = (timeStr: any) => {
    if (!timeStr) return '刚刚';
    const str = String(timeStr).replace('T', ' ').replace('Z', '').slice(0, 19);
    const [dPart, tPart] = str.split(' ');
    if (!dPart) return str;
    const [y, m, d] = dPart.split('-').map(Number);
    const [hh, mm, ss] = (tPart || '00:00:00').split(':').map(Number);
    const utc = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0);
    const cst = new Date(utc + 8 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${cst.getUTCFullYear()}/${pad(cst.getUTCMonth() + 1)}/${pad(cst.getUTCDate())} ${pad(cst.getUTCHours())}:${pad(cst.getUTCMinutes())}`;
  };

  const getKind = (name: string) => {
    const ext = name.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
    if (['txt', 'md', 'json', 'js', 'ts', 'css', 'html', 'xml', 'csv'].includes(ext)) return 'text';
    return 'other';
  };

  const handlePreview = async (f: any) => {
    const name = f.display_name || f.name;
    const kind = getKind(name);
    setPreviewFile(f);
    setPreviewType(kind);
    setTextContent('');
    if (kind === 'text') {
      const res = await fetch(`/api/download?id=${f.id}`);
      setTextContent(res.ok ? await res.text() : '读取失败');
    }
  };

  const handleDownload = async (f: any) => {
    setDownloadingId(f.id);
    try {
      const res = await fetch(`/api/download?id=${f.id}`);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.display_name || f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      alert('下载失败');
    } finally {
      setDownloadingId(null);
    }
  };

  const kw = keyword.trim().toLowerCase();

  const visibleFiles =
    (currentFolder === '全部'
      ? files
      : files.filter(f => (f.folder || '根目录') === currentFolder)
    ).filter(f => {
      if (!kw) return true;
      return (f.display_name || f.name || '').toLowerCase().includes(kw);
    });

  return (
    <>
      <section className="hero">
        <h1>Glass Hub</h1>
        <p>液态玻璃 · 光影流转 · 资源随取</p>
      </section>

      <div className="glass" style={{ padding: 14, marginBottom: 30, display: 'flex', gap: 10 }}>
        <input
          className="glass"
          placeholder="搜索文章标题 / 正文 / 文件名"
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') loadPosts(keyword.trim());
          }}
          style={{ flex: 1, padding: '10px 14px', color: '#fff' }}
        />
        <button
          className="glass"
          onClick={() => loadPosts(keyword.trim())}
          style={{ padding: '10px 20px', cursor: 'pointer' }}
        >
          {searching ? '搜索中…' : '搜索'}
        </button>
      </div>

      {notices.length > 0 && (
        <div className="glass" style={{ padding: '12px 0', overflow: 'hidden', marginBottom: 36 }}>
          <div className="announcement-marquee">
            {notices.map((n: any) => (
              <span key={n.id} style={{ marginRight: 60, color: '#fff' }}>
                📢 {n.title ? `【${n.title}】` : ''}
                {n.content}
              </span>
            ))}
          </div>
        </div>
      )}

      <section id="resources">
        <h2>📄 最新文章</h2>
        <div className="grid">
          {posts.map((p: any) => (
            <Link key={p.id} href={`/post?id=${p.id}`}>
              <GlassCard>
                <h3>{p.title}</h3>
                <p className="meta" style={{ marginTop: 8, color: '#b8a9ff' }}>
                  🕒 {fmt(p.created_at)}
                </p>
              </GlassCard>
            </Link>
          ))}
        </div>
      </section>

      <div style={{ textAlign: 'center', marginBottom: 30 }}>
  <Link
    href="/download"
    className="glass"
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      padding: '12px 28px',
      borderRadius: 999,
      color: '#FFE8A3',
      fontWeight: 700,
      background: 'rgba(255, 216, 107, 0.12)',
      border: '1px solid rgba(255, 220, 140, 0.35)',
    }}
  >
    🎆 进入跨年软件下载页
  </Link>
</div>
      
      <section id="upload" style={{ marginTop: 60 }}>
        <h2>📦 上传文件</h2>
        <UploadZone />
      </section>

      <section id="files" style={{ marginTop: 60, paddingBottom: 80 }}>
        <h2>📁 资源库</h2>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
          <button className="glass" onClick={() => setCurrentFolder('全部')} style={{ padding: '6px 14px', borderRadius: 999 }}>
            全部
          </button>
          {folders.map(folder => (
            <button
              key={folder}
              className="glass"
              onClick={() => setCurrentFolder(folder)}
              style={{ padding: '6px 14px', borderRadius: 999 }}
            >
              📂 {folder}
            </button>
          ))}
        </div>

        <div className="grid">
          {visibleFiles.map((f: any) => (
            <GlassCard key={f.id}>
              <h3 style={{ color: '#7cc4ff' }}>📄 {f.display_name || f.name}</h3>
              <p className="meta">大小：{(f.size / 1024 / 1024).toFixed(2)} MB</p>
              <p className="meta">🕒 {fmt(f.created_at)}</p>
              <p className="meta">📂 {f.folder || '根目录'}</p>

              <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                <button className="glass" onClick={() => handlePreview(f)} style={{ padding: '6px 14px', borderRadius: 999 }}>
                  👁 查看
                </button>
                <button className="glass" onClick={() => handleDownload(f)} style={{ padding: '6px 14px', borderRadius: 999 }}>
                  {downloadingId === f.id ? '下载中…' : '⬇️ 下载'}
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      </section>

      {previewFile && (
        <div
          onClick={() => setPreviewFile(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999,
            background: 'rgba(5,8,25,.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="glass"
            style={{ width: 'min(920px,96vw)', maxHeight: '88vh', overflow: 'auto', padding: 22 }}
          >
            <h3 style={{ marginBottom: 14 }}>👁 {previewFile.display_name || previewFile.name}</h3>
            {previewType === 'image' && <img src={`/api/download?id=${previewFile.id}`} style={{ width: '100%' }} />}
            {previewType === 'video' && <video src={`/api/download?id=${previewFile.id}`} controls style={{ width: '100%' }} />}
            {previewType === 'text' && <pre style={{ whiteSpace: 'pre-wrap' }}>{textContent}</pre>}
            {previewType === 'other' && <p>该文件不支持在线预览，请下载查看。</p>}
          </div>
        </div>
      )}
    </>
  );
}
