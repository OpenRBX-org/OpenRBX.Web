import { member, moderates, now, throttled } from '../../../lib/auth.js';
import { body, fail, identifier, json, page, text } from '../../../lib/http.js';

const size = 20;

export async function onRequestGet({ request, env, params, waitUntil }) {
    const id = identifier(params.thread);
    const number = page(request);
    const thread =
        id &&
        (await env.DB.prepare(
            `SELECT t.id, t.title, t.replies, t.locked, t.pinned, f.id AS forum, f.name AS forumName
             FROM threads t JOIN forums f ON f.id = t.forum_id WHERE t.id = ?`
        )
            .bind(id)
            .first());
    if (!thread) {
        return fail(404, "There's no such thread.");
    }
    const posts = await env.DB.prepare(
        `SELECT p.id, p.body, p.created, u.name AS author, u.role, u.banned, u.posts, u.created AS joined
         FROM posts p JOIN users u ON u.id = p.user_id
         WHERE p.thread_id = ? ORDER BY p.id LIMIT ? OFFSET ?`
    )
        .bind(id, size, (number - 1) * size)
        .all();
    if (number === 1) {
        waitUntil(env.DB.prepare('UPDATE threads SET views = views + 1 WHERE id = ?').bind(id).run());
    }
    return json({
        thread: { ...thread, locked: thread.locked === 1, pinned: thread.pinned === 1 },
        page: number,
        pages: Math.ceil((thread.replies + 1) / size),
        first: number === 1 && posts.results.length ? posts.results[0].id : null,
        posts: posts.results.map(({ role, banned, ...post }) => ({ ...post, moderator: moderates({ role }), banned: banned === 1 })),
    });
}

export async function onRequestPost({ request, env, params }) {
    const user = await member(request, env);
    if (!user) {
        return fail(401, 'Log in to reply.');
    }
    const id = identifier(params.thread);
    const input = await body(request);
    const message = input && text(input.body, 1, 10000);
    if (!message) {
        return fail(400, 'A reply needs a message of up to 10,000 characters.');
    }
    const thread = id && (await env.DB.prepare('SELECT forum_id, replies, locked FROM threads WHERE id = ?').bind(id).first());
    if (!thread) {
        return fail(404, "There's no such thread.");
    }
    if (thread.locked && !moderates(user)) {
        return fail(403, 'This thread is locked.');
    }
    if (await throttled(env, 'post', String(user.id), 15, 1)) {
        return fail(429, 'You just posted. Give it a few seconds.');
    }
    const time = now();
    await env.DB.batch([
        env.DB.prepare('INSERT INTO posts (thread_id, user_id, body, created) VALUES (?, ?, ?, ?)').bind(id, user.id, message, time),
        env.DB.prepare('UPDATE threads SET replies = replies + 1, last_post_at = ?, last_post_user_id = ? WHERE id = ?').bind(time, user.id, id),
        env.DB.prepare('UPDATE forums SET posts = posts + 1 WHERE id = ?').bind(thread.forum_id),
        env.DB.prepare('UPDATE users SET posts = posts + 1 WHERE id = ?').bind(user.id),
    ]);
    return json({ page: Math.ceil((thread.replies + 2) / size) }, 201);
}

export async function onRequestPatch({ request, env, params }) {
    const user = await member(request, env);
    if (!user || !moderates(user)) {
        return fail(403, 'Only moderators can do that.');
    }
    const id = identifier(params.thread);
    const input = await body(request);
    if (!id || !input || typeof input.locked !== 'boolean' || typeof input.pinned !== 'boolean') {
        return fail(400, 'Say whether the thread is locked and pinned.');
    }
    const result = await env.DB.prepare('UPDATE threads SET locked = ?, pinned = ? WHERE id = ?')
        .bind(input.locked ? 1 : 0, input.pinned ? 1 : 0, id)
        .run();
    return result.meta.changes ? json({}) : fail(404, "There's no such thread.");
}

export async function onRequestDelete({ request, env, params }) {
    const user = await member(request, env);
    if (!user || !moderates(user)) {
        return fail(403, 'Only moderators can do that.');
    }
    const id = identifier(params.thread);
    if (!id) {
        return fail(404, "There's no such thread.");
    }
    const results = await env.DB.batch([
        env.DB.prepare(
            `UPDATE users SET posts = posts - (SELECT COUNT(*) FROM posts WHERE thread_id = ?1 AND user_id = users.id)
             WHERE id IN (SELECT user_id FROM posts WHERE thread_id = ?1)`
        ).bind(id),
        env.DB.prepare(
            `UPDATE forums SET threads = threads - 1, posts = posts - (SELECT COUNT(*) FROM posts WHERE thread_id = ?1)
             WHERE id = (SELECT forum_id FROM threads WHERE id = ?1)`
        ).bind(id),
        env.DB.prepare('DELETE FROM posts WHERE thread_id = ?').bind(id),
        env.DB.prepare('DELETE FROM threads WHERE id = ?').bind(id),
    ]);
    return results[3].meta.changes ? json({}) : fail(404, "There's no such thread.");
}
