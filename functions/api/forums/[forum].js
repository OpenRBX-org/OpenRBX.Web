import { member, now, throttled } from '../../../lib/auth.js';
import { body, fail, identifier, json, line, page, text } from '../../../lib/http.js';

const size = 25;

export async function onRequestGet({ request, env, params }) {
    const id = identifier(params.forum);
    const number = page(request);
    const forum = id && (await env.DB.prepare('SELECT id, name, description, threads FROM forums WHERE id = ?').bind(id).first());
    if (!forum) {
        return fail(404, "There's no such forum.");
    }
    const threads = await env.DB.prepare(
        `SELECT t.id, t.title, t.replies, t.views, t.locked, t.pinned, t.last_post_at AS at, a.name AS author, l.name AS latest
         FROM threads t
         JOIN users a ON a.id = t.user_id
         JOIN users l ON l.id = t.last_post_user_id
         WHERE t.forum_id = ?
         ORDER BY t.pinned DESC, t.last_post_at DESC
         LIMIT ? OFFSET ?`
    )
        .bind(id, size, (number - 1) * size)
        .all();
    return json({
        forum,
        page: number,
        pages: Math.max(1, Math.ceil(forum.threads / size)),
        threads: threads.results.map((thread) => ({ ...thread, locked: thread.locked === 1, pinned: thread.pinned === 1 })),
    });
}

export async function onRequestPost({ request, env, params }) {
    const user = await member(request, env);
    if (!user) {
        return fail(401, 'Log in to post.');
    }
    const id = identifier(params.forum);
    const input = await body(request);
    const title = input && line(input.title, 1, 100);
    const message = input && text(input.body, 1, 10000);
    if (!title || !message) {
        return fail(400, 'A thread needs a subject of up to 100 characters and a message of up to 10,000.');
    }
    if (!id || !(await env.DB.prepare('SELECT id FROM forums WHERE id = ?').bind(id).first())) {
        return fail(404, "There's no such forum.");
    }
    if (await throttled(env, 'thread', String(user.id), 60, 1)) {
        return fail(429, 'You just started a thread. Give it a minute.');
    }
    const time = now();
    const results = await env.DB.batch([
        env.DB.prepare(
            'INSERT INTO threads (forum_id, user_id, title, created, last_post_at, last_post_user_id) VALUES (?, ?, ?, ?, ?, ?)'
        ).bind(id, user.id, title, time, time, user.id),
        env.DB.prepare('INSERT INTO posts (thread_id, user_id, body, created) VALUES (last_insert_rowid(), ?, ?, ?)').bind(user.id, message, time),
        env.DB.prepare('UPDATE forums SET threads = threads + 1, posts = posts + 1 WHERE id = ?').bind(id),
        env.DB.prepare('UPDATE users SET posts = posts + 1 WHERE id = ?').bind(user.id),
    ]);
    return json({ thread: results[0].meta.last_row_id }, 201);
}
