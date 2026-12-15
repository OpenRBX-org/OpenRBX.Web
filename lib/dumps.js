const kept = 30 * 86400000;

export const key = /^[0-9]{4}-[0-9]{2}-[0-9]{2}\/[0-9a-f]{16}-[A-Za-z0-9._-]{1,103}$/;

export function day(time) {
    return new Date(time).toISOString().slice(0, 10);
}

export function file(name) {
    return name.slice(28);
}

export async function prune(bucket) {
    const cutoff = day(Date.now() - kept);
    const listed = await bucket.list({ limit: 100 });
    const old = listed.objects.map((object) => object.key).filter((name) => name.slice(0, 10) < cutoff);
    if (old.length) {
        await bucket.delete(old);
    }
}
