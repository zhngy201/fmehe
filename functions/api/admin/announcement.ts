export const onRequestPost = async ({ env, request }) => {
    const { content } = await request.json();
    await env.DB.prepare('INSERT INTO announcements (content) VALUES (?)').bind(content).run();
    return Response.json({ ok: true });
};