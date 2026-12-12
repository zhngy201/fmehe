import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

export const onRequestPost = async ({ env, request }) => {
    const form = await request.formData();
    const file = form.get('file') as File;
    if (!file) return new Response('no file', { status: 400 });

    const key = `${Date.now()}-${file.name}`;

    // 直接把 S3 客户端写在接口里，避免跨目录报错
    const s3 = new S3Client({
        region: "auto",
        endpoint: env.S3_ENDPOINT,
        credentials: {
            accessKeyId: env.S3_ACCESS_KEY_ID,
            secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        },
        forcePathStyle: true,
    });

    try {
        await s3.send(new PutObjectCommand({
            Bucket: env.S3_BUCKET,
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