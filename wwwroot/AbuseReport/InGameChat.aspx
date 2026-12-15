<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Report Abuse</title>
    <meta name="color-scheme" content="light" />
    <link rel="preload" href="/fonts/ComicNeue-Bold.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/css/app.css" />
    <link rel="icon" type="image/png" href="/images/logo.png" />
</head>

<body>
    <form id="report" class="dialog">
        <label for="comment">What happened?</label>
        <textarea id="comment" maxlength="500" required></textarea>
        <p class="note">The chat log from this game goes along with it, so the admins can read it for themselves.</p>
        <p id="error" role="alert" hidden></p>
        <div class="buttons">
            <button type="button" id="cancel" class="link">Cancel</button>
            <button type="submit" class="play small">Send</button>
        </div>
    </form>
    <script src="/js/dialog.js"></script>
</body>

</html>
