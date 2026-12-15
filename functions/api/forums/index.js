import { json } from '../../../lib/http.js';

export async function onRequestGet({ env }) {
    const [forums, latest] = await env.DB.batch([
        env.DB.prepare('SELECT id, name, description, threads, posts FROM forums ORDER BY position'),
        env.DB.prepare(
            `SELECT t.forum_id AS forum, t.id, t.title, t.last_post_at AS at, u.name AS author
             FROM forums f
             JOIN threads t ON t.id = (SELECT id FROM threads WHERE forum_id = f.id ORDER BY last_post_at DESC LIMIT 1)
             JOIN users u ON u.id = t.last_post_user_id`
        ),
    ]);
    return json({
        forums: forums.results.map((forum) => ({
            ...forum,
            latest: latest.results.find((thread) => thread.forum === forum.id) || null,
        })),
    });
}
