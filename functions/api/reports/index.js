import { visitor } from '../../../lib/auth.js';
import { fail, json, page } from '../../../lib/http.js';

const size = 20;

export async function onRequestGet({ request, env }) {
    const user = await visitor(request, env);
    if (!user || user.role !== 'admin') {
        return fail(403, 'Only admins can see reports.');
    }
    const number = page(request);
    const [count, reports] = await env.DB.batch([
        env.DB.prepare('SELECT COUNT(*) AS count FROM reports'),
        env.DB.prepare(
            `SELECT r.id, r.server_id AS server, r.server_name AS name, r.comment, r.messages, r.created AS at,
                    s.id IS NOT NULL AS listed, COALESCE(s.hidden, 0) AS hidden
             FROM reports r LEFT JOIN servers s ON s.id = r.server_id
             ORDER BY r.id DESC LIMIT ? OFFSET ?`
        ).bind(size, (number - 1) * size),
    ]);
    return json({
        page: number,
        pages: Math.max(1, Math.ceil(count.results[0].count / size)),
        reports: reports.results.map((report) => ({
            ...report,
            messages: JSON.parse(report.messages),
            listed: report.listed === 1,
            hidden: report.hidden === 1,
        })),
    });
}
