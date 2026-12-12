#!/usr/bin/env bash
# Range le site dans la branche gh-pages, que GitHub Pages publie :
#   - la branche par défaut (main) à la racine            → https://<compte>.github.io/<dépôt>/
#   - chaque autre branche dans preview/<branche>/          → https://<compte>.github.io/<dépôt>/preview/<branche>/
# Usage : pages.sh publish <branche> <dossier du jeu>   |   pages.sh remove <branche>
# Variables : GH_TOKEN, GITHUB_REPOSITORY (fournies par GitHub Actions), DEFAULT_BRANCH (main), MAX_PREVIEWS (2).
set -uo pipefail
MODE="$1"; BRANCH="$2"; SRC="${3:-}"
DEFAULT="${DEFAULT_BRANCH:-main}"
# chaque copie du jeu pèse ~230 Mo et un site GitHub Pages ne doit pas dépasser 1 Go
MAX_PREVIEWS="${MAX_PREVIEWS:-2}"
URL="${PAGES_REMOTE:-https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}.git}"
OWNER="${GITHUB_REPOSITORY%%/*}"; NAME="${GITHUB_REPOSITORY#*/}"
SITE_URL="https://${OWNER,,}.github.io/${NAME}"
SHA="${GITHUB_SHA:-}"
slug() { printf '%s' "$1" | sed -e 's#[^A-Za-z0-9._-]#-#g'; }
SLUG="$(slug "$BRANCH")"

if [ "$MODE" = publish ] && [ ! -f "$SRC/index.html" ]; then echo "::error::$SRC/index.html introuvable"; exit 1; fi

# la page qui liste les aperçus en cours : <site>/preview/
write_index() {
  local f=site/preview/index.html
  {
    printf '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    printf '<title>Aperçus</title><style>body{font:16px system-ui,sans-serif;margin:24px auto;max-width:640px;padding:0 16px;background:#111;color:#eee}'
    printf 'a{color:#7cf}li{margin:10px 0}small{color:#999}</style></head><body><h1>Aperçus des branches</h1>'
    printf '<p><a href="../">Version officielle (main)</a></p><ul>'
    for d in site/preview/*/; do
      [ -d "$d" ] || continue
      local n b c t
      n="$(basename "$d")"; b="$(sed -n 1p "$d/.apercu" 2>/dev/null)"; c="$(sed -n 2p "$d/.apercu" 2>/dev/null)"; t="$(sed -n 3p "$d/.apercu" 2>/dev/null)"
      printf '<li><a href="%s/">%s</a> <small>%s · %s</small></li>' "$n" "${b:-$n}" "${c:0:7}" "$( [ -n "$t" ] && date -u -d "@$t" '+%d/%m/%Y %H:%M UTC' )"
    done
    printf '</ul></body></html>\n'
  } > "$f"
}

work() {
  rm -rf site
  if git ls-remote --exit-code --heads "$URL" gh-pages >/dev/null 2>&1; then
    git clone -q --depth 1 --branch gh-pages --single-branch "$URL" site || return 1
  else
    mkdir site && git -C site init -q -b gh-pages && git -C site remote add origin "$URL" || return 1
  fi
  if [ "$MODE" = publish ]; then
    if [ "$BRANCH" = "$DEFAULT" ]; then
      find site -mindepth 1 -maxdepth 1 ! -name .git ! -name preview -exec rm -rf {} +
      cp -a "$SRC/." site/ || return 1
    else
      rm -rf "site/preview/$SLUG" && mkdir -p "site/preview/$SLUG" || return 1
      cp -a "$SRC/." "site/preview/$SLUG/" || return 1
      printf '%s\n%s\n%s\n' "$BRANCH" "$SHA" "$(date -u +%s)" > "site/preview/$SLUG/.apercu"
    fi
  else
    rm -rf "site/preview/$SLUG"
  fi
  if [ -d site/preview ]; then
    # on retire les aperçus des branches supprimées (par exemple après les avoir mises dans main)
    local live
    live="$(git ls-remote --heads "$URL" | sed 's#.*refs/heads/##' | while read -r b; do slug "$b"; echo; done)" || return 1
    for d in site/preview/*/; do
      [ -d "$d" ] || continue
      grep -qxF "$(basename "$d")" <<<"$live" || rm -rf "$d"
    done
    # et pas plus de MAX_PREVIEWS aperçus : les plus anciens partent
    for d in site/preview/*/; do
      [ -d "$d" ] || continue
      printf '%s %s\n' "$(sed -n 3p "$d/.apercu" 2>/dev/null || echo 0)" "$(basename "$d")"
    done | sort -rn | tail -n +$((MAX_PREVIEWS + 1)) | while read -r _ n; do
      [ "$n" = "$SLUG" ] || rm -rf "site/preview/$n"
    done
    if compgen -G 'site/preview/*/' >/dev/null; then write_index; else rm -rf site/preview; fi
  fi
  touch site/.nojekyll
  git -C site add -A || return 1
  if git -C site diff --cached --quiet; then echo "Rien de nouveau à publier."; return 0; fi
  git -C site -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -q -m "Pages : $MODE $BRANCH ${SHA:0:7}" || return 1
  git -C site push -q origin HEAD:gh-pages || return 1
}

ok=0
for i in 1 2 3 4 5; do
  if work; then ok=1; break; fi
  echo "La branche gh-pages a bougé ou le réseau a coupé : nouvel essai dans $((i * 10)) s"
  sleep $((i * 10))
done
[ "$ok" = 1 ] || { echo "::error::Publication impossible"; exit 1; }

if [ "$MODE" = publish ]; then
  if [ "$BRANCH" = "$DEFAULT" ]; then LINK="$SITE_URL/"; else LINK="$SITE_URL/preview/$SLUG/"; fi
  echo "Lien : $LINK (en ligne une à deux minutes après la fin de « pages build and deployment »)"
  [ -n "${GITHUB_STEP_SUMMARY:-}" ] && printf '### 🎮 %s\n\nBranche `%s`, commit `%s`. Le lien marche une à deux minutes après la fin de « pages build and deployment ».\n' "$LINK" "$BRANCH" "${SHA:0:7}" >> "$GITHUB_STEP_SUMMARY"
else
  echo "Aperçu retiré : $SITE_URL/preview/$SLUG/"
fi
exit 0
