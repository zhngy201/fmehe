export const onRequestGet = async ({ env }) => {
  try {
    const { results } = await env.DB.prepare(
      'SELECT id, name, version, size, description, changelog, download_url, created_at FROM apps ORDER BY id DESC LIMIT 10'
    ).all();
    return Response.json(results || []);
  } catch {
    return Response.json([]);
  }
};
