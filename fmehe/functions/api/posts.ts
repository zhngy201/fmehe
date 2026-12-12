export const onRequestGet = async ({ env }) => {
  const { results } = await env.DB.prepare('SELECT id, title, cover, created_at FROM posts ORDER BY created_at DESC').all();
  return Response.json(results);
};
export const onRequestPost = async ({ env, request }) => {
  const { title, content, cover } = await request.json();
  if (!title || !content) return new Response('title & content required', { status: 400 });
  await env.DB.prepare('INSERT INTO posts (title, content, cover) VALUES (?, ?, ?)').bind(title, content, cover || null).run();
  return Response.json({ ok: true });
};