export const onRequestGet = async ({ env }) => {
    try {
        const { results } = await env.DB.prepare(
            'SELECT id, username, role, status, banned_until, created_at FROM users ORDER BY created_at DESC'
        ).all();
        return Response.json(results);
    } catch (error: any) {
        // 如果查询报错，说明缺字段，给前端返回空数组并附带错误信息
        return Response.json({ error: '数据库查询失败，请检查是否添加了 banned_until 字段' });
    }
};

export const onRequestPost = async ({ env, request }) => {
    const { targetUserId, action, currentUserId, banDays } = await request.json();
    if (targetUserId === currentUserId) return new Response(JSON.stringify({ error: '不能对自己操作' }), { status: 400 });

    let query = '';
    let params: any[] = [targetUserId];

    if (action === 'ban') {
        query = "UPDATE users SET status = 'banned', banned_until = ? WHERE id = ?";
        const until = banDays === 0 ? 0 : Date.now() + banDays * 24 * 60 * 60 * 1000;
        params = [until, targetUserId];
    }
    if (action === 'unban') query = "UPDATE users SET status = 'active', banned_until = 0 WHERE id = ?";
    if (action === 'promote') query = "UPDATE users SET role = 'admin' WHERE id = ?";
    if (action === 'demote') query = "UPDATE users SET role = 'user' WHERE id = ?";
    if (action === 'delete') query = "DELETE FROM users WHERE id = ?";

    await env.DB.prepare(query).bind(...params).run();
    return Response.json({ ok: true });
};