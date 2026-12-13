export const onRequestGet = async ({ env, params }) => {
    const fileId = params.id;

    // 1. 查库
    const file = await env.DB.prepare('SELECT name, r2_key, mime FROM files WHERE id = ?').bind(fileId).first() as any;
    if (!file) return new Response('文件不存在', { status: 404 });

    // 2. 请求 B2 的私有数据
    const aws = new (await import('aws4fetch')).AwsClient({
        accessKeyId: "你最新生成的keyID",
        secretAccessKey: "你最新生成的applicationKey",
        service: "s3",
        region: "auto",
    });

    const endpoint = "https://s3.us-east-005.backblazeb2.com";
    const bucket = "fmehe-b2";
    const url = new URL(`${endpoint}/${bucket}/${file.r2_key}`);

    // 3. 拉取文件流并转发给浏览器
    try {
        const b2Res = await aws.fetch(url.toString());
        if (!b2Res.ok) throw new Error('B2 拉取失败');

        return new Response(b2Res.body, {
            headers: {
                'Content-Type': file.mime || 'application/octet-stream',
                // 告诉浏览器这是下载文件，并带上真实文件名
                'Content-Disposition': `attachment; filename="${encodeURIComponent(file.name)}"`,
            },
        });
    } catch (error) {
        return new Response('下载失败，文件可能已被删除', { status: 500 });
    }
};