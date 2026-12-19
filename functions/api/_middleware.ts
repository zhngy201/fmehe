import { jwtVerify } from 'jose';

export const onRequest = async (context) => {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const pathname = url.pathname;

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  const isPublicGet =
    request.method === 'GET' &&
    (pathname.startsWith('/api/posts') ||
      pathname.startsWith('/api/files') ||
      pathname.startsWith('/api/ann') ||
      pathname.startsWith('/api/apps'));

  const needsAuth =
    !isPublicGet &&
    (pathname.startsWith('/api/posts') ||
      pathname.startsWith('/api/files') ||
      pathname.startsWith('/api/upload') ||
      pathname.startsWith('/api/rename-file') ||
      pathname.startsWith('/api/appeal') ||
      pathname.startsWith('/api/admin'));

  if (needsAuth) {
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
        'SELECT id, username, status, role, banned_until FROM users WHERE id = ?'
      )
        .bind(payload.id)
        .first();

      if (!user) {
        return Response.json({ error: '用户不存在' }, { status: 401 });
      }

      // 被封禁逻辑：申诉接口放行，其他接口拦截
      if (user.status === 'banned') {
        if (user.banned_until > 0 && user.banned_until < Date.now()) {
          await env.DB.prepare(
            "UPDATE users SET status = 'active', banned_until = 0 WHERE id = ?"
          )
            .bind(user.id)
            .run();
        } else if (!pathname.startsWith('/api/appeal')) {
          const untilStr =
            user.banned_until === 0
              ? '永久'
              : new Date(user.banned_until).toLocaleString('zh-CN', {
                  timeZone: 'Asia/Shanghai',
                });

          return Response.json(
            {
              error: `账号已被封禁至：${untilStr}`,
              banned: true,
              banned_until: user.banned_until || 0,
            },
            { status: 403 }
          );
        }
      }

      context.data.user = {
        id: user.id,
        username: user.username,
        role: user.role,
      };

      if (pathname.startsWith('/api/admin') && user.role !== 'admin') {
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
