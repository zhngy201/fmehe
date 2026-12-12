export const onRequestGet = async ({ env }) => {
    // 获取所有用户列表（不返回密码）
    const { results } = await env.DB.prepare(
        'SELECT id, username, role, status, created_at FROM users ORDER BY created_at DESC'
    ).all();
    return Response.json(results);
};

export const onRequestPost = async ({ env, request }) => {
    const { targetUserId, action, currentUserId } = await request.json();

    if (targetUserId === currentUserId) {
        return new Response(JSON.stringify({ error: '不能对自己进行此操作' }), { status: 400 });
    }

    let query = '';
    if (action === 'ban') query = "UPDATE users SET status = 'banned' WHERE id = ?";
    if (action === 'unban') query = "UPDATE users SET status = 'active' WHERE id = ?";
    if (action === 'promote') query = "UPDATE users SET role = 'admin' WHERE id = ?";
    if (action === 'demote') query = "UPDATE users SET role = 'user' WHERE id = ?";
    if (action === 'delete') query = "DELETE FROM users WHERE id = ?";

    if (!query) return new Response('Invalid action', { status: 400 });

    await env.DB.prepare(query).bind(targetUserId).run();
    return Response.json({ ok: true });
};