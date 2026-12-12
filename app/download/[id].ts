import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";

export const onRequestGet = async ({ env, params }) => {
    const fileId = params.id;

    // 1. 去数据库查文件的真实存储路径
    const file = await env.DB.prepare('SELECT name, r2_key, mime FROM files WHERE id = ?').bind(fileId).first() as any;
    if (!file) return new Response('文件不存在', { status: 404 });

    // 2. 连接 B2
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
        // 3. 从 B2 拉取文件流
        const response = await s3.send(new GetObjectCommand({
            Bucket: env.S3_BUCKET,
            Key: file.r2_key,
        }));

        // 4. 返回给浏览器触发下载
        return new Response(response.Body as ReadableStream, {
            headers: {
                'Content-Type': file.mime || 'application/octet-stream',
                // 告诉浏览器这是下载，并附带真实文件名
                'Content-Disposition': `attachment; filename="${encodeURIComponent(file.name)}"`,
            },
        });
    } catch (error) {
        return new Response('下载失败，文件可能已被删除', { status: 500 });
    }
};