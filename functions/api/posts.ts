export const onRequestGet = async ({ env, request }) => {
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
};

export const onRequestPost = async ({ env, request }) => {
  const { title, content, cover, book_id, password, sort_order } =
    await request.json();

  if (!title || !content) {
    return new Response('title & content required', { status: 400 });
  }

  const exist = await env.DB.prepare(
    'SELECT id FROM posts WHERE title = ? AND content = ?'
  )
    .bind(title, content)
    .first();

  if (exist) {
    return new Response(JSON.stringify({ error: '请勿重复发布相同文章' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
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
};
