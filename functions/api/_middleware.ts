import { jwtVerify } from 'jose';

export const onRequest = async (context) => {
    const { request, env, next } = context;
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
        return new Response(null, {
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            },
        });
    }

    const protectedPaths = ['/api/posts', '/api/upload', '/api/admin', '/api/appeal'];

    // ⚠️ 核心修复：如果是 GET 请求，且不是 admin 接口，就直接放行！
    // 也就是：任何人（包括未登录的游客）都可以看文章、看文件、看公告。
    const isPublicGet = request.method === 'GET' && !url.pathname.startsWith('/api/admin');
    const needsAuth = protectedPaths.some(p => url.pathname.startsWith(p)) && !isPublicGet;

    if (needsAuth) {
        const authHeader = request.headers.get('Authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return new Response(JSON.stringify({ error: '未登录' }), { status: 401 });
        }

        const token = authHeader.split(' ')[1];
        try {
            const secret = new TextEncoder().encode(env.JWT_SECRET || 'my-super-secret-key-123');
            const { payload } = await jwtVerify(token, secret);

            const user = await env.DB.prepare('SELECT status, role, banned_until FROM users WHERE id = ?').bind(payload.id).first() as any;

            if (!user) return new Response(JSON.stringify({ error: '用户不存在' }), { status: 401 });

            if (user.status === 'banned') {
                if (user.banned_until > 0 && user.banned_until < Date.now()) {
                    await env.DB.prepare("UPDATE users SET status = 'active', banned_until = 0 WHERE id = ?").bind(payload.id).run();
                } else {
                    const untilStr = user.banned_until === 0 ? '永久' : new Date(user.banned_until).toLocaleString();
                    return new Response(JSON.stringify({ error: `账号已被封禁至：${untilStr}` }), { status: 403 });
                }
            }

            if (url.pathname.startsWith('/api/admin') && user.role !== 'admin') {
                return new Response(JSON.stringify({ error: '无管理员权限' }), { status: 403 });
            }
        } catch (e) {
            return new Response(JSON.stringify({ error: 'Token 无效或已过期' }), { status: 401 });
        }
    }

    const response = await next();
    const newResponse = new Response(response.body, response);
    newResponse.headers.set('Access-Control-Allow-Origin', '*');
    return newResponse;
};