export function json(value, status = 200, headers = {}) {
    return new Response(JSON.stringify(value), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            ...headers,
        },
    });
}

export function fail(status, error) {
    return json({ error }, status);
}

export function sameOrigin(request) {
    return request.headers.get('Origin') === new URL(request.url).origin;
}

export function address(request) {
    const value = request.headers.get('CF-Connecting-IP') || '';
    return /^[0-9A-Fa-f:.]{2,45}$/.test(value) ? value.toLowerCase() : null;
}

export async function body(request) {
    if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
        return null;
    }
    const bytes = await read(request, 65536);
    if (!bytes) {
        return null;
    }
    try {
        const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
        return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
        return null;
    }
}

export async function read(request, limit) {
    if (!request.body) {
        return null;
    }
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) {
            break;
        }
        size += value.length;
        if (size > limit) {
            await reader.cancel();
            return null;
        }
        chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
    }
    return bytes;
}

export function text(value, minimum, maximum) {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.replace(/\r\n?/g, '\n').trim();
    const length = [...trimmed].length;
    return length >= minimum && length <= maximum && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(trimmed) ? trimmed : null;
}

export function line(value, minimum, maximum) {
    const result = text(value, minimum, maximum);
    return result !== null && !/[\n\t]/.test(result) ? result : null;
}

export function integer(value, minimum, maximum) {
    return Number.isInteger(value) && value >= minimum && value <= maximum ? value : null;
}

export function identifier(value) {
    return /^[1-9][0-9]{0,14}$/.test(value) ? Number(value) : null;
}

export function page(request) {
    const value = new URL(request.url).searchParams.get('page') || '1';
    return /^[1-9][0-9]{0,5}$/.test(value) ? Number(value) : 1;
}
