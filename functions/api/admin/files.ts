import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3";

export const onRequestDelete = async ({ env, request }) => {
    const { id } = await request.json();
    if (!id) return new Response('Missing ID', { status: 400 });

    // 1. 查文件信息
    const file = await env.DB.prepare('SELECT r2_key FROM files WHERE id = ?').bind(id).first() as any;
    if (!file) return new Response('文件不存在', { status: 404 });

    // 2. 删除 B2 云端大文件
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
        await s3.send(new DeleteObjectCommand({
            Bucket: env.S3_BUCKET,
            Key: file.r2_key,
        }));
    } catch (e) {
        console.error("B2删除失败，可能文件已不在", e);
    }

    // 3. 删除数据库记录
    await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(id).run();
    return Response.json({ ok: true });
};