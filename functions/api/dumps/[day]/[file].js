import { member, visitor } from '../../../../lib/auth.js';
import { file, key } from '../../../../lib/dumps.js';
import { fail, json } from '../../../../lib/http.js';

function name(params) {
    const value = `${params.day}/${params.file}`;
    return key.test(value) ? value : null;
}

export async function onRequestGet({ request, env, params }) {
    const user = await visitor(request, env);
    if (!user || user.role !== 'admin') {
        return fail(403, 'Only admins can see crash reports.');
    }
    const target = name(params);
    const object = target && env.DUMPS && (await env.DUMPS.get(target));
    if (!object) {
        return fail(404, "There's no such crash report.");
    }
    return new Response(object.body, {
        headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Disposition': `attachment; filename="${file(target)}"`,
            'Cache-Control': 'no-store',
        },
    });
}

export async function onRequestDelete({ request, env, params }) {
    const user = await member(request, env);
    if (!user || user.role !== 'admin') {
        return fail(403, 'Only admins can do that.');
    }
    const target = name(params);
    if (!target || !env.DUMPS) {
        return fail(404, "There's no such crash report.");
    }
    await env.DUMPS.delete(target);
    return json({});
}
