import { digest, member, now } from '../../../../lib/auth.js';
import { body, fail, identifier, json } from '../../../../lib/http.js';
import { lifetime } from '../../../../lib/servers.js';

export async function onRequestGet({ env, params }) {
    const id = identifier(params.server);
    const server =
        id &&
        (await env.DB.prepare(
            `SELECT id, name, address, port, web_host IS NOT NULL AS web, players, max_players AS capacity
             FROM servers WHERE id = ? AND updated > ? AND hidden = 0`
        )
            .bind(id, now() - lifetime)
            .first());
    return server ? json({ ...server, web: server.web === 1 }) : fail(404, 'The game you requested has ended.');
}

export async function onRequestPatch({ request, env, params }) {
    const user = await member(request, env);
    if (!user || user.role !== 'admin') {
        return fail(403, 'Only admins can do that.');
    }
    const id = identifier(params.server);
    const input = await body(request);
    if (!id || !input || typeof input.hidden !== 'boolean') {
        return fail(400, 'Say whether the server is hidden.');
    }
    const result = await env.DB.prepare('UPDATE servers SET hidden = ? WHERE id = ?')
        .bind(input.hidden ? 1 : 0, id)
        .run();
    return result.meta.changes ? json({}) : fail(404, "There's no such server.");
}

export async function onRequestDelete({ request, env, params }) {
    const id = identifier(params.server);
    const input = await body(request);
    if (!id || !input || typeof input.token !== 'string' || !/^[0-9a-f]{64}$/.test(input.token)) {
        return fail(400, 'Send the token you got when you announced the server.');
    }
    const result = await env.DB.prepare('DELETE FROM servers WHERE id = ? AND token_hash = ? AND hidden = 0')
        .bind(id, await digest(input.token))
        .run();
    return result.meta.changes ? json({}) : fail(404, "There's no such server, or that isn't its token.");
}
