import { member } from '../../../lib/auth.js';
import { fail, identifier, json } from '../../../lib/http.js';

export async function onRequestDelete({ request, env, params }) {
    const user = await member(request, env);
    if (!user || user.role !== 'admin') {
        return fail(403, 'Only admins can do that.');
    }
    const id = identifier(params.report);
    const result = id && (await env.DB.prepare('DELETE FROM reports WHERE id = ?').bind(id).run());
    return result && result.meta.changes ? json({}) : fail(404, "There's no such report.");
}
