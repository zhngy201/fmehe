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

    // 需要登录才能访问的接口
    const protectedPaths = ['/api/posts', '/api/upload', '/api/admin'];
    const needsAuth = protectedPaths.some(p => url.pathname.startsWith(p)) && request.method !== 'GET';

    if (needsAuth) {
        const authHeader = request.headers.get('Authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return new Response(JSON.stringify({ error: '未登录' }), { status: 401 });
        }

        const token = authHeader.split(' ')[1];
        try {
            const secret = new TextEncoder().encode(env.JWT_SECRET || 'my-super-secret-key-123');
            const { payload } = await jwtVerify(token, secret);

            // 去数据库查一下这个人是不是被封禁了
            const user = await env.DB.prepare('SELECT status, role FROM users WHERE id = ?').bind(payload.id).first();

            if (!user || user.status === 'banned') {
                return new Response(JSON.stringify({ error: '账号已被封禁，请联系管理员' }), { status: 403 });
            }

            // 如果是 /api/admin 开头的接口，必须是管理员
            if (url.pathname.startsWith('/api/admin') && user.role !== 'admin') {
                return new Response(JSON.stringify({ error: '无管理员权限' }), { status: 403 });
            }

        } catch (e) {
            return new Response(JSON.stringify({ error: 'Token 无效' }), { status: 401 });
        }
    }

    const response = await next();
    const newResponse = new Response(response.body, response);
    newResponse.headers.set('Access-Control-Allow-Origin', '*');
    return newResponse;
};