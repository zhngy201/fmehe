export const onRequestGet = async ({ env, request }) => {
  const urlObj = new URL(request.url);
  const folder = urlObj.searchParams.get("folder");

  let sql =
    "SELECT id, name, display_name, folder, size, mime, created_at FROM files";
  const params: any[] = [];

  if (folder) {
    sql += " WHERE folder = ?";
    params.push(folder);
  }

  sql += " ORDER BY created_at DESC";

  const { results } = await env.DB.prepare(sql).bind(...params).all();
  return Response.json(results || []);
};
