#!/usr/bin/env python3
"""Publie le jeu sur la branche gh-pages (GitHub Pages).

  branche par défaut (main)  ->  https://<compte>.github.io/<dépôt>/
  toute autre branche        ->  https://<compte>.github.io/<dépôt>/preview/<branche>/
  liste des previews         ->  https://<compte>.github.io/<dépôt>/preview/

- Le site, c'est le dossier game/ : le jeu tel quel, sans compilation.
- gh-pages ne garde qu'un seul commit : le dépôt ne grossit pas à chaque déploiement.
- Deux déploiements en même temps ne s'écrasent pas : l'envoi se fait avec --force-with-lease
  et on recommence sur la dernière version de gh-pages si quelqu'un est passé entre-temps.
- Les previews des branches qui n'existent plus sont effacées à chaque passage.
- Une copie du jeu pèse environ 230 Mo et un site GitHub Pages ne doit pas dépasser 1 Go :
  on garde au plus MAX_PREVIEWS previews en ligne (2 par défaut), les plus récentes.

Utilisation (GitHub Actions, voir .github/workflows/pages.yml) :
  python3 tools/pages.py deploy --branch <nom>     publie la branche (code du dossier courant)
  python3 tools/pages.py prune                     efface les previews des branches supprimées
Variables : GITHUB_REPOSITORY, GH_TOKEN, DEFAULT_BRANCH (main par défaut), MAX_PREVIEWS (2),
            PAGES_REMOTE (dépôt git à utiliser à la place de GitHub, pour les tests).
"""
import argparse
import base64
import datetime
import html
import json
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unicodedata
import urllib.error
import urllib.request

PAGES_BRANCH = 'gh-pages'
PREVIEW_DIR = 'preview'
SITE_DIR = 'game'                      # le dossier publié
MAX_PREVIEWS = max(1, int(os.environ.get('MAX_PREVIEWS') or 2))

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
REPO = os.environ.get('GITHUB_REPOSITORY', 'adrien426/GTA6')
DEFAULT_BRANCH = os.environ.get('DEFAULT_BRANCH') or 'main'
TOKEN = os.environ.get('GH_TOKEN', '')
LOCAL_TEST = bool(os.environ.get('PAGES_REMOTE'))


# ---------------------------------------------------------------- utilitaires

def log(*a):
    print(*a, flush=True)


def annotate(kind, msg):
    """Avertissement visible sur la page du run GitHub Actions."""
    if os.environ.get('GITHUB_ACTIONS'):
        print(f'::{kind}::' + msg.replace('%', '%25').replace('\r', '').replace('\n', '%0A'), flush=True)
    else:
        log(f'[{kind}] {msg}')


def git(*args, cwd, check=True):
    r = subprocess.run(['git', *args], cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError(f'git {" ".join(args)} : {r.stderr.strip() or r.stdout.strip()}')
    return r


def slug(branch):
    """feature/Météo v2 -> feature-meteo-v2 : un nom de dossier sûr pour l'adresse de la preview."""
    s = unicodedata.normalize('NFKD', branch).encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'[^a-z0-9_-]+', '-', s).strip('-_')
    return s or 'branche'


def site_base():
    """Adresse du site, calculée à partir du nom du dépôt."""
    owner, name = REPO.split('/', 1)
    if name.lower() == f'{owner.lower()}.github.io':
        return f'https://{owner.lower()}.github.io/'
    return f'https://{owner.lower()}.github.io/{name}/'


def write_output(key, value):
    path = os.environ.get('GITHUB_OUTPUT')
    if path:
        with open(path, 'a', encoding='utf-8') as f:
            f.write(f'{key}={value}\n')


def write_summary(md):
    path = os.environ.get('GITHUB_STEP_SUMMARY')
    if path:
        with open(path, 'a', encoding='utf-8') as f:
            f.write(md + '\n')
    else:
        log(md)


# ---------------------------------------------------------------- contenu du site

def build_site(out, branch, is_main, sha, message):
    """Copie le jeu (game/) dans out/, avec version.json (branche, commit, date)."""
    src_root = os.path.join(ROOT, SITE_DIR)
    if not os.path.isfile(os.path.join(src_root, 'index.html')):
        raise SystemExit(f'{SITE_DIR}/index.html introuvable : rien à publier.')
    os.makedirs(out)
    for name in sorted(os.listdir(src_root)):
        if name.startswith('.'):
            continue
        if name == PREVIEW_DIR:
            raise SystemExit(f'Le dossier {SITE_DIR}/{PREVIEW_DIR}/ est réservé aux previews : renomme-le.')
        src, dst = os.path.join(src_root, name), os.path.join(out, name)
        if os.path.isdir(src):
            shutil.copytree(src, dst)
        else:
            shutil.copy2(src, dst)

    index = os.path.join(out, 'index.html')
    if not is_main:
        with open(index, encoding='utf-8') as f:
            page = f.read()
        page = re.sub(r'<title>(.*?)</title>',
                      lambda m: f'<title>{m.group(1)} · preview {html.escape(branch)}</title>', page, count=1)
        with open(index, 'w', encoding='utf-8') as f:
            f.write(page)

    info = {'branch': branch, 'commit': sha, 'message': message,
            'date': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}
    with open(os.path.join(out, 'version.json'), 'w', encoding='utf-8') as f:
        json.dump(info, f, ensure_ascii=False, indent=1)


def preview_info(pdir, name):
    """version.json d'une preview ; les anciennes previews (avant tools/pages.py) ont un fichier .apercu."""
    vfile = os.path.join(pdir, name, 'version.json')
    if os.path.isfile(vfile):
        try:
            with open(vfile, encoding='utf-8') as f:
                return json.load(f)
        except (OSError, ValueError):
            pass
    old = os.path.join(pdir, name, '.apercu')
    if os.path.isfile(old):
        with open(old, encoding='utf-8') as f:
            lines = f.read().splitlines() + ['', '', '']
        try:
            date = datetime.datetime.fromtimestamp(int(lines[2]), datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        except ValueError:
            date = ''
        return {'branch': lines[0] or name, 'commit': lines[1], 'message': '', 'date': date}
    return {'branch': name, 'commit': '', 'message': '', 'date': ''}


def preview_index(wt):
    """(Re)crée preview/index.html : la liste des previews en ligne."""
    pdir = os.path.join(wt, PREVIEW_DIR)
    rows = []
    for name in os.listdir(pdir):
        if os.path.isdir(os.path.join(pdir, name)):
            v = preview_info(pdir, name)
            rows.append((v.get('date', ''), name, v))
    rows.sort(reverse=True)
    items = '\n'.join(
        f'<li><a href="{html.escape(name)}/?v={html.escape(v.get("commit", "")[:7])}">{html.escape(v.get("branch", name))}</a>'
        f'<span>{html.escape(v.get("message", ""))}</span>'
        f'<small>{html.escape(v.get("date", "").replace("T", " ").rstrip("Z"))} UTC · {html.escape(v.get("commit", "")[:7])}</small></li>'
        for _, name, v in rows) or '<li><span>Aucune preview pour le moment.</span></li>'
    page = f'''<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GTA6 · previews</title><meta name="robots" content="noindex">
<style>
:root{{--bg:#f4f5f7;--fg:#111418;--mut:#5b6472;--card:#fff;--line:#dfe3e8;--acc:#e0285a}}
@media (prefers-color-scheme:dark){{:root{{--bg:#07090d;--fg:#f2f4f7;--mut:#aab4c2;--card:#10151d;--line:#1f2733;--acc:#ff4f86}}}}
body{{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}}
main{{max-width:760px;margin:0 auto;padding:32px 16px}}
h1{{font-size:28px;margin:0 0 4px}} p{{color:var(--mut);margin:0 0 24px}}
a{{color:var(--acc);font-weight:600}}
ul{{list-style:none;padding:0;margin:0;display:grid;gap:10px}}
li{{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;display:grid;gap:2px}}
li span{{overflow-wrap:anywhere}} small{{color:var(--mut)}}
</style></head><body><main>
<h1>🎮 GTA6 · previews</h1>
<p>Une version du jeu par branche (au plus {MAX_PREVIEWS} en ligne). Version principale : <a href="../">jouer</a>.</p>
<ul>
{items}
</ul>
</main></body></html>
'''
    with open(os.path.join(pdir, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(page)


def prune(wt, branches, keep=None):
    """Efface les previews des branches supprimées, puis les plus anciennes au-delà de MAX_PREVIEWS
    (la preview « keep », celle qu'on vient de publier, reste toujours). Renvoie les noms effacés."""
    pdir = os.path.join(wt, PREVIEW_DIR)
    if not os.path.isdir(pdir):
        return []
    live = {slug(b) for b in branches if b not in (DEFAULT_BRANCH, PAGES_BRANCH)}
    dirs = [n for n in sorted(os.listdir(pdir)) if os.path.isdir(os.path.join(pdir, n))]
    gone = [n for n in dirs if n not in live]
    rest = sorted((n for n in dirs if n in live), key=lambda n: (n == keep, preview_info(pdir, n).get('date', '')), reverse=True)
    gone += rest[MAX_PREVIEWS:]
    for n in gone:
        shutil.rmtree(os.path.join(pdir, n))
    if not any(os.path.isdir(os.path.join(pdir, n)) for n in os.listdir(pdir)):
        shutil.rmtree(pdir)
    else:
        preview_index(wt)
    return gone


def clear_root(wt):
    """Vide la racine de gh-pages sauf .git et les previews (pour y mettre la nouvelle version de main)."""
    for name in os.listdir(wt):
        if name in ('.git', PREVIEW_DIR):
            continue
        p = os.path.join(wt, name)
        if os.path.isdir(p) and not os.path.islink(p):
            shutil.rmtree(p)
        else:
            os.remove(p)


def copy_into(src, dst):
    os.makedirs(dst, exist_ok=True)
    for name in os.listdir(src):
        s, d = os.path.join(src, name), os.path.join(dst, name)
        if os.path.isdir(s):
            shutil.copytree(s, d)
        else:
            shutil.copy2(s, d)


# ---------------------------------------------------------------- gh-pages

def remote_url():
    return os.environ.get('PAGES_REMOTE') or f'https://github.com/{REPO}.git'


def open_worktree():
    wt = tempfile.mkdtemp(prefix='gh-pages-')
    git('init', '-q', cwd=wt)
    git('config', 'user.name', 'github-actions[bot]', cwd=wt)
    git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com', cwd=wt)
    url = remote_url()
    if TOKEN and url.startswith('https://github.com/'):
        auth = base64.b64encode(f'x-access-token:{TOKEN}'.encode()).decode()
        git('config', 'http.https://github.com/.extraheader', f'AUTHORIZATION: basic {auth}', cwd=wt)
    git('remote', 'add', 'origin', url, cwd=wt)
    return wt


def remote_branches(wt):
    out = git('ls-remote', '--heads', 'origin', cwd=wt).stdout
    return [line.split('refs/heads/', 1)[1] for line in out.splitlines() if 'refs/heads/' in line]


def publish(change, message, attempts=6):
    """Applique change(worktree, branches) sur la dernière version de gh-pages et l'envoie.
    Renvoie (commit publié, a_changé)."""
    wt = open_worktree()
    try:
        for attempt in range(1, attempts + 1):
            branches = remote_branches(wt)
            if PAGES_BRANCH in branches:
                git('fetch', '-q', '--depth=1', '--no-tags', 'origin',
                    f'+refs/heads/{PAGES_BRANCH}:refs/remotes/origin/{PAGES_BRANCH}', cwd=wt)
                base = git('rev-parse', f'refs/remotes/origin/{PAGES_BRANCH}', cwd=wt).stdout.strip()
                git('checkout', '-q', '-f', '--detach', base, cwd=wt)
            else:
                base = ''
                git('read-tree', '--empty', cwd=wt)
            git('clean', '-qfdx', cwd=wt)

            change(wt, branches)
            with open(os.path.join(wt, '.nojekyll'), 'w'):
                pass
            git('add', '-A', cwd=wt)
            tree = git('write-tree', cwd=wt).stdout.strip()
            if base and tree == git('rev-parse', f'{base}^{{tree}}', cwd=wt).stdout.strip():
                log('gh-pages est déjà à jour.')
                return base, False
            commit = git('commit-tree', tree, '-m', message, cwd=wt).stdout.strip()
            r = git('push', '-q', f'--force-with-lease=refs/heads/{PAGES_BRANCH}:{base}', 'origin',
                    f'{commit}:refs/heads/{PAGES_BRANCH}', cwd=wt, check=False)
            if r.returncode == 0:
                log(f'gh-pages mis à jour ({commit[:7]}).')
                return commit, True
            log(f'Envoi refusé (essai {attempt}/{attempts}), quelqu\'un a publié en même temps : on recommence.\n'
                f'{r.stderr.strip()}')
            time.sleep(attempt * 2 + random.random() * 3)
        raise SystemExit('Impossible de mettre à jour gh-pages après plusieurs essais.')
    finally:
        shutil.rmtree(wt, ignore_errors=True)


# ---------------------------------------------------------------- GitHub Pages

def api(path):
    base = os.environ.get('GITHUB_API_URL', 'https://api.github.com')
    req = urllib.request.Request(f'{base}/repos/{REPO}{path}', headers={
        'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'gta6-pages'})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception as e:  # réseau
        log(f'API Pages injoignable : {e}')
        return 0, None


SETUP_HINT = ('Settings → Pages → Build and deployment → Source : « Deploy from a branch » → '
              f'Branch : « {PAGES_BRANCH} » et « / (root) » → Save')


def check_pages():
    """Vérifie que GitHub Pages publie bien gh-pages. Renvoie (adresse du site, problème ou None)."""
    if LOCAL_TEST or not TOKEN:
        return site_base(), 'test local : vérification de GitHub Pages sautée'
    status, info = api('/pages')
    if status == 404:
        return site_base(), f'GitHub Pages n’est pas activé sur ce dépôt. Réglage unique : {SETUP_HINT}'
    if status != 200 or not info:
        return site_base(), None  # pas le droit de lire la config : on suppose que c'est bon
    url = (info.get('html_url') or site_base()).rstrip('/') + '/'
    src = info.get('source') or {}
    if info.get('build_type') == 'workflow':
        return url, f'GitHub Pages est réglé sur « GitHub Actions ». Réglage unique : {SETUP_HINT}'
    if src.get('branch') != PAGES_BRANCH or src.get('path', '/') != '/':
        return url, (f'GitHub Pages publie la branche « {src.get("branch")} » {src.get("path", "/")} au lieu de '
                     f'« {PAGES_BRANCH} » : les previews ne sont pas en ligne. Réglage unique : {SETUP_HINT}')
    return url, None


def wait_online(url, sha, timeout):
    """Attend que GitHub Pages serve ce commit (url/version.json)."""
    if timeout <= 0:
        return False
    log(f'Attente de la mise en ligne de {url} …')
    end = time.time() + timeout
    while time.time() < end:
        try:
            req = urllib.request.Request(f'{url}version.json?nocache={random.randrange(1 << 30)}',
                                         headers={'Cache-Control': 'no-cache', 'User-Agent': 'gta6-pages'})
            with urllib.request.urlopen(req, timeout=20) as r:
                if json.load(r).get('commit') == sha:
                    return True
        except Exception:
            pass
        time.sleep(10)
    return False


# ---------------------------------------------------------------- commandes

def head_info():
    r = git('log', '-1', '--format=%H%n%s', cwd=ROOT, check=False)
    lines = r.stdout.splitlines() if r.returncode == 0 else []
    return (lines[0] if lines else ''), (lines[1] if len(lines) > 1 else '')


def cmd_deploy(a):
    sha, subject = head_info()
    sha = a.sha or sha
    branch = a.branch
    is_main = branch == DEFAULT_BRANCH
    target = '' if is_main else f'{PREVIEW_DIR}/{slug(branch)}'
    tmp = tempfile.mkdtemp(prefix='site-')
    try:
        site = os.path.join(tmp, 'site')
        build_site(site, branch, is_main, sha, a.message or subject)

        def change(wt, branches):
            if is_main:
                clear_root(wt)
                copy_into(site, wt)
            else:
                dst = os.path.join(wt, target)
                if os.path.isdir(dst):
                    shutil.rmtree(dst)
                copy_into(site, dst)
            if DEFAULT_BRANCH in branches:  # garde-fou : liste des branches incomplète -> on n'efface rien
                gone = prune(wt, branches + [branch], keep=None if is_main else slug(branch))
                if gone:
                    log('Previews effacées (branches supprimées ou trop anciennes) : ' + ', '.join(gone))
            elif not is_main:
                preview_index(wt)

        label = 'main' if is_main else f'preview {slug(branch)}'
        publish(change, f'GTA6 · {label} ({sha[:7]})')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    base, problem = check_pages()
    url = base + (target + '/' if target else '')
    play = f'{url}?v={sha[:7]}'
    write_output('url', play)
    online = False
    if problem:
        annotate('warning', problem)
    else:
        online = wait_online(url, sha, a.wait)
        if not online and a.wait > 0:
            annotate('warning', f'Pas encore en ligne après {a.wait} s : GitHub Pages met parfois plus longtemps. '
                                f'Réessaie le lien dans une minute.')

    title = 'version principale' if is_main else f'preview « {branch} »'
    lines = [f'### 🎮 GTA6 · {title}', '',
             f'**[▶ Jouer à cette version]({play})**  ', f'`{play}`', '',
             f'- Branche `{branch}` · commit `{sha[:7]}`' + (f' · {subject}' if subject else ''),
             f'- Toutes les previews : {base}{PREVIEW_DIR}/',
             f'- Statut : {"✅ en ligne" if online else ("⚠️ " + problem if problem else "⏳ publication en cours")}']
    write_summary('\n'.join(lines))
    annotate('notice', f'{title} : {play}')


def cmd_prune(a):
    gone_all = []

    def change(wt, branches):
        if DEFAULT_BRANCH not in branches:
            log('Liste des branches incomplète : rien n’est effacé.')
            return
        gone_all[:] = prune(wt, branches)

    publish(change, 'GTA6 · nettoyage des previews')
    msg = ('Previews effacées : ' + ', '.join(gone_all)) if gone_all else 'Aucune preview à effacer.'
    log(msg)
    write_summary(f'### 🎮 GTA6 · nettoyage\n\n{msg}')


def main():
    p = argparse.ArgumentParser(description='Publication de GTA6 sur GitHub Pages (gh-pages).')
    sub = p.add_subparsers(dest='cmd', required=True)
    d = sub.add_parser('deploy', help='publie la branche courante')
    d.add_argument('--branch', required=True, help='nom de la branche publiée')
    d.add_argument('--sha', default='', help='commit publié (par défaut : HEAD)')
    d.add_argument('--message', default='', help='description (par défaut : message du commit)')
    d.add_argument('--wait', type=int, default=0 if LOCAL_TEST else 300,
                   help='secondes d’attente de la mise en ligne (0 = ne pas attendre)')
    sub.add_parser('prune', help='efface les previews des branches supprimées')
    a = p.parse_args()
    {'deploy': cmd_deploy, 'prune': cmd_prune}[a.cmd](a)


if __name__ == '__main__':
    main()
