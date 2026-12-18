export const onRequestPost = async ({ env, request }) => {
  try {
    const { title, content, weight, active } = await request.json();
    if (!content) return Response.json({ error: '公告内容不能为空' }, { status: 400 });

    await env.DB.prepare(
      'INSERT INTO announcements (title, content, weight, active) VALUES (?, ?, ?, ?)'
    )
      .bind(title || '', content, weight ?? 0, active ?? 1)
      .run();

    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: '公告发布失败', message: e.message }, { status: 500 });
  }
};

export const onRequestPatch = async ({ env, request }) => {
  try {
    const { id, title, content, weight, active } = await request.json();
    if (!id) return Response.json({ error: '缺少公告 ID' }, { status: 400 });

    await env.DB.prepare(
      `UPDATE announcements SET
        title = COALESCE(?, title),
        content = COALESCE(?, content),
        weight = COALESCE(?, weight),
        active = COALESCE(?, active)
       WHERE id = ?`
    )
      .bind(title ?? null, content ?? null, weight ?? null, active ?? null, id)
      .run();

    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: '更新公告失败', message: e.message }, { status: 500 });
  }
};

export const onRequestDelete = async ({ env, request }) => {
  try {
    const { id } = await request.json();
    if (!id) return Response.json({ error: '缺少公告 ID' }, { status: 400 });

    await env.DB.prepare('DELETE FROM announcements WHERE id = ?').bind(id).run();
    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: '删除公告失败', message: e.message }, { status: 500 });
  }
};
