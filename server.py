#!/usr/bin/env python3
"""Tiny local server for the CV Editor.

Serves the app and writes version files into the project's `versions/` folder,
so saving a version works automatically — no need to choose a folder.

Usage:
    python3 server.py
    then open http://localhost:8765

    (or double-click run.command on macOS)
"""
import json
import os
import re
from html import escape as escape_html
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote, unquote

ROOT = os.path.dirname(os.path.abspath(__file__))
VERSIONS_DIR = os.path.join(ROOT, 'versions')
PORT = int(os.environ.get('PORT', '8765'))

CHROME_PATHS = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
]


def _chrome():
    for p in CHROME_PATHS:
        if os.path.isfile(p):
            return p
    return None


def _slug(name):
    slug = re.sub(r'\s+', '_', (name or 'CV').strip())
    slug = re.sub(r'[^\w\-_]', '', slug)
    return slug or 'CV'


def _collect_strings(state):
    """Return (texts, paths) for every translatable string in the CV."""
    texts, paths = [], []

    def add(value, path):
        if isinstance(value, str) and value.strip():
            texts.append(value)
            paths.append(path)

    add((state.get('header') or {}).get('title'), ['header', 'title'])
    add(state.get('summary'), ['summary'])
    for i, c in enumerate(state.get('contact') or []):
        add(c.get('label'), ['contact', i, 'label'])
    for i, e in enumerate(state.get('experience') or []):
        add(e.get('role'), ['experience', i, 'role'])
        add(e.get('company'), ['experience', i, 'company'])
        add(e.get('location'), ['experience', i, 'location'])
        add(e.get('start'), ['experience', i, 'start'])
        add(e.get('end'), ['experience', i, 'end'])
        for j, h in enumerate(e.get('highlights') or []):
            add(h, ['experience', i, 'highlights', j])
    for i, ed in enumerate(state.get('education') or []):
        add(ed.get('degree'), ['education', i, 'degree'])
        add(ed.get('school'), ['education', i, 'school'])
        add(ed.get('period'), ['education', i, 'period'])
        add(ed.get('location'), ['education', i, 'location'])
        add(ed.get('field'), ['education', i, 'field'])
    for i, lang in enumerate(state.get('languages') or []):
        add(lang, ['languages', i])
    for i, ach in enumerate(state.get('achievements') or []):
        add(ach, ['achievements', i])
    return texts, paths


def _set_path(state, path, value):
    cur = state
    for p in path[:-1]:
        cur = cur[p]
    cur[path[-1]] = value


def _translate_texts(texts, lang):
    """Translate a list of strings using the Google Translate public endpoint."""
    sep = '\n#####\n'
    chunks, cur, cur_len = [], [], 0
    for t in texts:
        if cur and cur_len + len(t) > 1200:
            chunks.append(sep.join(cur))
            cur, cur_len = [], 0
        cur.append(t)
        cur_len += len(t) + len(sep)
    if cur:
        chunks.append(sep.join(cur))
    pieces = []
    for chunk in chunks:
        url = ('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=%s&dt=t&q=%s'
               % (quote(lang), quote(chunk)))
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=25) as resp:
            payload = json.loads(resp.read().decode('utf-8', 'replace'))
        piece = ''.join(seg[0] for seg in (payload[0] or []) if seg and seg[0])
        pieces.append(piece)
    return sep.join(pieces).split(sep)


def _safe_name(file_name):
    name = os.path.basename(unquote(file_name or ''))
    if not name.endswith('.json') or name in ('.', '..'):
        raise ValueError('invalid file name')
    return name


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _json(self, obj, status=200):
        data = json.dumps(obj).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _read_body(self):
        length = int(self.headers.get('Content-Length') or 0)
        return self.rfile.read(length) if length else b''

    def end_headers(self):
        # Always serve fresh files so browser edits are never stale.
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        if self.path == '/api/versions':
            os.makedirs(VERSIONS_DIR, exist_ok=True)
            items = []
            for f in sorted(os.listdir(VERSIONS_DIR)):
                if f.endswith('.json'):
                    p = os.path.join(VERSIONS_DIR, f)
                    items.append({'name': f, 'mtime': os.path.getmtime(p)})
            self._json({'versions': items})
            return
        if self.path.startswith('/api/versions/'):
            try:
                name = _safe_name(self.path[len('/api/versions/'):])
            except ValueError:
                self._json({'error': 'invalid name'}, 400)
                return
            p = os.path.join(VERSIONS_DIR, name)
            if os.path.isfile(p):
                try:
                    with open(p, encoding='utf-8') as fh:
                        self._json({'name': name, 'data': json.load(fh)})
                except (OSError, ValueError):
                    self._json({'error': 'unreadable'}, 500)
            else:
                self._json({'error': 'not found'}, 404)
            return
        if self.path == '/api/images':
            images_dir = os.path.join(ROOT, 'images')
            items = []
            if os.path.isdir(images_dir):
                for f in sorted(os.listdir(images_dir)):
                    if f.lower().endswith(('.jpeg', '.jpg', '.png', '.webp', '.gif')):
                        items.append(f)
            self._json({'images': items})
            return
        if self.path.split('?')[0] in ('/', '/index.html'):
            self._serve_index()
            return
        super().do_GET()

    def _serve_index(self):
        index_path = os.path.join(ROOT, 'index.html')
        try:
            with open(index_path, encoding='utf-8') as fh:
                html = fh.read()
        except OSError:
            self.send_error(404)
            return
        # Cache-bust the assets by their file modification time so browsers
        # always load the latest code after an edit.
        for asset in ('styles.css', 'data.js', 'app.js'):
            p = os.path.join(ROOT, asset)
            mtime = int(os.path.getmtime(p)) if os.path.isfile(p) else 0
            html = html.replace(asset + '"', asset + '?v=' + str(mtime) + '"')
        data = html.encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path == '/api/versions':
            try:
                body = json.loads(self._read_body() or b'{}')
                name = _safe_name(body.get('fileName') or 'version.json')
            except (ValueError, json.JSONDecodeError):
                self._json({'error': 'bad request'}, 400)
                return
            os.makedirs(VERSIONS_DIR, exist_ok=True)
            with open(os.path.join(VERSIONS_DIR, name), 'w', encoding='utf-8') as fh:
                json.dump(body.get('data', {}), fh, ensure_ascii=False, indent=2)
            self._json({'ok': True, 'fileName': name})
            return
        if self.path == '/api/pdf':
            self._handle_pdf()
            return
        if self.path == '/api/translate':
            self._handle_translate()
            return
        self._json({'error': 'not found'}, 404)

    def _handle_translate(self):
        try:
            body = json.loads(self._read_body() or b'{}')
        except (ValueError, json.JSONDecodeError):
            self._json({'error': 'bad request'}, 400)
            return
        state = body.get('data') or {}
        lang = body.get('lang') or 'zh-CN'
        texts, paths = _collect_strings(state)
        if not texts:
            self._json({'translated': state})
            return
        try:
            translated = _translate_texts(texts, lang)
        except Exception:
            self._json({'error': 'translation service unavailable'}, 502)
            return
        if len(translated) != len(paths):
            self._json({'error': 'translation mismatch, please try again'}, 502)
            return
        for path, text in zip(paths, translated):
            _set_path(state, path, text.strip())
        self._json({'translated': state})

    def _handle_pdf(self):
        try:
            body = json.loads(self._read_body() or b'{}')
        except (ValueError, json.JSONDecodeError):
            self._json({'error': 'bad request'}, 400)
            return
        state = body.get('data') or {}
        theme = body.get('theme') or 'classic'
        header_name = (state.get('header') or {}).get('name', 'CV')
        cv_file = (state.get('cvFileName') or '').strip()
        if cv_file.lower().endswith('.pdf'):
            cv_file = cv_file[:-4]
        file_name = (_slug(cv_file) if cv_file else _slug(header_name)) + '_CV.pdf'

        chrome = _chrome()
        if not chrome:
            self._json({'error': 'chrome not found'}, 501)
            return

        try:
            pdf = self._render_pdf(state, chrome, theme)
        except Exception as exc:
            self._json({'error': str(exc)}, 500)
            return

        self.send_response(200)
        self.send_header('Content-Type', 'application/pdf')
        self.send_header('Content-Disposition', 'attachment; filename="%s"' % file_name)
        self.send_header('Content-Length', str(len(pdf)))
        self.end_headers()
        self.wfile.write(pdf)

    def _render_pdf(self, state, chrome, theme='classic'):
        index_path = os.path.join(ROOT, 'index.html')
        with open(index_path, encoding='utf-8') as fh:
            html = fh.read()
        override = ('<script>window.__STATE__ = ' + json.dumps(state, ensure_ascii=False)
                    + '; window.__THEME__ = ' + json.dumps(theme) + ';</script>')
        html = html.replace('<script src="app.js"></script>', override + '\n<script src="app.js"></script>')
        title_name = (state.get('header') or {}).get('name') or 'CV'
        title_role = (state.get('header') or {}).get('title') or ''
        summary = ' '.join((state.get('summary') or '').split())
        html = html.replace('<title>CV Editor</title>',
                            '<title>%s - %s</title>' % (escape_html(title_name), escape_html(title_role)))
        html = html.replace('<link rel="stylesheet" href="styles.css">',
                            '<meta name="author" content="%s">\n<meta name="description" content="%s">\n<link rel="stylesheet" href="styles.css">'
                            % (escape_html(title_name), escape_html(summary[:160])))

        tmp_html = os.path.join(ROOT, '._pdf_tmp_%d.html' % os.getpid())
        tmp_pdf = os.path.join(ROOT, '._pdf_tmp_%d.pdf' % os.getpid())
        profile = tempfile.mkdtemp(prefix='cv-pdf-')
        with open(tmp_html, 'w', encoding='utf-8') as fh:
            fh.write(html)
        try:
            subprocess.run(
                [chrome, '--headless', '--disable-gpu', '--no-pdf-header-footer',
                 '--user-data-dir=' + profile, '--print-to-pdf=' + tmp_pdf,
                 'file://' + tmp_html],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
            with open(tmp_pdf, 'rb') as fh:
                return fh.read()
        finally:
            for p in (tmp_html, tmp_pdf):
                try:
                    os.remove(p)
                except OSError:
                    pass
            shutil.rmtree(profile, ignore_errors=True)

    def log_message(self, fmt, *args):
        sys.stderr.write('[cv-server] %s - %s\n' % (self.address_string(), fmt % args))


if __name__ == '__main__':
    os.makedirs(VERSIONS_DIR, exist_ok=True)
    print('CV Editor: http://localhost:%d' % PORT)
    print('Versions will be saved to: %s' % VERSIONS_DIR)
    ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
