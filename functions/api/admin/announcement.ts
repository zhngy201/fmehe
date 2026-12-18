export const onRequestPost = async ({ env, request }) => {
  const { title, content, weight, active } = await request.json();
  if (!content) return new Response("content required", { status: 400 });

  await env.DB.prepare(
    "INSERT INTO announcements (title, content, weight, active) VALUES (?, ?, ?, ?)"
  )
    .bind(title || "", content, weight ?? 0, active ?? 1)
    .run();

  return Response.json({ ok: true });
};
