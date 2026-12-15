let loading;

function load() {
    loading ??= new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.onload = () => resolve(window.turnstile);
        script.onerror = () => {
            loading = undefined;
            script.remove();
            reject(new Error('Turnstile did not load'));
        };
        document.head.append(script);
    });
    return loading;
}

export async function render(element, sitekey, target) {
    const turnstile = await load();
    return turnstile.render(element, {
        sitekey,
        theme: 'dark',
        callback: (token) => target.invokeMethodAsync('Receive', token),
        'expired-callback': () => target.invokeMethodAsync('Receive', ''),
    });
}

export function reset(widget) {
    window.turnstile.reset(widget);
}

export function remove(widget) {
    window.turnstile.remove(widget);
}
