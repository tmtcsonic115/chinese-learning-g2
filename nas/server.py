#!/usr/bin/env python3
"""作業監視器 NAS 即時同步伺服器

只用 Python 標準函式庫，不用安裝任何套件。功能：
  1. 提供作業監視器網頁（index.html、admin.html…），並定時從 GitHub 下載最新版。
  2. 平板把紀錄即時傳上來（/api/state），家長後台即時看到（長輪詢，幾秒內更新）。
  3. 家長後台送出的加扣分、訊息、規則、獎勵（/api/cmds），平板幾秒內收到。

環境變數：
  PARENT_PASSWORD  家長後台密碼（必填，至少 6 個字）
  DEVICE_PASSWORD  平板用的裝置密碼（必填，至少 6 個字，不要和家長密碼一樣）
  PORT             預設 8790
  APP_DIR          網頁檔案放哪裡，預設 /app
  DATA_DIR         紀錄存哪裡，預設 /data
  GITHUB_REPO      預設 tmtcsonic115/chinese-learning-g2
  UPDATE_HOURS     幾小時從 GitHub 更新一次網頁，預設 1；0 代表不自動更新
"""
import base64, hashlib, hmac, io, json, os, posixpath, secrets, sys, threading, time, urllib.request, zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

PORT = int(os.environ.get('PORT', '8790'))
APP_DIR = os.path.abspath(os.environ.get('APP_DIR', '/app'))
DATA_DIR = os.path.abspath(os.environ.get('DATA_DIR', '/data'))
PARENT_PW = os.environ.get('PARENT_PASSWORD', '')
DEVICE_PW = os.environ.get('DEVICE_PASSWORD', '')
REPO = os.environ.get('GITHUB_REPO', 'tmtcsonic115/chinese-learning-g2')
UPDATE_HOURS = float(os.environ.get('UPDATE_HOURS', '1') or 0)
MAX_BODY = 16 * 1024 * 1024
TOKEN_DAYS = 180
CMD_TYPES = {'adj', 'msg', 'rules', 'rewards'}


def log(*a):
    print(time.strftime('%Y-%m-%d %H:%M:%S'), *a, flush=True)


if len(PARENT_PW) < 6 or len(DEVICE_PW) < 6 or PARENT_PW == DEVICE_PW:
    log('請設定 PARENT_PASSWORD 和 DEVICE_PASSWORD（各至少 6 個字，而且不能一樣）')
    sys.exit(1)

os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(APP_DIR, exist_ok=True)


def load(name, default):
    try:
        with open(os.path.join(DATA_DIR, name), encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def save(name, obj):
    p = os.path.join(DATA_DIR, name)
    tmp = p + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False)
    os.replace(tmp, p)


SECRET_FILE = os.path.join(DATA_DIR, 'secret.key')
if not os.path.exists(SECRET_FILE):
    with open(SECRET_FILE, 'w') as f:
        f.write(secrets.token_hex(32))
with open(SECRET_FILE) as f:
    SECRET = f.read().strip().encode()

STATE = load('state.json', {'rev': 0, 'at': 0, 'bundle': None})
CMDS = load('cmds.json', {'seq': 0, 'cmds': []})
SEEN = {'at': STATE.get('seen', 0)}
COND = threading.Condition()
FAILS = {}  # ip -> [time,...]


def now_ms():
    return int(time.time() * 1000)


# ---------- 登入 token ----------
def make_token(role):
    body = f'{role}|{int(time.time()) + TOKEN_DAYS * 86400}|{secrets.token_hex(4)}'
    sig = hmac.new(SECRET, body.encode(), hashlib.sha256).hexdigest()[:32]
    return base64.urlsafe_b64encode(body.encode()).decode().rstrip('=') + '.' + sig


def check_token(tok):
    try:
        b64, sig = tok.split('.', 1)
        body = base64.urlsafe_b64decode(b64 + '=' * (-len(b64) % 4)).decode()
        if not hmac.compare_digest(hmac.new(SECRET, body.encode(), hashlib.sha256).hexdigest()[:32], sig):
            return None
        role, exp, _ = body.split('|')
        return role if int(exp) > time.time() and role in ('parent', 'device') else None
    except Exception:
        return None


def too_many(ip):
    t = time.time()
    FAILS[ip] = [x for x in FAILS.get(ip, []) if t - x < 900]
    return len(FAILS[ip]) >= 10


# ---------- 從 GitHub 更新網頁 ----------
def update_site():
    url = f'https://codeload.github.com/{REPO}/zip/refs/heads/main'
    try:
        with urllib.request.urlopen(url, timeout=60) as r:
            data = r.read()
        n = 0
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for info in z.infolist():
                parts = info.filename.split('/', 1)
                if len(parts) < 2 or not parts[1] or info.is_dir():
                    continue
                rel = posixpath.normpath(parts[1])
                if rel.startswith('..') or rel.startswith('/'):
                    continue
                dest = os.path.join(APP_DIR, *rel.split('/'))
                content = z.read(info)
                try:
                    with open(dest, 'rb') as f:
                        if f.read() == content:
                            continue
                except FileNotFoundError:
                    pass
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                with open(dest + '.tmp', 'wb') as f:
                    f.write(content)
                os.replace(dest + '.tmp', dest)
                n += 1
        log(f'網頁已從 GitHub 更新（{n} 個檔案有變動）')
    except Exception as e:
        log('從 GitHub 更新網頁失敗：', e)


def updater():
    while True:
        update_site()
        time.sleep(max(0.25, UPDATE_HOURS) * 3600)


# ---------- HTTP ----------
class H(BaseHTTPRequestHandler):
    server_version = 'HomeworkNAS/1'
    protocol_version = 'HTTP/1.1'

    def log_message(self, fmt, *args):
        if '/api/' in self.path and ('wait=' in self.path):
            return
        log(self.client_ip(), fmt % args)

    def client_ip(self):
        return (self.headers.get('X-Forwarded-For') or self.client_address[0]).split(',')[0].strip()

    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')

    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.cors()
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def role(self):
        a = self.headers.get('Authorization', '')
        return check_token(a[7:]) if a.startswith('Bearer ') else None

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n > MAX_BODY:
            raise ValueError('too big')
        return json.loads(self.rfile.read(n) or b'{}')

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        if u.path.startswith('/api/'):
            return self.api_get(u.path[5:], parse_qs(u.query))
        self.static(u.path)

    def do_POST(self):
        u = urlparse(self.path)
        if not u.path.startswith('/api/'):
            return self.send_json(404, {'error': 'not found'})
        try:
            data = self.body()
        except Exception:
            return self.send_json(400, {'error': 'bad body'})
        self.api_post(u.path[5:], data)

    # ----- API -----
    def api_get(self, path, q):
        if path == 'ping':
            return self.send_json(200, {'ok': True, 'app': '作業監視器', 'v': 1})
        role = self.role()
        if not role:
            return self.send_json(401, {'error': 'login'})
        since = int((q.get('since') or ['-1'])[0] or -1)
        wait = min(30, max(0, int((q.get('wait') or ['0'])[0] or 0)))
        if role == 'device':
            SEEN['at'] = now_ms()
        if path == 'state':
            seen0 = SEEN['at']
            with COND:
                end = time.time() + wait
                while STATE['rev'] == since and SEEN['at'] == seen0 and time.time() < end:
                    COND.wait(end - time.time())
                same = STATE['rev'] == since
                out = {'rev': STATE['rev'], 'at': STATE['at'], 'seen': SEEN['at']}
                if not same:
                    out['bundle'] = STATE['bundle']
            return self.send_json(200, out)
        if path == 'cmds':
            with COND:
                end = time.time() + wait
                while CMDS['seq'] <= since and time.time() < end:
                    COND.wait(end - time.time())
                out = {'seq': CMDS['seq'], 'cmds': [c for c in CMDS['cmds'] if c.get('seq', 0) > since]}
            return self.send_json(200, out)
        self.send_json(404, {'error': 'not found'})

    def api_post(self, path, data):
        ip = self.client_ip()
        if path == 'login':
            if too_many(ip):
                return self.send_json(429, {'error': '密碼錯太多次，請 15 分鐘後再試'})
            pw = str(data.get('password', ''))
            role = 'parent' if hmac.compare_digest(pw.encode(), PARENT_PW.encode()) else \
                   'device' if hmac.compare_digest(pw.encode(), DEVICE_PW.encode()) else None
            if not role:
                FAILS.setdefault(ip, []).append(time.time())
                time.sleep(1.5)
                log(ip, '登入失敗')
                return self.send_json(403, {'error': '密碼不對'})
            log(ip, '登入成功：', role)
            return self.send_json(200, {'token': make_token(role), 'role': role})
        role = self.role()
        if not role:
            return self.send_json(401, {'error': 'login'})
        if path == 'state':
            if role != 'device':
                return self.send_json(403, {'error': '只有平板可以上傳紀錄'})
            if not isinstance(data, dict) or data.get('app') != '作業監視器' or not isinstance(data.get('data'), dict):
                return self.send_json(400, {'error': 'bad bundle'})
            with COND:
                STATE['rev'] += 1
                STATE['at'] = now_ms()
                STATE['bundle'] = data
                SEEN['at'] = STATE['at']
                STATE['seen'] = SEEN['at']
                save('state.json', STATE)
                COND.notify_all()
            return self.send_json(200, {'rev': STATE['rev']})
        if path == 'beat':
            with COND:
                SEEN['at'] = now_ms()
                COND.notify_all()
            return self.send_json(200, {'ok': True})
        if path == 'cmds':
            if role != 'parent':
                return self.send_json(403, {'error': '只有家長可以送指令'})
            t = data.get('t')
            if t not in CMD_TYPES:
                return self.send_json(400, {'error': 'bad cmd'})
            c = {k: data[k] for k in ('t', 'p', 'why', 'text', 'rules', 'rewards') if k in data}
            with COND:
                CMDS['seq'] += 1
                c.update(id='n%d' % CMDS['seq'] + secrets.token_hex(2), at=now_ms(), seq=CMDS['seq'])
                CMDS['cmds'] = (CMDS['cmds'] + [c])[-500:]
                save('cmds.json', CMDS)
                COND.notify_all()
            log(ip, '家長指令：', t)
            return self.send_json(200, c)
        self.send_json(404, {'error': 'not found'})

    # ----- 網頁檔案 -----
    def static(self, path):
        rel = posixpath.normpath(unquote(path)).lstrip('/')
        if rel in ('', '.'):
            rel = 'index.html'
        if rel.startswith('..') or any(p.startswith('.') for p in rel.split('/')) or rel.startswith('tools/'):
            return self.send_json(404, {'error': 'not found'})
        fp = os.path.join(APP_DIR, *rel.split('/'))
        if os.path.isdir(fp):
            fp = os.path.join(fp, 'index.html')
        if not os.path.isfile(fp):
            msg = '找不到網頁檔案。請確認 GitHub 自動更新成功，或把 repository 的檔案放進 app 資料夾。' if rel == 'index.html' else 'not found'
            return self.send_json(404, {'error': msg})
        ext = os.path.splitext(fp)[1].lower()
        ctype = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
                 '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
                 '.webmanifest': 'application/manifest+json', '.md': 'text/plain; charset=utf-8', '.ico': 'image/x-icon'}.get(ext, 'application/octet-stream')
        with open(fp, 'rb') as f:
            body = f.read()
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    if UPDATE_HOURS > 0:
        threading.Thread(target=updater, daemon=True).start()
    ThreadingHTTPServer.daemon_threads = True
    srv = ThreadingHTTPServer(('0.0.0.0', PORT), H)
    log(f'作業監視器 NAS 伺服器啟動：port {PORT}，網頁 {APP_DIR}，資料 {DATA_DIR}')
    srv.serve_forever()
