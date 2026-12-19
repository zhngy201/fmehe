import { jwtVerify } from 'jose';

export const onRequest = async (context) => {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  const pathname = url.pathname;
  const isAdminPath = pathname.startsWith('/api/admin');

  // 公开 GET：文章列表、文件列表、公告历史、软件列表
  const isPublicGet =
    request.method === 'GET' &&
    (pathname.startsWith('/api/posts') ||
      pathname.startsWith('/api/files') ||
      pathname.startsWith('/api/ann') ||
      pathname.startsWith('/api/apps'));

  // 需要登录，但普通用户也可以用的接口
  const userPaths = [
    '/api/posts',        // POST 发文章 / DELETE 删文章
    '/api/files',        // DELETE 删文件
    '/api/upload',       // 上传
    '/api/rename-file',  // 改文件名/文件夹
    '/api/appeal',       // 申诉
  ];

  const needsUserAuth =
    !isPublicGet &&
    !isAdminPath &&
    userPaths.some(p => pathname.startsWith(p));

  const needsAdminAuth = isAdminPath;

  if (needsUserAuth || needsAdminAuth) {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return Response.json({ error: '未登录' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];

    try {
      const secret = new TextEncoder().encode(
        env.JWT_SECRET || 'my-super-secret-key-123'
      );
      const { payload } = await jwtVerify(token, secret);

      const user: any = await env.DB.prepare(
        'SELECT status, role, banned_until FROM users WHERE id = ?'
      )
        .bind(payload.id)
        .first();

      if (!user) {
        return Response.json({ error: '用户不存在' }, { status: 401 });
      }

      if (user.status === 'banned') {
        if (user.banned_until > 0 && user.banned_until < Date.now()) {
          await env.DB.prepare(
            "UPDATE users SET status = 'active', banned_until = 0 WHERE id = ?"
          )
            .bind(payload.id)
            .run();
        } else {
          const untilStr =
            user.banned_until === 0
              ? '永久'
              : new Date(user.banned_until).toLocaleString();
          return Response.json(
            { error: `账号已被封禁至：${untilStr}` },
            { status: 403 }
          );
        }
      }

      if (needsAdminAuth && user.role !== 'admin') {
        return Response.json({ error: '无管理员权限' }, { status: 403 });
      }
    } catch {
      return Response.json({ error: 'Token 无效或已过期' }, { status: 401 });
    }
  }

  const response = await next();
  const newResponse = new Response(response.body, response);
  newResponse.headers.set('Access-Control-Allow-Origin', '*');
  return newResponse;
};
