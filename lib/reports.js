const shape =
    /^<report userID="-?[0-9]{1,10}">\n\t<comment>([^<]*)<\/comment>\n\t<messages>((?:\n\t\t<message userID="-?[0-9]{1,10}">[^<]*<\/message>)*)(?:\n\t)?<\/messages>\n<\/report>$/;
const named = { lt: 60, gt: 62, amp: 38, quot: 34, apos: 39 };

function decode(value) {
    const bytes = [];
    for (const part of value.match(/&[^;]*;|[^&]+/g) || []) {
        if (part[0] !== '&') {
            for (const character of part) {
                bytes.push(character.charCodeAt(0));
            }
            continue;
        }
        const name = part.slice(1, -1);
        const code = /^#[0-9]{1,3}$/.test(name) ? Number(name.slice(1)) : named[name];
        if (code === undefined || code > 255) {
            return null;
        }
        bytes.push(code);
    }
    return new TextDecoder()
        .decode(new Uint8Array(bytes))
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
        .trim();
}

export function parse(bytes) {
    const text = new TextDecoder('ascii').decode(bytes);
    const match = /^[\x20-\x7e\t\n]*$/.test(text) && shape.exec(text);
    if (!match) {
        return null;
    }
    const comment = decode(match[1]);
    const messages = [...match[2].matchAll(/<message userID="-?[0-9]{1,10}">([^<]*)<\/message>/g)].map((message) => decode(message[1]));
    if (comment === null || [...comment].length > 1000 || messages.length > 200 || messages.some((message) => message === null)) {
        return null;
    }
    return { comment, messages: messages.filter((message) => message) };
}
