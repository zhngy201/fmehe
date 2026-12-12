export const onRequestGet = async ({ env }) => {
  const { results } = await env.DB.prepare('SELECT id, name, r2_key, size, mime, created_at FROM files ORDER BY created_at DESC').all();
  return Response.json(results);
};