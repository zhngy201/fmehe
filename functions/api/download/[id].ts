// 复用同一个签名函数
async function getB2Signature(accessKey: string, secretKey: string, method: string, url: string) {
    const urlObj = new URL(url);
    const host = urlObj.host;
    const path = urlObj.pathname;
    const region = "us-east-005";
    const service = "s3";

    const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = 'UNSIGNED-PAYLOAD';

    const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
    const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
    const canonicalRequest = `${method}\n${path}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;

    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(canonicalRequest));
    const canonicalRequestHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${canonicalRequestHash}`;

    async function hmac(key: ArrayBuffer | Uint8Array, data: string) {
        const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        return await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(data));
    }

    const kDate = await hmac(encoder.encode(`AWS4${secretKey}`), dateStamp);
    const kRegion = await hmac(kDate, region);
    const kService = await hmac(kRegion, service);
    const kSigning = await hmac(kService, 'aws4_request');
    const signatureBuffer = await hmac(kSigning, stringToSign);
    const signature = Array.from(new Uint8Array(signatureBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

    return {
        'x-amz-date': amzDate,
        'x-amz-content-sha256': payloadHash,
        'Authorization': `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
    };
}

export const onRequestGet = async ({ env, params }) => {
    const fileId = params.id;
    const file = await env.DB.prepare('SELECT name, r2_key, mime FROM files WHERE id = ?').bind(fileId).first() as any;
    if (!file) return new Response('文件不存在', { status: 404 });

    // ⚠️ 同样换成你 B2 最新的 Key
    const accessKey = "005e608303e241400000000003";
    const secretKey = "K005d6yYcBkfuGbvb94hWHKBu9pjVGo";
    const bucket = "fmehe-b2";
    const url = `https://s3.us-east-005.backblazeb2.com/${bucket}/${file.r2_key}`;

    try {
        const authHeaders = await getB2Signature(accessKey, secretKey, 'GET', url);

        const res = await fetch(url, {
            method: "GET",
            headers: authHeaders
        });

        if (!res.ok) throw new Error('B2 获取失败');

        return new Response(res.body, {
            headers: {
                'Content-Type': file.mime || 'application/octet-stream',
                'Content-Disposition': `attachment; filename="${encodeURIComponent(file.name)}"`,
            },
        });
    } catch (error: any) {
        return new Response(`下载失败: ${error.message}`, { status: 500 });
    }
};