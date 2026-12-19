import { SignJWT } from 'jose';

export const onRequestPost = async ({ env, request }: any) => {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return Response.json({ error: '请输入账号和密码' }, { status: 400 });
    }

    const user: any = await env.DB.prepare(
      'SELECT id, username, password_hash, role, status, banned_until FROM users WHERE username = ?'
    )
      .bind(username)
      .first();

    if (!user || user.password_hash !== password) {
      return Response.json({ error: '用户名或密码错误' }, { status: 401 });
    }

    if (user.status === 'banned') {
      if (user.banned_until > 0 && user.banned_until < Date.now()) {
        await env.DB.prepare(
          "UPDATE users SET status = 'active', banned_until = 0 WHERE id = ?"
        )
          .bind(user.id)
          .run();
      } else {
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

    const secret = new TextEncoder().encode(
      env.JWT_SECRET || 'my-super-secret-key-123'
    );

    const token = await new SignJWT({
      id: user.id,
      username: user.username,
      role: user.role,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(secret);

    return Response.json({
      token,
      username: user.username,
      role: user.role,
    });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};
