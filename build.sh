#!/bin/sh
set -e
curl -sSL https://dot.net/v1/dotnet-install.sh > dotnet-install.sh
chmod +x dotnet-install.sh
./dotnet-install.sh -c 11.0 -InstallDir ./dotnet
./dotnet/dotnet --version
git clone --depth 1 https://github.com/OpenRBX-org/OpenRBX.Docs docs-source
./dotnet/dotnet publish -c Release -o output -p:DocsPath=docs-source/docs
curl -sSfL https://github.com/OpenRBX-org/OpenRBX/releases/download/continuous/openrbx-player-web.zip > player.zip
unzip -j -o player.zip 'Player/*' -d output/wwwroot
{
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
    {
        printf '%s\n' '' games download forum news privacy
        find docs-source/docs -name '*.md' | sed -e 's|^docs-source/docs/|wiki/|' -e 's|index\.md$||' -e 's|\.md$||'
        find wwwroot/news -name '*.md' | sed -e 's|^wwwroot/||' -e 's|\.md$||'
    } | sort -u | sed 's|.*|<url><loc>https://openrbx.com/&</loc></url>|'
    echo '</urlset>'
} > output/wwwroot/sitemap.xml
