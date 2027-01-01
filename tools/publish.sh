#!/usr/bin/env bash
# Commit one part of the site in small batches, then push one commit at a time so no single push is large.
#   PART is one of: site  reels-1  stories-1  stories-2
#   bash tools/publish.sh PART             show the plan, change nothing
#   bash tools/publish.sh PART --commit    make the commits on this computer only
#   bash tools/publish.sh PART --push      push the commits that are not on GitHub yet
set -euo pipefail
part=${1:-}; mode=${2:-}; MAX=$((40*1024*1024)); root=$(cd "$(dirname "$0")/.." && pwd)
case "$part" in
  site) dir=$root; remote=git@github.com:kavanamaali/kavanamaali.github.io.git ;;
  reels-1|stories-1|stories-2) dir=$root/$part; remote=git@github.com:kavanamaali/$part.git ;;
  *) echo "Usage: bash tools/publish.sh site|reels-1|stories-1|stories-2 [--commit|--push]"; exit 1 ;;
esac
case "$mode" in ''|--commit|--push) ;; *) echo "Unknown option $mode"; exit 1 ;; esac
cd "$dir"; mkdir -p "$root/.cache"; batches=$root/.cache/publish-$part.tsv

if [ "$mode" = --push ]; then
  [ -d .git ] || { echo "Nothing to push: run with --commit first."; exit 1; }
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "$remote"
  git fetch -q origin
  if git rev-parse -q --verify origin/main >/dev/null; then range=origin/main..HEAD; else range=HEAD; fi
  mapfile -t todo < <(git rev-list --reverse "$range")
  n=0; for c in "${todo[@]}"; do git push -q origin "$c:refs/heads/main"; n=$((n+1)); echo "Pushed $n of ${#todo[@]}: $(git log -1 --format=%s "$c")"; done
  echo "Everything is on GitHub."; exit 0
fi

if [ "$mode" = --commit ]; then
  [ -d .git ] || git init -q -b main
  [ -n "${GIT_AUTHOR_EMAIL:-$(git config user.email || true)}" ] || { echo "Set your name and email first: git config user.name / user.email"; exit 1; }
fi

files() { # every new, changed or staged file, leaving out half-written videos
  if [ -d .git ]; then { git -c core.quotepath=off ls-files -o -m --exclude-standard; git -c core.quotepath=off diff --cached --name-only; } 2>/dev/null
  else find . -type f -printf '%P\n'; fi | { grep -vE '\.part(\.|$)' || true; } | { grep -E "${ONLY:-.}" || true; } | sort -u
}
files | tr '\n' '\0' | xargs -0 -r stat -c $'%s\t%n' | awk -F'\t' '
  { f=$2; split(f,p,"/")
    if (f ~ /^media\/videos\//) g="7\tvideos from " p[3]
    else if (f ~ /^media\/photos\//) g="5\tpost photos from " p[3]
    else if (f ~ /^media\//) g="6\t" (p[2]=="thumbs" ? "thumbnails" : p[2])
    else if (f ~ /^20[0-9][0-9]-[0-9][0-9]\//) g="5\tstories from " substr(p[1],1,4)
    else if (f ~ /^20[0-9][0-9]\//) g="5\treels from " p[1]
    else if (f ~ /^data\//) g="4\tcaptions and media lists"
    else if (f ~ /^tools\//) g="3\tbuild tools"
    else if (f ~ /^assets\// || f ~ /\.(html|xml|txt)$/) g="2\tpages, styles and scripts"
    else g="1\treadme and settings"
    print g "\t" $1 "\t" f }' | sort -t$'\t' -k1,1 -k2,2 -k4,4 | awk -F'\t' -v max=$MAX '
  { k=$1 $2; if (k!=last || s+$3>max) { b++; s=0; last=k } s+=$3; print b "\t" $2 "\t" $3 "\t" $4 }' > "$batches"

big=$(awk -F'\t' '$3>=100*1024*1024{print $4}' "$batches"); [ -z "$big" ] || { echo "Over GitHub's 100 MB file limit: $big"; exit 1; }
awk -F'\t' '{n[$1]++;s[$1]+=$3;l[$1]=$2;t+=$3;m=$1} END{for(i=1;i<=m;i++)printf "%3d. %-28s %5d files %7.1f MB\n",i,l[i],n[i],s[i]/1048576; printf "Total %d commits, %.0f MB\n",m,t/1048576}' "$batches"
[ "$mode" = --commit ] || { echo "Plan only. Add --commit to make these commits on this computer."; exit 0; }

last=$(tail -n1 "$batches" | cut -f1)
for b in $(seq 1 "${last:-0}"); do
  label=$(awk -F'\t' -v b="$b" '$1==b{print $2; exit}' "$batches")
  awk -F'\t' -v b="$b" '$1==b{print $4}' "$batches" | git -c core.safecrlf=false add --pathspec-from-file=-
  git commit -q -m "Add $label"; echo "Committed $b of $last: $label"
done
