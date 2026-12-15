import { member, moderates } from '../../../lib/auth.js';
import { fail, identifier, json } from '../../../lib/http.js';

export async function onRequestDelete({ request, env, params }) {
    const user = await member(request, env);
    if (!user || !moderates(user)) {
        return fail(403, 'Only moderators can do that.');
    }
    const id = identifier(params.post);
    const post =
        id &&
        (await env.DB.prepare(
            `SELECT p.thread_id AS thread, p.user_id AS author, t.forum_id AS forum,
                    (SELECT MIN(id) FROM posts WHERE thread_id = p.thread_id) AS first
             FROM posts p JOIN threads t ON t.id = p.thread_id WHERE p.id = ?`
        )
            .bind(id)
            .first());
    if (!post) {
        return fail(404, "There's no such post.");
    }
    if (post.first === id) {
        return fail(400, 'That post started the thread. Delete the thread instead.');
    }
    await env.DB.batch([
        env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id),
        env.DB.prepare('UPDATE users SET posts = posts - 1 WHERE id = ?').bind(post.author),
        env.DB.prepare('UPDATE forums SET posts = posts - 1 WHERE id = ?').bind(post.forum),
        env.DB.prepare(
            `UPDATE threads SET
                 replies = (SELECT COUNT(*) - 1 FROM posts WHERE thread_id = ?1),
                 last_post_at = (SELECT created FROM posts WHERE thread_id = ?1 ORDER BY id DESC LIMIT 1),
                 last_post_user_id = (SELECT user_id FROM posts WHERE thread_id = ?1 ORDER BY id DESC LIMIT 1)
             WHERE id = ?1`
        ).bind(post.thread),
    ]);
    return json({});
}
