'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UploadZone() {
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [folder, setFolder] = useState('根目录');
  const [displayName, setDisplayName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const upload = async (file: File) => {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/login'); return; }

    setProgress(0);
    setMessage('上传中…');

    const form = new FormData();
    form.append('file', file);
    form.append('folder', folder || '根目录');
    form.append('display_name', displayName || file.name);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);

    xhr.upload.onprogress = e => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status === 200) {
        setMessage('✅ 上传成功！');
        setProgress(100);
        setDisplayName('');
      } else {
        setMessage('❌ 上传失败：' + xhr.responseText);
      }
    };

    xhr.onerror = () => setMessage('❌ 网络错误');
    xhr.send(form);
  };

  const handleClick = () => {
    const token = localStorage.getItem('token');
    if (!token) router.push('/login');
    else inputRef.current?.click();
  };

  return (
    <div className="glass" style={{ padding: 20 }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <input
          className="glass"
          placeholder="文件夹，如：壁纸 / 文档"
          value={folder}
          onChange={e => setFolder(e.target.value)}
          style={{ flex: 1, minWidth: 140, padding: '10px 14px', color: '#fff' }}
        />
        <input
          className="glass"
          placeholder="显示名称（可选）"
          value={displayName}
          onChange={e => setDisplayName(e.target.value)}
          style={{ flex: 1, minWidth: 140, padding: '10px 14px', color: '#fff' }}
        />
      </div>

      <div
        className={'upload-zone ' + (dragging ? 'dragover' : '')}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) upload(file);
        }}
        onClick={handleClick}
        style={{ cursor: 'pointer' }}
      >
        <p style={{ fontSize: '1.2rem' }}>把文件拖到这里，或点击选择</p>
        <p className="meta" style={{ marginTop: 8 }}>⚠️ 上传需登录</p>
        <input
          ref={inputRef}
          type="file"
          hidden
          onChange={e => {
            const file = e.target.files?.[0];
            if (file) upload(file);
          }}
        />
        {progress > 0 && (
          <div className="progress-track">
            <div className="progress-bar" style={{ width: progress + '%' }} />
          </div>
        )}
        {message && <p style={{ marginTop: 12 }}>{message}</p>}
      </div>
    </div>
  );
}
