export const lifetime = 180;

export function endpoint(value) {
    if (typeof value !== 'string' || value.length > 259) {
        return null;
    }
    const match = /^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+)(?::([1-9][0-9]{0,4}))?$/.exec(value.toLowerCase());
    if (!match || match[1].length > 253) {
        return null;
    }
    const port = match[2] ? Number(match[2]) : 443;
    return port <= 65535 ? { host: match[1], port } : null;
}
