export const onRequestPost = async ({ env, request }) => {
  try {
    const { title, content, weight, active } = await request.json();
    if (!content) {
      return new Response(JSON.stringify({ error: 'content required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await env.DB.prepare(
      'INSERT INTO announcements (title, content, weight, active) VALUES (?, ?, ?, ?)'
    )
      .bind(title || '', content, weight ?? 0, active ?? 1)
      .run();

    return Response.json({ ok: true });
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: '公告发布失败', message: e.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};

export const onRequestDelete = async ({ env, request }) => {
  const { id } = await request.json();
  if (!id) {
    return new Response(JSON.stringify({ error: 'id required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await env.DB.prepare('DELETE FROM announcements WHERE id = ?')
    .bind(id)
    .run();

  return Response.json({ ok: true });
};

export const onRequestPatch = async ({ env, request }) => {
  const { id, active } = await request.json();
  if (!id) {
    return new Response(JSON.stringify({ error: 'id required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await env.DB.prepare('UPDATE announcements SET active = ? WHERE id = ?')
    .bind(active, id)
    .run();

  return Response.json({ ok: true });
};
