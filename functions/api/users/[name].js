import { member, moderates } from '../../../lib/auth.js';
import { body, fail, json } from '../../../lib/http.js';

export async function onRequestPatch({ request, env, params }) {
    const user = await member(request, env);
    if (!user || !moderates(user)) {
        return fail(403, 'Only moderators can do that.');
    }
    const input = await body(request);
    if (!input || typeof input.banned !== 'boolean' || typeof params.name !== 'string') {
        return fail(400, 'Say whether the account is banned.');
    }
    const key = params.name.toLowerCase();
    const result = await env.DB.prepare("UPDATE users SET banned = ? WHERE name_key = ? AND role = 'user'")
        .bind(input.banned ? 1 : 0, key)
        .run();
    if (!result.meta.changes) {
        return fail(404, "There's no such account, or it belongs to a moderator.");
    }
    if (input.banned) {
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE name_key = ?)').bind(key).run();
    }
    return json({});
}
