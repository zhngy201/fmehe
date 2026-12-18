export const onRequestGet = async ({ env }) => {
  try {
    const { results } = await env.DB.prepare(
      'SELECT id, title, content, weight, active, created_at FROM announcements ORDER BY weight DESC, id DESC LIMIT 100'
    ).all();

    return Response.json(results || []);
  } catch {
    return Response.json([]);
  }
};
