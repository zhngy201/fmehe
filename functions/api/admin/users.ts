export const onRequestGet = async ({ env }: any) => {
  try {
    const { results } = await env.DB.prepare(
      'SELECT id, username, role, status, banned_until, created_at FROM users ORDER BY id DESC'
    ).all();

    return Response.json(results || []);
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};

export const onRequestPost = async ({ env, request }: any) => {
  try {
    const { targetUserId, action, currentUserId, banDays } =
      await request.json();

    if (!targetUserId || !action) {
      return Response.json({ error: '缺少参数' }, { status: 400 });
    }

    if (targetUserId === currentUserId) {
      return Response.json({ error: '不能对自己执行此操作' }, { status: 400 });
    }

    if (action === 'ban') {
      let until = 0;
      const days = Number(banDays ?? 1);

      if (days > 0) {
        until = Date.now() + days * 24 * 60 * 60 * 1000;
      }

      await env.DB.prepare(
        "UPDATE users SET status = 'banned', banned_until = ? WHERE id = ?"
      )
        .bind(until, targetUserId)
        .run();

      return Response.json({ ok: true, banned_until: until });
    }

    if (action === 'unban') {
      await env.DB.prepare(
        "UPDATE users SET status = 'active', banned_until = 0 WHERE id = ?"
      )
        .bind(targetUserId)
        .run();

      return Response.json({ ok: true });
    }

    if (action === 'promote') {
      await env.DB.prepare("UPDATE users SET role = 'admin' WHERE id = ?")
        .bind(targetUserId)
        .run();
      return Response.json({ ok: true });
    }

    if (action === 'demote') {
      await env.DB.prepare("UPDATE users SET role = 'user' WHERE id = ?")
        .bind(targetUserId)
        .run();
      return Response.json({ ok: true });
    }

    if (action === 'delete') {
      await env.DB.prepare('DELETE FROM users WHERE id = ?')
        .bind(targetUserId)
        .run();
      return Response.json({ ok: true });
    }

    return Response.json({ error: '未知操作' }, { status: 400 });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};
