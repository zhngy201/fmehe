export const onRequestPost = async ({ env, request }) => {
  const { name, version, size, description, changelog, download_url } = await request.json();
  if (!name || !version || !download_url) {
    return new Response('name/version/download_url required', { status: 400 });
  }

  await env.DB.prepare(
    'INSERT INTO apps (name, version, size, description, changelog, download_url) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(name, version, size || '', description || '', changelog || '', download_url)
    .run();

  return Response.json({ ok: true });
};

export const onRequestDelete = async ({ env, request }) => {
  const { id } = await request.json();
  if (!id) return new Response('id required', { status: 400 });

  await env.DB.prepare('DELETE FROM apps WHERE id = ?').bind(id).run();
  return Response.json({ ok: true });
};
