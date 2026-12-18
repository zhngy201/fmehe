export const onRequestPost = async ({ env, request }) => {
  const { title, content, weight, active } = await request.json();
  if (!content) return Response.json({ error: '内容不能为空' }, { status: 400 });

  await env.DB.prepare(
    'INSERT INTO announcements (title, content, weight, active) VALUES (?, ?, ?, ?)'
  )
    .bind(title || '', content, weight ?? 0, active ?? 1)
    .run();

  return Response.json({ ok: true });
};

export const onRequestPatch = async ({ env, request }) => {
  const { id, active } = await request.json();
  await env.DB.prepare('UPDATE announcements SET active = ? WHERE id = ?')
    .bind(active, id)
    .run();
  return Response.json({ ok: true });
};

export const onRequestDelete = async ({ env, request }) => {
  const { id } = await request.json();
  await env.DB.prepare('DELETE FROM announcements WHERE id = ?').bind(id).run();
  return Response.json({ ok: true });
};
