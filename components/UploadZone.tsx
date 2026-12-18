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

  const uploadOne = (file: File) =>
    new Promise<void>((resolve, reject) => {
      const token = localStorage.getItem('token');
      if (!token) {
        router.push('/login');
        reject(new Error('未登录'));
        return;
      }

      const form = new FormData();
      form.append('file', file);
      form.append('folder', folder || '根目录');
      form.append('display_name', displayName || file.name);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload');
      xhr.setRequestHeader('Authorization', 'Bearer ' + token);

      xhr.upload.onprogress = e => {
        if (e.lengthComputable) {
          setProgress(Math.round((e.loaded / e.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status === 200) resolve();
        else reject(new Error(xhr.responseText));
      };

      xhr.onerror = () => reject(new Error('网络错误'));
      xhr.send(form);
    });

  const uploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;

    setMessage('');
    let success = 0;

    for (let i = 0; i < files.length; i++) {
      setMessage(`正在上传 ${i + 1}/${files.length}：${files[i].name}`);
      try {
        await uploadOne(files[i]);
        success++;
      } catch (e: any) {
        setMessage(`❌ ${files[i].name} 上传失败：${e.message}`);
      }
    }

    setProgress(100);
    setMessage(`✅ 完成，成功 ${success}/${files.length}`);
    setDisplayName('');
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
          placeholder="文件夹，例如：壁纸 / 文档"
          value={folder}
          onChange={e => setFolder(e.target.value)}
          style={{ flex: 1, minWidth: 140, padding: '10px 14px', color: '#fff' }}
        />
        <input
          className="glass"
          placeholder="统一显示名称（单文件才有效，可不填）"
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
          if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files);
        }}
        onClick={handleClick}
        style={{ cursor: 'pointer' }}
      >
        <p style={{ fontSize: '1.2rem' }}>把文件拖到这里，或点击选择（支持多个）</p>
        <p className="meta" style={{ marginTop: 8 }}>⚠️ 上传需登录</p>

        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={e => {
            if (e.target.files?.length) uploadFiles(e.target.files);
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
