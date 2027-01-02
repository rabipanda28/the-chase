#!/bin/bash
# Puts the finished build (dist/) on the public web page, rabipanda28.github.io/the-chase. Run after `npx vite build` and the checks.
# The gh-pages branch holds only the newest build, as one commit, so the repository does not grow by 20 MB each release.
set -e; cd "$(dirname "$0")/.."; V=$(node -p "require('./package.json').version"); T=$(mktemp -d)
cp -r dist/. "$T"; touch "$T/.nojekyll"
U=$(git remote get-url origin); N=$(git config user.name); M=$(git config user.email); OLD=$(git ls-remote origin refs/heads/gh-pages | cut -f1)
cd "$T"; git init -q -b gh-pages; git -c user.name="$N" -c user.email="$M" add -A; git -c user.name="$N" -c user.email="$M" commit -qm "v$V"
git push -q --force-with-lease="gh-pages:$OLD" "$U" gh-pages; cd /; rm -rf "$T"; echo "gh-pages: v$V"
