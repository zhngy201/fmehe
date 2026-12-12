export const onRequestPost = async ({ env, request }) => {
    const { reason } = await request.json();
    const authHeader = request.headers.get('Authorization');
    // 简单解析 token 获取用户信息（实际生产应严格验证）
    const payload = JSON.parse(atob(authHeader.split(' ')[1].split('.')[1]));

    await env.DB.prepare('INSERT INTO appeals (user_id, username, reason) VALUES (?, ?, ?)').bind(payload.id, payload.username, reason).run();
    return Response.json({ ok: true });
};