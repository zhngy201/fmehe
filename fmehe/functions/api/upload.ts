export const onRequestPost = async ({ env, request }) => {
  const form = await request.formData(); const file = form.get('file');
  if (!file) return new Response('no file', { status: 400 });
  const key = Date.now() + '-' + file.name;
  await env.BUCKET.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  await env.DB.prepare('INSERT INTO files (name, r2_key, size, mime) VALUES (?, ?, ?, ?)').bind(file.name, key, file.size, file.type).run();
  return Response.json({ ok: true, key, name: file.name, size: file.size });
};