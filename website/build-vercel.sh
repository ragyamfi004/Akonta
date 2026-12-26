#!/bin/bash
# What Vercel runs (see vercel.json): the testers' version only, in public/testers/. The website and the app stay on GitHub Pages.
set -e
cd "$(dirname "$0")/.."
rm -rf public; mkdir public
bash website/testers.sh public/testers
# a new version whenever anything in app/ changes, so phones pick it up (see app/sw.js)
version=$(cd app && find . -type f | LC_ALL=C sort | xargs sha1sum | sha1sum | cut -c1-12)
sed -i "s/testers-dev\"; *$/testers-$version\";/" public/testers/sw.js
grep -q 'const VERSION = "testers-[0-9a-f]\{12\}"' public/testers/sw.js
