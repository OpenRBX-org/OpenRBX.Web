import { fail } from '../../lib/http.js';

export function onRequest() {
    return fail(404, "There's nothing at this address.");
}
