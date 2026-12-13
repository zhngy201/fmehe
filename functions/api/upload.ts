import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

export const onRequestPost = async ({ env, request }) => {
    const form = await request.formData();
    const file = form.get('file') as File;
    if (!file) return new Response('no file', { status: 400 });

    const key = `${Date.now()}-${file.name}`;

    // ⚠️ 核心：直接把你后台看到的真实数据写死在这里！
    const s3 = new S3Client({
        region: "auto",
        endpoint: "https://s3.us-east-005.backblazeb2.com", // 强塞 Endpoint
        credentials: {
            accessKeyId: "005e608303e241400000000002", // 强塞 Key ID
            secretAccessKey: "K005oRIPlmgdFGNoXHsYcdixrNUwFVk", // 强塞 App Key
        },
        forcePathStyle: true,
    });

    try {
        await s3.send(new PutObjectCommand({
            Bucket: "fmehe-b2", // 强塞 桶名
            Key: key,
            Body: file.stream(),
            ContentType: file.type,
        }));

        await env.DB.prepare(
            'INSERT INTO files (name, r2_key, size, mime) VALUES (?, ?, ?, ?)'
        ).bind(file.name, key, file.size, file.type).run();

        return Response.json({ ok: true, key, name: file.name, size: file.size });
    } catch (error: any) {
        return new Response(JSON.stringify({ error: "上传 B2 失败", details: error.message }), { status: 500 });
    }
};