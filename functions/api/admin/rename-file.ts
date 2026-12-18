export const onRequestPost = async ({ env, request }) => {
  const { id, display_name, folder } = await request.json();
  if (!id) return new Response('missing id', { status: 400 });

  await env.DB.prepare(
    'UPDATE files SET display_name = COALESCE(?, display_name), folder = COALESCE(?, folder) WHERE id = ?'
  )
    .bind(display_name || null, folder || null, id)
    .run();

  return Response.json({ ok: true });
};
