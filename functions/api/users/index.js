import { account, masked, now, open, seal, throttled } from '../../../lib/auth.js';
import { address, body, fail, json, sameOrigin } from '../../../lib/http.js';

async function human(env, response, remote) {
    if (!env.TURNSTILE_SECRET || typeof response !== 'string' || response.length > 2048) {
        return false;
    }
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET);
    form.append('response', response);
    if (remote) {
        form.append('remoteip', remote);
    }
    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    return result.ok && (await result.json()).success === true;
}

export async function onRequestPost({ request, env }) {
    if (!sameOrigin(request)) {
        return fail(403, 'That request came from another site.');
    }
    const input = await body(request);
    if (!input || typeof input.name !== 'string' || !/^[A-Za-z0-9_]{3,20}$/.test(input.name)) {
        return fail(400, 'Names are 3 to 20 letters, numbers or underscores.');
    }
    if (typeof input.password !== 'string' || input.password.length < 8 || input.password.length > 128) {
        return fail(400, 'Passwords are 8 to 128 characters.');
    }
    const remote = address(request);
    if (!(await human(env, input.challenge, remote))) {
        return fail(400, "The check that you're human didn't pass. Try again.");
    }
    if (await throttled(env, 'register', await masked(env, remote || ''), 86400, 3)) {
        return fail(429, 'Too many accounts were made from your network today.');
    }
    const { hash, salt } = await seal(input.password);
    const result = await env.DB.prepare(
        'INSERT INTO users (name, name_key, password_hash, password_salt, created) VALUES (?, ?, ?, ?, ?) ON CONFLICT (name_key) DO NOTHING'
    )
        .bind(input.name, input.name.toLowerCase(), hash, salt, now())
        .run();
    if (!result.meta.changes) {
        return fail(409, 'That name is taken.');
    }
    return json({ user: account({ name: input.name, role: 'user' }) }, 201, { 'Set-Cookie': await open(env, result.meta.last_row_id) });
}
