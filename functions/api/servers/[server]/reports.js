import { masked, now, throttled } from '../../../../lib/auth.js';
import { address, fail, identifier, json, read } from '../../../../lib/http.js';
import { parse } from '../../../../lib/reports.js';

const kept = 90 * 86400;

export async function onRequestPost({ request, env, params }) {
    const id = identifier(params.server);
    const server = id && (await env.DB.prepare('SELECT name FROM servers WHERE id = ?').bind(id).first());
    if (!server) {
        return fail(404, "There's no such server.");
    }
    const remote = address(request);
    if (!remote || (await throttled(env, 'report', await masked(env, remote), 3600, 10))) {
        return fail(429, 'Too many reports. Give the admins a moment.');
    }
    const bytes = await read(request, 65536);
    const report = bytes && parse(bytes);
    if (!report) {
        return fail(400, "That isn't a report the Player would send.");
    }
    const time = now();
    await env.DB.batch([
        env.DB.prepare('DELETE FROM reports WHERE created < ?').bind(time - kept),
        env.DB.prepare('INSERT INTO reports (server_id, server_name, comment, messages, created) VALUES (?, ?, ?, ?, ?)').bind(
            id,
            server.name,
            report.comment,
            JSON.stringify(report.messages),
            time
        ),
    ]);
    return json({});
}
