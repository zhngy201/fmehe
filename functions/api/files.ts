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

export const onRequestGet = async ({ env, request }) => {
  try {
    const urlObj = new URL(request.url);
    const folder = urlObj.searchParams.get('folder');

    let sql =
      'SELECT id, name, display_name, folder, size, mime, user_id, created_at FROM files';
    const params: any[] = [];

    if (folder) {
      sql += ' WHERE folder = ?';
      params.push(folder);
    }

    sql += ' ORDER BY created_at DESC';

    const { results } = await env.DB.prepare(sql).bind(...params).all();
    return Response.json(results || []);
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};

export const onRequestDelete = async ({ env, request, data }: any) => {
  try {
    const user = data?.user;
    if (!user) return Response.json({ error: '未登录' }, { status: 401 });

    const urlObj = new URL(request.url);
    let id = urlObj.searchParams.get('id');

    if (!id) {
      const body = await request.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) return Response.json({ error: '缺少文件 ID' }, { status: 400 });

    const file: any = await env.DB.prepare(
      'SELECT r2_key, user_id FROM files WHERE id = ?'
    )
      .bind(id)
      .first();

    if (!file) return Response.json({ error: '文件不存在' }, { status: 404 });

    const isAdmin = user.role === 'admin';
    const isOwner = file.user_id === user.id;

    if (!isAdmin && !isOwner) {
      return Response.json({ error: '只能删除自己的文件' }, { status: 403 });
    }

    const accessKey = '005e608303e241400000000003';
    const secretKey = 'K005d6yYcBkfuGbvb94hWHKBu9pjVGo';
    const bucket = 'fmehe-b2';
    const endpoint = 'https://s3.us-east-005.backblazeb2.com';

    const safeKey = file.r2_key
      .split('/')
      .map((seg: string) => encodeURIComponent(seg))
      .join('/');

    const b2Url = `${endpoint}/${bucket}/${safeKey}`;

    try {
      const headers = await getB2Signature(
        accessKey,
        secretKey,
        'DELETE',
        b2Url
      );
      await fetch(b2Url, { method: 'DELETE', headers });
    } catch {
      // B2 删除失败也继续删数据库
    }

    await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(id).run();
    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};
