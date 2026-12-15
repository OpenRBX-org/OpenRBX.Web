import { now } from '../../../../lib/auth.js';
import { fail, identifier } from '../../../../lib/http.js';
import { lifetime } from '../../../../lib/servers.js';

export async function onRequestGet({ request, env, params }) {
    const id = identifier(params.server);
    const server =
        id &&
        (await env.DB.prepare('SELECT address, port, web_host, web_port FROM servers WHERE id = ? AND updated > ? AND hidden = 0')
            .bind(id, now() - lifetime)
            .first());
    if (!server) {
        return fail(404, 'That server is no longer listed.');
    }
    const url = new URL(request.url);
    const web = url.searchParams.has('web');
    if (web && !server.web_host) {
        return fail(404, "That server can't be joined from a browser.");
    }
    const host = web ? server.web_host : server.address;
    const port = web ? server.web_port : server.port;
    const script = [
        'local client = game:GetService("NetworkClient")',
        'game:GetService("Players"):CreateLocalPlayer(0)',
        `game:GetService("Players"):SetAbuseReportUrl("${url.origin}/api/servers/${id}/reports")`,
        'client.ConnectionAccepted:connect(function(peer, replicator)',
        '\treplicator:SendMarker()',
        'end)',
        `client:Connect("${host}", ${port}, 0)`,
        '',
    ].join('\n');
    return new Response(script, {
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
            'Content-Disposition': 'inline; filename="join.lua"',
        },
    });
}
