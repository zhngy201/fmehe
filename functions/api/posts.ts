export const onRequestPost = async ({ env, request }) => {
    const { title, content, cover } = await request.json();
    if (!title || !content) return new Response('title & content required', { status: 400 });

    // 查重：如果标题和内容完全一样，就拒绝
    const exist = await env.DB.prepare('SELECT id FROM posts WHERE title = ? AND content = ?').bind(title, content).first();
    if (exist) return new Response(JSON.stringify({ error: '请勿重复发布相同文章' }), { status: 400 });

    await env.DB.prepare('INSERT INTO posts (title, content, cover) VALUES (?, ?, ?)').bind(title, content, cover || null).run();
    return Response.json({ ok: true });
};