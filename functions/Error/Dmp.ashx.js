import { masked, secret, throttled } from '../../lib/auth.js';
import { day, prune } from '../../lib/dumps.js';
import { address, fail, json, read } from '../../lib/http.js';

export async function onRequest({ request, env }) {
    if (request.method !== 'POST') {
        return fail(405, 'Crash reports have to be sent by OpenRBX.');
    }
    if (!env.DUMPS) {
        return fail(503, "Crash reports aren't set up yet.");
    }
    const remote = address(request);
    if (!remote || (await throttled(env, 'dump', await masked(env, remote), 86400, 48))) {
        return fail(429, "That's enough crash reports for today.");
    }
    const bytes = await read(request, 33554432);
    if (!bytes || !bytes.length) {
        return fail(413, 'A crash report has to be between 1 byte and 32 MB.');
    }
    const given = (new URL(request.url).searchParams.get('filename') || '').split(/[\\/]/).pop();
    const name = given.replace(/[^A-Za-z0-9._-]/g, '_').slice(-100) || 'crash';
    const gzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
    await env.DUMPS.put(`${day(Date.now())}/${secret().slice(0, 16)}-${name}${gzip ? '.gz' : ''}`, bytes);
    await prune(env.DUMPS);
    return json({});
}
