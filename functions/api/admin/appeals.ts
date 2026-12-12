export const onRequestGet = async ({ env }) => {
    const { results } = await env.DB.prepare("SELECT * FROM appeals ORDER BY created_at DESC").all();
    return Response.json(results);
};
export const onRequestPost = async ({ env, request }) => {
    const { appealId, action, userId } = await request.json();
    if (action === 'approve') {
        await env.DB.prepare("UPDATE users SET status = 'active', banned_until = 0 WHERE id = ?").bind(userId).run();
        await env.DB.prepare("UPDATE appeals SET status = 'approved' WHERE id = ?").bind(appealId).run();
    } else {
        await env.DB.prepare("UPDATE appeals SET status = 'rejected' WHERE id = ?").bind(appealId).run();
    }
    return Response.json({ ok: true });
};