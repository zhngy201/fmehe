export const onRequestGet = async ({ env }) => {
    const res = await env.DB.prepare('SELECT content FROM announcements ORDER BY id DESC LIMIT 1').first();
    return Response.json(res || { content: '' });
};