import { sameOrigin } from './http.js';

const cookie = '__Host-session';
const lifetime = 30 * 24 * 60 * 60;
const encoder = new TextEncoder();

export function now() {
    return Math.floor(Date.now() / 1000);
}

function hex(bytes) {
    return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function unhex(value) {
    return Uint8Array.from(value.match(/../g) || [], (pair) => parseInt(pair, 16));
}

export function secret() {
    return hex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function digest(value) {
    return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
}

async function derive(password, salt) {
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}

export async function seal(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return { hash: hex(await derive(password, salt)), salt: hex(salt) };
}

export async function matches(password, hash, salt) {
    const expected = unhex(hash);
    const actual = await derive(password, unhex(salt));
    let difference = expected.length ^ actual.length;
    for (let index = 0; index < actual.length; index++) {
        difference |= actual[index] ^ expected[index % expected.length];
    }
    return difference === 0;
}

export async function open(env, user) {
    const value = secret();
    const time = now();
    await env.DB.batch([
        env.DB.prepare('DELETE FROM sessions WHERE expires <= ?').bind(time),
        env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)').bind(await digest(value), user, time + lifetime),
    ]);
    return `${cookie}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${lifetime}`;
}

export function closed() {
    return `${cookie}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function token(request) {
    for (const part of (request.headers.get('Cookie') || '').split(';')) {
        const [name, value] = part.trim().split('=');
        if (name === cookie && /^[0-9a-f]{64}$/.test(value || '')) {
            return value;
        }
    }
    return null;
}

export async function visitor(request, env) {
    const value = token(request);
    if (!value) {
        return null;
    }
    return await env.DB.prepare(
        'SELECT u.id, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ? AND u.banned = 0'
    )
        .bind(await digest(value), now())
        .first();
}

export async function member(request, env) {
    return sameOrigin(request) ? await visitor(request, env) : null;
}

export function moderates(user) {
    return user.role === 'admin' || user.role === 'moderator';
}

export function account(user) {
    return { name: user.name, admin: user.role === 'admin', moderator: moderates(user) };
}

export async function masked(env, value) {
    const key = await crypto.subtle.importKey('raw', encoder.encode(env.ADDRESS_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value))));
}

export async function throttled(env, kind, key, window, limit) {
    const time = now();
    const row = await env.DB.prepare('SELECT COUNT(*) AS count FROM attempts WHERE kind = ? AND key = ? AND at > ?')
        .bind(kind, key, time - window)
        .first();
    if (row.count >= limit) {
        return true;
    }
    await env.DB.batch([
        env.DB.prepare('INSERT INTO attempts (kind, key, at) VALUES (?, ?, ?)').bind(kind, key, time),
        env.DB.prepare('DELETE FROM attempts WHERE at < ?').bind(time - 86400),
    ]);
    return false;
}
