import { jwtVerify } from 'jose';

export const onRequest = async (context) => {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if (request.method === 'OPTIONS') return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' } });

  const protectedPaths = ['/api/posts', '/api/upload'];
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
      if (payload.role !== 'admin') return new Response(JSON.stringify({ error: '无权限' }), { status: 403 });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'Token 无效' }), { status: 401 });
    }
  }

  const response = await next();
  const newResponse = new Response(response.body, response);
  newResponse.headers.set('Access-Control-Allow-Origin', '*');
  return newResponse;
};