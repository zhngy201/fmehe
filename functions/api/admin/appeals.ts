export const onRequestGet = async ({ env }: any) => {
  try {
    const { results } = await env.DB.prepare(
      'SELECT id, user_id, username, reason, status, created_at FROM appeals ORDER BY id DESC LIMIT 100'
    ).all();
    return Response.json(results || []);
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};

export const onRequestPost = async ({ env, request }: any) => {
  try {
    const { appealId, userId, action } = await request.json();
    if (!appealId || !action) {
      return Response.json({ error: '缺少参数' }, { status: 400 });
    }

    if (action === 'approve') {
      if (userId) {
        await env.DB.prepare(
          "UPDATE users SET status = 'active', banned_until = 0 WHERE id = ?"
        )
          .bind(userId)
          .run();
      }

      await env.DB.prepare(
        "UPDATE appeals SET status = 'approved' WHERE id = ?"
      )
        .bind(appealId)
        .run();

      return Response.json({ ok: true });
    }

    if (action === 'reject') {
      await env.DB.prepare(
        "UPDATE appeals SET status = 'rejected' WHERE id = ?"
      )
        .bind(appealId)
        .run();

      return Response.json({ ok: true });
    }

    return Response.json({ error: '未知操作' }, { status: 400 });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};

export const onRequestDelete = async ({ env, request }: any) => {
  try {
    const urlObj = new URL(request.url);
    let id = urlObj.searchParams.get('id');

    if (!id) {
      const body = await request.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) {
      return Response.json({ error: '缺少申诉 ID' }, { status: 400 });
    }

    await env.DB.prepare('DELETE FROM appeals WHERE id = ?').bind(id).run();
    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};
