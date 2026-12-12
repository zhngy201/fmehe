export const onRequestDelete = async ({ env, request }) => {
    const { id } = await request.json();
    if (!id) return new Response('Missing ID', { status: 400 });

    await env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
    return Response.json({ ok: true });
};