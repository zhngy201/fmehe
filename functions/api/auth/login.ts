import { SignJWT } from 'jose';

export const onRequestPost = async ({ env, request }) => {
  const { username, password } = await request.json();
  if (!username || !password) return new Response('Missing fields', { status: 400 });

  const user = await env.DB.prepare('SELECT id, username, password_hash, role FROM users WHERE username = ?').bind(username).first();
  if (!user || user.password_hash !== password) return new Response(JSON.stringify({ error: '用户名或密码错误' }), { status: 401 });

  const secret = new TextEncoder().encode(env.JWT_SECRET || 'my-super-secret-key-123');
  const token = await new SignJWT({ id: user.id, username: user.username, role: user.role })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(secret);

  return Response.json({ token, username: user.username, role: user.role });
};