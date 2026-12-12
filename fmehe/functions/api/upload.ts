import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getS3Client } from "../../lib/s3";

export const onRequestPost = async ({ env, request }) => {
    const form = await request.formData();
    const file = form.get('file') as File;
    if (!file) return new Response('no file', { status: 400 });

    const key = `${Date.now()}-${file.name}`;
    const s3 = getS3Client(env);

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
        return new Response(JSON.stringify({ error: "ÉÏ´« B2 Ê§°Ü", details: error.message }), { status: 500 });
    }
};