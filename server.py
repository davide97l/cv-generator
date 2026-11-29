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
import shutil
import subprocess
import sys
import tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote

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
    return re.sub(r'\s+', '_', (name or 'CV').strip()) or 'CV'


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
        super().do_GET()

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
        self._json({'error': 'not found'}, 404)

    def _handle_pdf(self):
        try:
            body = json.loads(self._read_body() or b'{}')
        except (ValueError, json.JSONDecodeError):
            self._json({'error': 'bad request'}, 400)
            return
        state = body.get('data') or {}
        theme = body.get('theme') or 'classic'
        header_name = (state.get('header') or {}).get('name', 'CV')
        file_name = _slug(header_name) + '_CV.pdf'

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

    def do_DELETE(self):
        if self.path.startswith('/api/versions/'):
            try:
                name = _safe_name(self.path[len('/api/versions/'):])
            except ValueError:
                self._json({'error': 'invalid name'}, 400)
                return
            p = os.path.join(VERSIONS_DIR, name)
            if os.path.isfile(p):
                os.remove(p)
                self._json({'ok': True})
            else:
                self._json({'error': 'not found'}, 404)
            return
        self._json({'error': 'not found'}, 404)

    def log_message(self, fmt, *args):
        sys.stderr.write('[cv-server] %s - %s\n' % (self.address_string(), fmt % args))


if __name__ == '__main__':
    os.makedirs(VERSIONS_DIR, exist_ok=True)
    print('CV Editor: http://localhost:%d' % PORT)
    print('Versions will be saved to: %s' % VERSIONS_DIR)
    ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
