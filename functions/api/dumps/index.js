import { visitor } from '../../../lib/auth.js';
import { file } from '../../../lib/dumps.js';
import { fail, json } from '../../../lib/http.js';

export async function onRequestGet({ request, env }) {
    const user = await visitor(request, env);
    if (!user || user.role !== 'admin') {
        return fail(403, 'Only admins can see crash reports.');
    }
    if (!env.DUMPS) {
        return fail(503, "Crash reports aren't set up yet.");
    }
    const dumps = [];
    let cursor;
    do {
        const listed = await env.DUMPS.list({ cursor, limit: 1000 });
        for (const object of listed.objects) {
            dumps.push({ key: object.key, name: file(object.key), size: object.size, at: Math.floor(object.uploaded.getTime() / 1000) });
        }
        cursor = listed.truncated ? listed.cursor : undefined;
    } while (cursor);
    return json({ dumps: dumps.sort((a, b) => b.at - a.at) });
}
