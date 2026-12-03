#!/usr/bin/env python3
"""Local server for the forest: static files + a tiny shared store (data/items.json, data/files/).
Listens on 127.0.0.1 only. No dependencies."""
import json, os, re, sys, uuid, base64, datetime, socket, ipaddress, threading, html
import ssl, urllib.request, urllib.parse
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, 'data'); FILES = os.path.join(DATA, 'files'); DB = os.path.join(DATA, 'items.json')
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8801
MAX = 40 * 1024 * 1024
LOCK = threading.Lock()
EXT = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif',
       'application/pdf': 'pdf', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'audio/mpeg': 'mp3'}
os.makedirs(FILES, exist_ok=True)

def load():
    try:
        with open(DB, encoding='utf-8') as f: return json.load(f)
    except FileNotFoundError: return []

def save(items):
    with open(DB + '.tmp', 'w', encoding='utf-8') as f: json.dump(items, f, ensure_ascii=False, indent=1)
    os.replace(DB + '.tmp', DB)

def public(url):
    """http(s) and not pointing into this machine or the local network"""
    u = urllib.parse.urlparse(url)
    if u.scheme not in ('http', 'https') or not u.hostname: return False
    try: return all(ipaddress.ip_address(a[4][0]).is_global for a in socket.getaddrinfo(u.hostname, None))
    except (OSError, ValueError): return False

class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, hdrs, newurl):
        if not public(newurl): raise ValueError('blocked redirect')
        return super().redirect_request(req, fp, code, msg, hdrs, newurl)
# python.org builds on macOS ship without root certificates; the system has them here
CTX = ssl.create_default_context(cafile='/etc/ssl/cert.pem' if os.path.exists('/etc/ssl/cert.pem') else None)
OPENER = urllib.request.build_opener(SafeRedirect, urllib.request.HTTPSHandler(context=CTX))

def fetch(url, limit):
    if not public(url): raise ValueError('blocked')
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; link preview)'})
    with OPENER.open(req, timeout=7) as r: return r.read(limit), r.headers.get_content_type(), r.geturl()

def store(raw, mime):
    name = uuid.uuid4().hex[:12] + '.' + EXT[mime]
    with open(os.path.join(FILES, name), 'wb') as f: f.write(raw)
    return 'data/files/' + name

def preview(url):
    """title and picture of a page (og: tags)"""
    title = img = ''
    try:
        raw, mime, final = fetch(url, 900_000)
        if mime in EXT and mime.startswith('image/'): return '', store(raw, mime)
        page = raw.decode('utf-8', 'replace')
        metas = {}
        for tag in re.findall(r'<meta\b[^>]*>', page, re.I):
            k = re.search(r'(?:property|name)\s*=\s*["\']([^"\']+)', tag, re.I)
            v = re.search(r'content\s*=\s*"([^"]*)"|content\s*=\s*\'([^\']*)\'', tag, re.I)
            if k and v: metas.setdefault(k[1].lower(), html.unescape(v[1] or v[2] or ''))
        t = re.search(r'<title[^>]*>(.*?)</title>', page, re.I | re.S)
        title = metas.get('og:title') or (html.unescape(t[1]) if t else '')
        title = re.sub(r'\s+', ' ', title).strip()[:120]
        src = metas.get('og:image') or metas.get('twitter:image')
        if src:
            pic, m, _ = fetch(urllib.parse.urljoin(final, src), 6_000_000)
            if m in EXT and m.startswith('image/'): img = store(pic, m)
    except Exception as e: print('preview failed:', repr(e)[:200], flush=True)
    return title, img

def num(v, lim):
    try: return max(-lim, min(lim, round(float(v), 3)))
    except (TypeError, ValueError): return 0

def make(d):
    url = str(d.get('url') or '').strip()[:2000]
    if url and not re.match(r'^[a-z][a-z0-9+.-]*:', url, re.I): url = 'https://' + url
    if url and not re.match(r'^https?://[^\s/]+', url, re.I): raise ValueError('הקישור לא תקין')
    name = str(d.get('name') or '').strip()[:60]
    if not name: raise ValueError('חסר שם')
    title = str(d.get('title') or '').strip()[:120]; img = file = ''
    up = re.match(r'^data:([a-z]+/[a-z0-9.+-]+);base64,', d.get('file') or '', re.I)
    if up:
        if up[1] not in EXT: raise ValueError('סוג הקובץ לא נתמך')
        file = store(base64.b64decode(d['file'][up.end():]), up[1])
        if up[1].startswith('image/'): img = file
        title = title or os.path.splitext(str(d.get('fileName') or ''))[0][:120]
    if not url and not file: raise ValueError('צריך קישור או קובץ')
    if url:
        t, i = preview(url)
        title = title or t; img = img or i
    if url and not title: title = urllib.parse.urlparse(url).hostname
    return dict(id=uuid.uuid4().hex[:10], name=name, title=title or 'ללא שם', url=url, file=file, img=img,
                topic=str(d.get('topic') or '').strip()[:40], note=str(d.get('note') or '').strip()[:220], x=num(d.get('x'), 150), z=num(d.get('z'), 150), rot=num(d.get('rot'), 7),
                date=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'))

class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.woff2': 'font/woff2'}
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache'); self.send_header('X-Content-Type-Options', 'nosniff'); super().end_headers()
    def out(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def same(self):   # only this page may write
        o = self.headers.get('Origin'); return not o or urllib.parse.urlparse(o).netloc == self.headers.get('Host')
    def do_GET(self):
        if self.path.split('?')[0] == '/api/items': return self.out(load())
        super().do_GET()
    def do_POST(self):
        if self.path != '/api/items' or not self.same(): return self.out({'error': 'no'}, 403)
        n = int(self.headers.get('Content-Length') or 0)
        if n > MAX * 1.4: return self.out({'error': 'הקובץ גדול מדי'}, 413)
        try: item = make(json.loads(self.rfile.read(n)))
        except Exception as e: return self.out({'error': str(e) if isinstance(e, ValueError) else 'שגיאה'}, 400)
        with LOCK: items = load(); items.append(item); save(items)
        self.out(item)
    def do_DELETE(self):
        m = re.match(r'^/api/items/([0-9a-f]+)$', self.path)
        if not m or not self.same(): return self.out({'error': 'no'}, 403)
        with LOCK:
            items = load(); keep = [i for i in items if i['id'] != m[1]]; save(keep)
        self.out({'ok': len(keep) < len(items)})
    def log_message(self, *a): pass

if __name__ == '__main__':
    print(f'forest on http://localhost:{PORT}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
