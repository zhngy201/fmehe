import { AwsClient } from "aws4fetch";

export const onRequestPost = async ({ env, request }) => {
    const form = await request.formData();
    const file = form.get('file') as File;
    if (!file) return new Response('no file', { status: 400 });

    const key = `${Date.now()}-${file.name}`;

    // ⚠️ 你最新生成的 Key ID 和 App Key 直接贴在这里（不要有空格）
    const aws = new AwsClient({
        accessKeyId: "005e608303e24140000000003",
        secretAccessKey: "K005d6yYcBkfuGbvb94hWHKBu9pjVGo",
        service: "s3",
        region: "auto",
    });

    // ⚠️ 下面这行改成你 B2 后台看到的 URL，不要带斜杠
    const endpoint = "https://s3.us-east-005.backblazeb2.com";
    const bucket = "fmehe-b2";
    const url = new URL(`${endpoint}/${bucket}/${key}`);

    try {
        const res = await aws.fetch(url.toString(), {
            method: "PUT",
            body: file,
            headers: { "Content-Type": file.type },
        });

        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`B2 拒绝: ${res.status} - ${errText}`);
        }

        await env.DB.prepare(
            'INSERT INTO files (name, r2_key, size, mime) VALUES (?, ?, ?, ?)'
        ).bind(file.name, key, file.size, file.type).run();

        return Response.json({ ok: true, key, name: file.name, size: file.size });
    } catch (error: any) {
        return new Response(JSON.stringify({ error: "上传失败", details: error.message }), { status: 500 });
    }
};