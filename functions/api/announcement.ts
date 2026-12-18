export const onRequestGet = async ({ env }) => {
  try {
    const { results } = await env.DB.prepare(
      'SELECT id, title, content, weight, created_at FROM announcements WHERE active = 1 ORDER BY weight DESC, id DESC LIMIT 5'
    ).all();

    return Response.json(results || []);
  } catch {
    return Response.json([]);
  }
};
