export const onRequestPost = async ({ env, request, data }: any) => {
  try {
    const user = data?.user;
    if (!user) {
      return Response.json({ error: '未登录' }, { status: 401 });
    }

    const { reason } = await request.json();
    if (!reason || !String(reason).trim()) {
      return Response.json({ error: '请填写申诉理由' }, { status: 400 });
    }

    const exist: any = await env.DB.prepare(
      "SELECT id FROM appeals WHERE user_id = ? AND status = 'pending'"
    )
      .bind(user.id)
      .first();

    if (exist) {
      return Response.json(
        { error: '你已有一条待处理的申诉，请等待管理员审核' },
        { status: 400 }
      );
    }

    await env.DB.prepare(
      'INSERT INTO appeals (user_id, username, reason) VALUES (?, ?, ?)'
    )
      .bind(user.id, user.username || '', String(reason).trim())
      .run();

    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};
