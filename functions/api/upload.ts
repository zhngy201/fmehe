import { AwsClient } from "aws4fetch";

export const onRequestPost = async ({ env, request }) => {
    const form = await request.formData();
    const file = form.get('file') as File;
    if (!file) return new Response('no file', { status: 400 });

    const key = `${Date.now()}-${file.name}`;

    // 这里的值就是你写在环境变量里的
    const aws = new AwsClient({
        accessKeyId: "005e608303e241400000000002",
        secretAccessKey: "K005oRIPlmgdFGNoXHsYcdixrNUwFVk",
        service: "s3",
        region: "auto",
    });

    const endpoint = "https://s3.us-east-005.backblazeb2.com";
    const bucket = "fmehe-b2";

    // 拼接 B2 的直传 URL (Path-Style)
    const url = new URL(`${endpoint}/${bucket}/${key}`);

    try {
        // 直接将文件流 PUT 给 B2
        const res = await aws.fetch(url.toString(), {
            method: "PUT",
            body: file,
            headers: { "Content-Type": file.type },
        });

        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`B2 拒绝: ${res.status} - ${errText}`);
        }

        // 写入 D1 数据库
        await env.DB.prepare(
            'INSERT INTO files (name, r2_key, size, mime) VALUES (?, ?, ?, ?)'
        ).bind(file.name, key, file.size, file.type).run();

        return Response.json({ ok: true, key, name: file.name, size: file.size });
    } catch (error: any) {
        return new Response(JSON.stringify({ error: "上传失败", details: error.message }), { status: 500 });
    }
};