const error = document.getElementById('error');

function run(action) {
    try {
        action();
        window.close();
    } catch (failure) {
        const host = window.external || {};
        const inside = typeof host.ExecScript === 'function' || typeof host.GetApp === 'function';
        error.textContent = inside ? failure.message : 'This only works from inside OpenRBX.';
        error.hidden = false;
    }
}

const report = document.getElementById('report');
if (report) {
    report.addEventListener('submit', (event) => {
        event.preventDefault();
        const comment = document.getElementById('comment').value;
        run(() => window.external.ExecScript('game:GetService("Players"):ReportAbuse(nil, ...)', comment));
    });
    document.getElementById('cancel').addEventListener('click', () => window.close());
}

const crash = document.getElementById('crash');
if (crash) {
    document.getElementById('send').addEventListener('click', () => {
        run(() => window.external.GetApp().SendErrorFiles(`${location.origin}/Error/Dmp.ashx`));
    });
    document.getElementById('discard').addEventListener('click', () => run(() => window.external.GetApp().DeleteErrorFiles()));
}
