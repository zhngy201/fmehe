import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

// ⚠️ 补丁：给 Cloudflare 环境强行塞一个极简的 DOMParser，防止 SDK 崩溃
if (typeof globalThis.DOMParser === 'undefined') {
    (globalThis as any).DOMParser = class {
        parseFromString() {
            return { documentElement: { textContent: '' } };
        }
    };
}

export const onRequestPost = async ({ env, request }) => {
    const form = await request.formData();
    const file = form.get('file') as File;
    if (!file) return new Response('no file', { status: 400 });

    const key = `${Date.now()}-${file.name}`;

    const s3 = new S3Client({
        region: "auto",
        endpoint: "https://s3.us-east-005.backblazeb2.com",
        credentials: {
            accessKeyId: "005e608303e241400000000002",
            secretAccessKey: "K005oRIPlmgdFGNoXHsYcdixrNUwFVk",
        },
        forcePathStyle: true,
    });

    try {
        await s3.send(new PutObjectCommand({
            Bucket: "fmehe-b2",
            Key: key,
            Body: file.stream(),
            ContentType: file.type,
        }));

        await env.DB.prepare(
            'INSERT INTO files (name, r2_key, size, mime) VALUES (?, ?, ?, ?)'
        ).bind(file.name, key, file.size, file.type).run();

        return Response.json({ ok: true, key, name: file.name, size: file.size });
    } catch (error: any) {
        // 打印一下真正的报错信息，方便排查
        console.error("B2 Error:", error);
        return new Response(JSON.stringify({ error: "上传 B2 失败", details: error.message }), { status: 500 });
    }
};