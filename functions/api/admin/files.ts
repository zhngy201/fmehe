import { AwsClient } from "aws4fetch";

export const onRequestDelete = async ({ env, request }) => {
    const { id } = await request.json();
    if (!id) return new Response('Missing ID', { status: 400 });

    // 1. 查文件信息
    const file = await env.DB.prepare('SELECT r2_key FROM files WHERE id = ?').bind(id).first() as any;
    if (!file) return new Response('文件不存在', { status: 404 });

    // 2. 使用 aws4fetch 删除 B2 云端大文件
    const aws = new AwsClient({
        accessKeyId: "005e608303e241400000000002",
        secretAccessKey: "K005oRIPlmgdFGNoXHsYcdixrNUwFVk",
        service: "s3",
        region: "auto",
    });

    const endpoint = "https://s3.us-east-005.backblazeb2.com";
    const bucket = "fmehe-b2";
    const url = new URL(`${endpoint}/${bucket}/${file.r2_key}`);

    try {
        const res = await aws.fetch(url.toString(), { method: "DELETE" });
        // 如果 B2 报错但文件确实不存在了，也放行
        if (!res.ok && res.status !== 404) {
            console.error("B2 删除失败:", await res.text());
        }
    } catch (e) {
        console.error("B2 请求异常", e);
    }

    // 3. 删除数据库记录
    await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(id).run();
    return Response.json({ ok: true });
};