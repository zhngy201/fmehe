export const onRequestGet = async ({ env, request }) => {
  try {
    const urlObj = new URL(request.url);
    const q = urlObj.searchParams.get('q');
    const bookId = urlObj.searchParams.get('book_id');

    let sql = 'SELECT id, title, cover, images, book_id, created_at FROM posts';
    const where: string[] = [];
    const params: any[] = [];

    if (bookId) {
      where.push('book_id = ?');
      params.push(bookId);
    }

    if (q) {
      where.push('(title LIKE ? OR content LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }

    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY created_at DESC';

    const { results } = await env.DB.prepare(sql).bind(...params).all();
    return Response.json(results || []);
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};

export const onRequestPost = async ({ env, request }) => {
  try {
    const { title, content, cover, images, book_id, password, sort_order } =
      await request.json();

    if (!title || !content) {
      return Response.json(
        { error: '标题和正文不能为空' },
        { status: 400 }
      );
    }

    const imageJson = images ? JSON.stringify(images) : null;

    await env.DB.prepare(
      'INSERT INTO posts (title, content, cover, images, book_id, password_hash, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(
        title,
        content,
        cover || null,
        imageJson,
        book_id || null,
        password || null,
        sort_order || 0
      )
      .run();

    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};

export const onRequestDelete = async ({ env, request }) => {
  try {
    const urlObj = new URL(request.url);
    let id = urlObj.searchParams.get('id');

    if (!id) {
      const body = await request.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) {
      return Response.json({ error: '缺少文章 ID' }, { status: 400 });
    }

    await env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};
