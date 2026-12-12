export const onRequestPost = async ({ env, request }) => {
    try {
        const { username, password } = await request.json();
        if (!username || !password) {
            return new Response(JSON.stringify({ error: '账号和密码不能为空' }), { status: 400 });
        }
        if (password.length < 6) {
            return new Response(JSON.stringify({ error: '密码至少需要6位' }), { status: 400 });
        }

        // 检查用户是否已存在
        const existingUser = await env.DB.prepare(
            'SELECT id FROM users WHERE username = ?'
        ).bind(username).first();

        if (existingUser) {
            return new Response(JSON.stringify({ error: '该账号已被注册' }), { status: 400 });
        }

        // 插入新用户，角色默认为 'user'
        await env.DB.prepare(
            'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)'
        ).bind(username, password, 'user').run();

        return Response.json({ ok: true, message: '注册成功' });
    } catch (error) {
        return new Response(JSON.stringify({ error: '服务器错误' }), { status: 500 });
    }
};