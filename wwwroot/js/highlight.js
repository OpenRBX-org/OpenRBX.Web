import hljs from './highlight/core.min.js';
import bash from './highlight/bash.min.js';
import json from './highlight/json.min.js';
import lua from './highlight/lua.min.js';
import xml from './highlight/xml.min.js';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('json', json);
hljs.registerLanguage('lua', lua);
hljs.registerLanguage('xml', xml);

export function highlight(element) {
    for (const block of element.querySelectorAll('pre > code')) {
        const language = /\blanguage-(\S+)/.exec(block.className);
        if (language && hljs.getLanguage(language[1])) {
            block.innerHTML = hljs.highlight(block.textContent, { language: language[1] }).value;
        }
    }
}
