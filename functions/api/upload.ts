async function getB2Signature(
  accessKey: string,
  secretKey: string,
  method: string,
  url: string
) {
  const urlObj = new URL(url);
  const host = urlObj.host;
  const path = urlObj.pathname;
  const region = 'us-east-005';
  const service = 's3';

  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = 'UNSIGNED-PAYLOAD';

  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = `${method}\n${path}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;

  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(canonicalRequest)
  );
  const canonicalRequestHash = Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${canonicalRequestHash}`;

  async function hmac(key: ArrayBuffer | Uint8Array, data: string) {
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      key,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    return await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(data));
  }

  const kDate = await hmac(encoder.encode(`AWS4${secretKey}`), dateStamp);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, service);
  const kSigning = await hmac(kService, 'aws4_request');
  const signatureBuffer = await hmac(kSigning, stringToSign);
  const signature = Array.from(new Uint8Array(signatureBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  return {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

export const onRequestPost = async ({ env, request, data }: any) => {
  try {
    const user = data?.user;
    if (!user) {
      return Response.json({ error: '未登录' }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get('file') as File | null;

    if (!file) {
      return Response.json({ error: '没有文件' }, { status: 400 });
    }

    const folder = String(form.get('folder') || '根目录');
    const displayName = String(form.get('display_name') || file.name);

    const key = `${Date.now()}-${file.name}`;

    const accessKey = '005e608303e241400000000003';
    const secretKey = 'K005d6yYcBkfuGbvb94hWHKBu9pjVGo';
    const bucket = 'fmehe-b2';
    const url = `https://s3.us-east-005.backblazeb2.com/${bucket}/${key}`;

    const authHeaders = await getB2Signature(
      accessKey,
      secretKey,
      'PUT',
      url
    );

    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        ...authHeaders,
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file.stream(),
    });

    if (!res.ok) {
      const text = await res.text();
      return Response.json(
        {
          error: `B2 报错: ${res.status}`,
          details: text.slice(0, 400),
        },
        { status: 500 }
      );
    }

    const insert = await env.DB.prepare(
      'INSERT INTO files (name, display_name, folder, r2_key, size, mime, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(
        file.name,
        displayName,
        folder,
        key,
        file.size,
        file.type || 'application/octet-stream',
        user.id
      )
      .run();

    return Response.json({
      ok: true,
      id: insert.meta.last_row_id,
      key,
      name: file.name,
      size: file.size,
    });
  } catch (e: any) {
    return Response.json(
      { error: '上传失败', details: e?.message || String(e) },
      { status: 500 }
    );
  }
};
