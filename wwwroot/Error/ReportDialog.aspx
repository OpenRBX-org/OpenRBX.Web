<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Crash Report</title>
    <meta name="color-scheme" content="light" />
    <link rel="preload" href="/fonts/ComicNeue-Bold.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/css/app.css" />
    <link rel="icon" type="image/png" href="/images/logo.png" />
</head>

<body>
    <div id="crash" class="dialog">
        <p>OpenRBX crashed the last time it ran. Send us the crash report so we can fix it?</p>
        <p class="note">It's a memory dump and a log, which can hold chat and the addresses of servers you joined. We keep it for 30 days and only use it to fix crashes.</p>
        <p id="error" role="alert" hidden></p>
        <div class="buttons">
            <button type="button" id="discard" class="link">Don't Send</button>
            <button type="button" id="send" class="play small">Send</button>
        </div>
    </div>
    <script src="/js/dialog.js"></script>
</body>

</html>
