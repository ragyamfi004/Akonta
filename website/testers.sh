#!/bin/bash
# Makes the testers' version of the app in the folder given: a copy of app/ with its own name and its own saved copies.
set -e
cd "$(dirname "$0")/.."
rm -rf "$1"; cp -r app "$1"
sed -i 's/const VERSION = "akonta-/const VERSION = "testers-/; s/VERSION === "akonta-dev"/VERSION === "testers-dev"/' "$1/sw.js"
sed -i 's/"name": "Akontaa"/"name": "Akontaa testers"/; s/"short_name": "Akontaa"/"short_name": "Testers"/' "$1/manifest.webmanifest"
sed -i 's/<title>Akontaa</<title>Akontaa testers</; s/<head>/<head>\n<meta name="robots" content="noindex">/' "$1/index.html"
grep -q 'const VERSION = "testers-' "$1/sw.js"
