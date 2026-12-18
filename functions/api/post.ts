export const onRequestGet = async ({ env, request }) => {
  try {
    const urlObj = new URL(request.url);
    const id = urlObj.searchParams.get('id');
    if (!id) return Response.json({ error: '缺少文章 ID' }, { status: 400 });

    const post: any = await env.DB.prepare(
      'SELECT id, title, content, cover, book_id, password_hash, created_at FROM posts WHERE id = ?'
    )
      .bind(id)
      .first();

    if (!post) return Response.json({ error: '文章不存在' }, { status: 404 });

    if (post.password_hash) {
      return Response.json({ ...post, content: null, locked: true });
    }

    return Response.json(post);
  } catch (e: any) {
    return Response.json({ error: '读取文章失败', message: e.message }, { status: 500 });
  }
};

export const onRequestPost = async ({ env, request }) => {
  try {
    const { id, password } = await request.json();
    const post: any = await env.DB.prepare(
      'SELECT id, title, content, password_hash FROM posts WHERE id = ?'
    )
      .bind(id)
      .first();

    if (!post || post.password_hash !== password) {
      return Response.json({ error: '密码不正确' }, { status: 403 });
    }

    return Response.json({ ...post, locked: false });
  } catch (e: any) {
    return Response.json({ error: '解锁失败', message: e.message }, { status: 500 });
  }
};
