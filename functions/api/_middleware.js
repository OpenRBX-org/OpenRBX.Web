import { fail } from '../../lib/http.js';

export async function onRequest(context) {
    let response;
    try {
        response = await context.next();
    } catch (error) {
        console.error(error);
        response = fail(500, 'Something went wrong on our end.');
    }
    response.headers.set('X-Content-Type-Options', 'nosniff');
    return response;
}
