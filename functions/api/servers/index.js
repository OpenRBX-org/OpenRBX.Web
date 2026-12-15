import { digest, masked, now, secret, throttled } from '../../../lib/auth.js';
import { address, body, fail, integer, json, line } from '../../../lib/http.js';
import { endpoint, lifetime } from '../../../lib/servers.js';

export async function onRequestGet({ env }) {
    const servers = await env.DB.prepare(
        `SELECT id, name, address, port, web_host IS NOT NULL AS web, players, max_players AS capacity
         FROM servers WHERE updated > ? AND hidden = 0 ORDER BY players DESC, name LIMIT 200`
    )
        .bind(now() - lifetime)
        .all();
    return json({ servers: servers.results.map((server) => ({ ...server, web: server.web === 1 })) });
}

export async function onRequestPost({ request, env }) {
    const remote = address(request);
    if (!remote || !/^[0-9]{1,3}(\.[0-9]{1,3}){3}$/.test(remote)) {
        return fail(400, 'The game only speaks IPv4, so announce over IPv4.');
    }
    const input = await body(request);
    const name = input && line(input.name, 1, 50);
    const port = input && integer(input.port, 1, 65535);
    const capacity = input && integer(input.maxPlayers, 1, 1000);
    const players = input && capacity ? integer(input.players, 0, capacity) : null;
    const web = input && input.web !== undefined ? endpoint(input.web) : undefined;
    if (!name || !port || !capacity || players === null || web === null) {
        return fail(400, 'An announcement needs name, port, players and maxPlayers, and web has to be host or host:port.');
    }
    if (input.token !== undefined && (typeof input.token !== 'string' || !/^[0-9a-f]{64}$/.test(input.token))) {
        return fail(400, "That token isn't one of ours.");
    }
    if (await throttled(env, 'announce', await masked(env, remote), 300, 30)) {
        return fail(429, 'Too many announcements. Once a minute is plenty.');
    }
    const time = now();
    const values = [remote, port, web ? web.host : null, web ? web.port : null, name, players, capacity, time];
    if (input.token) {
        const result = await env.DB.prepare(
            `UPDATE servers SET address = ?, port = ?, web_host = ?, web_port = ?, name = ?, players = ?, max_players = ?, updated = ?
             WHERE token_hash = ? AND hidden = 0 RETURNING id`
        )
            .bind(...values, await digest(input.token))
            .first();
        return result ? json({ id: result.id }) : fail(404, 'That server is no longer listed. Announce again without a token.');
    }
    const listed = await env.DB.prepare(
        'SELECT COALESCE(SUM(updated > ?1 AND hidden = 0), 0) AS count, COALESCE(SUM(hidden), 0) AS hidden FROM servers WHERE address = ?2'
    )
        .bind(time - lifetime, remote)
        .first();
    if (listed.hidden) {
        return fail(403, 'An admin took your server off the list.');
    }
    if (listed.count >= 5) {
        return fail(429, 'Five servers are already listed from your address.');
    }
    const token = secret();
    const results = await env.DB.batch([
        env.DB.prepare('DELETE FROM servers WHERE updated < ?').bind(time - 86400),
        env.DB.prepare(
            `INSERT INTO servers (address, port, web_host, web_port, name, players, max_players, updated, created, token_hash)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(...values, time, await digest(token)),
    ]);
    return json({ id: results[1].meta.last_row_id, token }, 201);
}
