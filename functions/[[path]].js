import { identifier } from '../lib/http.js';

const pages = {
    '/games': ['Games', 'Servers that people are hosting right now.'],
    '/download': ['Download', 'Builds of the Player, the Studio and the server.'],
    '/forum': ['Forum', 'Get help, talk about OpenRBX and show off what you made.'],
    '/news': ['News', "What's new in OpenRBX."],
    '/privacy': ['Privacy Policy', 'What openrbx.com keeps about you, which is very little.'],
};

function excerpt(markdown) {
    const blocks = markdown
        .replace(/\r\n?/g, '\n')
        .replace(/^```[^]*?^```$/gm, '')
        .split(/\n{2,}/)
        .map((block) => block.trim());
    const lead = blocks.find((block) => block && !/^(#|>|\||!\[|[*+-] |\d+\. )/.test(block)) || '';
    const plain = lead
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[*`]/g, '')
        .replace(/\s+/g, ' ');
    return plain.length > 160 ? plain.slice(0, 160).replace(/\s+\S*$/, '') + '...' : plain;
}

async function article(env, url, file, suffix) {
    const response = await env.ASSETS.fetch(new URL(file, url));
    if (!response.ok || (response.headers.get('Content-Type') || '').startsWith('text/html')) {
        return null;
    }
    const text = await response.text();
    const front = /^---\r?\n([^]*?)\r?\n---\r?\n/.exec(text);
    const fields = {};
    for (const line of front ? front[1].split(/\r?\n/) : []) {
        const field = /^(\w+):\s*(.*?)\s*$/.exec(line);
        if (field) {
            fields[field[1]] = field[2].replace(/^(["'])(.*)\1$/, '$2');
        }
    }
    const name = fields.title || file.slice(file.lastIndexOf('/') + 1, -'.md'.length);
    return {
        name,
        title: name === suffix ? name : `${name} - ${suffix}`,
        description: excerpt(front ? text.slice(front[0].length) : text),
        image: fields.image && new URL(fields.image, new URL(file, url)).href,
    };
}

async function describe(env, url) {
    const path = url.pathname;
    if (pages[path]) {
        const [name, description] = pages[path];
        return { name, title: `${name} - OpenRBX`, description };
    }
    let match = /^\/forum\/thread\/([^/]+)$/.exec(path);
    if (match) {
        const id = identifier(match[1]);
        const thread =
            id &&
            (await env.DB.prepare(
                'SELECT t.title, (SELECT body FROM posts WHERE thread_id = t.id ORDER BY id LIMIT 1) AS body FROM threads t WHERE t.id = ?'
            )
                .bind(id)
                .first());
        return thread && { name: thread.title, title: `${thread.title} - OpenRBX Forum`, description: excerpt(thread.body || '') };
    }
    match = /^\/forum\/([^/]+)$/.exec(path);
    if (match) {
        const id = identifier(match[1]);
        const forum = id && (await env.DB.prepare('SELECT name, description FROM forums WHERE id = ?').bind(id).first());
        return forum && { name: forum.name, title: `${forum.name} - OpenRBX Forum`, description: forum.description };
    }
    match = /^\/news\/([^/.]+)$/.exec(path);
    if (match) {
        return article(env, url, `/news/${match[1]}.md`, 'OpenRBX');
    }
    if (path.startsWith('/wiki/')) {
        const page = path.slice('/wiki/'.length);
        return article(env, url, `/docs/${page}${page === '' || page.endsWith('/') ? 'index' : ''}.md`, 'OpenRBX Wiki');
    }
    return null;
}

function content(value) {
    return {
        element(element) {
            element.setAttribute('content', value);
        },
    };
}

export async function onRequestGet({ request, env, next }) {
    const response = await next();
    if (!(response.headers.get('Content-Type') || '').startsWith('text/html')) {
        return response;
    }
    let page = null;
    try {
        page = await describe(env, new URL(request.url));
    } catch (error) {
        console.error(error);
    }
    if (!page) {
        return response;
    }
    let rewriter = new HTMLRewriter()
        .on('title', {
            element(element) {
                element.setInnerContent(page.title);
            },
        })
        .on('meta[property="og:title"]', content(page.name));
    if (page.description) {
        rewriter = rewriter.on('meta[name="description"]', content(page.description)).on('meta[property="og:description"]', content(page.description));
    }
    if (page.image) {
        rewriter = rewriter.on('meta[property="og:image"]', content(page.image)).on('meta[name="twitter:card"]', content('summary_large_image'));
    }
    return rewriter.transform(response);
}
