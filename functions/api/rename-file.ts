export const onRequestPost = async ({ env, request }) => {
  try {
    const { id, display_name, folder } = await request.json();
    if (!id) {
      return Response.json({ error: '缺少文件 ID' }, { status: 400 });
    }

    await env.DB.prepare(
      'UPDATE files SET display_name = COALESCE(?, display_name), folder = COALESCE(?, folder) WHERE id = ?'
    )
      .bind(display_name || null, folder || null, id)
      .run();

    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};
