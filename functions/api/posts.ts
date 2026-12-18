export const onRequestGet = async ({ env, request }) => {
  try {
    const urlObj = new URL(request.url);
    const bookId = urlObj.searchParams.get('book_id');

    let sql = 'SELECT id, title, cover, book_id, created_at FROM posts';
    const params: any[] = [];

    if (bookId) {
      sql += ' WHERE book_id = ?';
      params.push(bookId);
    }

    sql += ' ORDER BY created_at DESC';

    const { results } = await env.DB.prepare(sql).bind(...params).all();
    return Response.json(results || []);
  } catch (e: any) {
    return Response.json({ error: '读取文章失败', message: e.message }, { status: 500 });
  }
};

export const onRequestPost = async ({ env, request }) => {
  try {
    const { title, content, cover, book_id, password, sort_order } = await request.json();

    if (!title || !content) {
      return Response.json({ error: '标题和正文不能为空' }, { status: 400 });
    }

    const exist = await env.DB.prepare(
      'SELECT id FROM posts WHERE title = ? AND content = ?'
    )
      .bind(title, content)
      .first();

    if (exist) {
      return Response.json({ error: '请勿重复发布相同文章' }, { status: 400 });
    }

    await env.DB.prepare(
      'INSERT INTO posts (title, content, cover, book_id, password_hash, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(
        title,
        content,
        cover || null,
        book_id || null,
        password || null,
        sort_order || 0
      )
      .run();

    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: '发布失败', message: e.message }, { status: 500 });
  }
};
