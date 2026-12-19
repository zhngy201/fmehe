export const onRequestPost = async ({ env, request, data }: any) => {
  try {
    const user = data?.user;
    if (!user) return Response.json({ error: '未登录' }, { status: 401 });

    const { id, display_name, folder } = await request.json();
    if (!id) return Response.json({ error: '缺少文件 ID' }, { status: 400 });

    const file: any = await env.DB.prepare(
      'SELECT user_id FROM files WHERE id = ?'
    )
      .bind(id)
      .first();

    if (!file) return Response.json({ error: '文件不存在' }, { status: 404 });

    const isAdmin = user.role === 'admin';
    const isOwner = file.user_id === user.id;

    if (!isAdmin && !isOwner) {
      return Response.json({ error: '只能修改自己的文件' }, { status: 403 });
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
