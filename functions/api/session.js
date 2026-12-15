import { account, closed, digest, masked, matches, open, throttled, token, visitor } from '../../lib/auth.js';
import { address, body, fail, json, sameOrigin } from '../../lib/http.js';

export async function onRequestGet({ request, env }) {
    const user = await visitor(request, env);
    return json({
        user: user ? account(user) : null,
        turnstile: env.TURNSTILE_SITE_KEY || null,
    });
}

export async function onRequestPost({ request, env }) {
    if (!sameOrigin(request)) {
        return fail(403, 'That request came from another site.');
    }
    const input = await body(request);
    if (!input || typeof input.name !== 'string' || typeof input.password !== 'string' || input.name.length > 20 || input.password.length > 128) {
        return fail(400, 'Enter your name and password.');
    }
    if (await throttled(env, 'login', await masked(env, address(request) || ''), 900, 10)) {
        return fail(429, 'Too many tries. Wait a few minutes and try again.');
    }
    const user = await env.DB.prepare('SELECT id, name, role, password_hash, password_salt, banned FROM users WHERE name_key = ?')
        .bind(input.name.toLowerCase())
        .first();
    const correct = await matches(input.password, user ? user.password_hash : '00'.repeat(32), user ? user.password_salt : '00'.repeat(16));
    if (!user || !correct) {
        return fail(401, 'Wrong name or password.');
    }
    if (user.banned) {
        return fail(403, 'This account is banned.');
    }
    return json({ user: account(user) }, 200, { 'Set-Cookie': await open(env, user.id) });
}

export async function onRequestDelete({ request, env }) {
    if (!sameOrigin(request)) {
        return fail(403, 'That request came from another site.');
    }
    const value = token(request);
    if (value) {
        await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await digest(value)).run();
    }
    return json({}, 200, { 'Set-Cookie': closed() });
}
