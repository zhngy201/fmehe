export const onRequestGet = async ({ env }) => {
  const { results } = await env.DB.prepare(
    "SELECT id, name, description, created_at FROM books ORDER BY id DESC"
  ).all();

  return Response.json(results || []);
};

export const onRequestPost = async ({ env, request }) => {
  const { name, description, password } = await request.json();
  if (!name) return new Response("name required", { status: 400 });

  await env.DB.prepare(
    "INSERT INTO books (name, description, password_hash) VALUES (?, ?, ?)"
  )
    .bind(name, description || "", password || null)
    .run();

  return Response.json({ ok: true });
};
