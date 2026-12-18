# Proxy uji yang meniru gateway Supabase untuk pengujian E2E:
#  /rest/v1/*            -> PostgREST (skema public dan storage)
#  /auth/v1/*            -> login password, logout, lupa password, PKCE, ubah password, user
#  /storage/v1/object/*  -> upload, public URL, hapus, list (tulis lewat PostgREST sehingga RLS berlaku)
import http.server, urllib.request, urllib.error, json, hmac, hashlib, base64, time, uuid, os, urllib.parse, re, socketserver
UPSTREAM = "http://127.0.0.1:3000"
SECRET = b"test-jwt-secret-yang-panjangnya-lebih-dari-32-karakter"
STORE = "/tmp/storage/portfolio"
MAIL = "/tmp/mail.log"
ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_BYTES = 10 * 1024 * 1024
ADMIN = {"id": "11111111-1111-1111-1111-111111111111", "email": "admin@ghoni.test", "password": "PasswordAdmin123!"}
USER = {"id": "22222222-2222-2222-2222-222222222222", "email": "user@ghoni.test", "password": "PasswordUser123!"}
USERS = {ADMIN["email"]: ADMIN, USER["email"]: USER}
CODES = {}
FWD = ["apikey", "authorization", "content-type", "prefer", "accept", "range", "accept-profile", "content-profile"]

def b64u(d): return base64.urlsafe_b64encode(d).rstrip(b"=").decode()
def b64d(s): return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))

def sign(sub, email, role="authenticated"):
    h = b64u(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    p = b64u(json.dumps({"sub": sub, "role": role, "aud": "authenticated", "email": email, "exp": int(time.time()) + 3600}).encode())
    return f"{h}.{p}." + b64u(hmac.new(SECRET, f"{h}.{p}".encode(), hashlib.sha256).digest())

def verify(token):
    try:
        h, p, sig = token.split(".")
        exp = b64u(hmac.new(SECRET, f"{h}.{p}".encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, exp): return None
        c = json.loads(b64d(p))
        return c if c.get("exp", 0) >= time.time() else None
    except Exception:
        return None

def session_for(u):
    t = sign(u["id"], u["email"])
    return {"access_token": t, "token_type": "bearer", "expires_in": 3600, "expires_at": int(time.time()) + 3600,
            "refresh_token": "refresh-" + uuid.uuid4().hex, "user": {"id": u["id"], "aud": "authenticated", "role": "authenticated", "email": u["email"]}}

def parse_multipart(body, ctype_header):
    boundary = None
    for part in ctype_header.split(";"):
        part = part.strip()
        if part.startswith("boundary="): boundary = part[len("boundary="):].strip('"').encode()
    if not boundary: return body, ""
    for chunk in body.split(b"--" + boundary):
        if b"\r\n\r\n" not in chunk: continue
        head, _, data = chunk.partition(b"\r\n\r\n")
        if b"filename=" not in head: continue
        ptype = ""
        for line in head.decode("utf-8", "replace").split("\r\n"):
            if line.lower().startswith("content-type:"): ptype = line.split(":", 1)[1].strip()
        return data[:-2] if data.endswith(b"\r\n") else data, ptype
    return body, ""

class H(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _send(self, status, obj=None, raw=None, ctype="application/json", extra=None):
        data = raw if raw is not None else (json.dumps(obj).encode() if obj is not None else b"")
        self.send_response(status)
        self.send_header("content-type", ctype)
        self.send_header("content-length", str(len(data)))
        self.send_header("access-control-allow-origin", "*")
        self.send_header("access-control-expose-headers", "content-range, x-total-count")
        for k, v in (extra or {}).items(): self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD": self.wfile.write(data)

    def _body(self):
        n = int(self.headers.get("content-length") or 0)
        return self.rfile.read(n) if n else b""

    def _bearer(self):
        a = self.headers.get("authorization", "")
        return verify(a[7:]) if a.startswith("Bearer ") else None

    def _pg(self, method, path, headers_extra=None, body=None):
        headers = {k: v for k, v in self.headers.items() if k.lower() in FWD}
        headers.update(headers_extra or {})
        req = urllib.request.Request(UPSTREAM + path, data=body, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, r.read(), r.headers
        except urllib.error.HTTPError as e:
            return e.code, e.read(), e.headers

    # ---------- dispatch ----------
    def _go(self):
        p = self.path
        if p.startswith("/rest/v1"): return self._rest()
        if p.startswith("/auth/v1"): return self._auth()
        if p.startswith("/storage/v1/object/public/portfolio/"): return self._public_obj()
        if p.startswith("/storage/v1/object/portfolio"): return self._obj_write()
        if p.startswith("/storage/v1/object/list/portfolio"): return self._list()
        return self._send(404, {"message": "not in test proxy: " + p})
    do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = do_HEAD = _go

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("access-control-allow-origin", "*")
        self.send_header("access-control-allow-methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
        self.send_header("access-control-allow-headers", "authorization,apikey,content-type,x-client-info,x-upsert,prefer,accept-profile,content-profile,cache-control,range,x-requested-with")
        self.send_header("access-control-max-age", "600")
        self.send_header("content-length", "0")
        self.end_headers()

    # ---------- REST ----------
    def _rest(self):
        path = self.path[len("/rest/v1"):] or "/"
        body = self._body() if self.command in ("POST", "PATCH", "PUT", "DELETE") else None
        status, data, rh = self._pg(self.command, path, body=body)
        extra = {k: rh.get(k) for k in ("content-range",) if rh.get(k)}
        self._send(status, raw=data, ctype=rh.get("content-type", "application/json"), extra=extra)

    # ---------- AUTH ----------
    def _auth(self):
        parsed = urllib.parse.urlparse(self.path)
        route = parsed.path[len("/auth/v1"):]
        qs = urllib.parse.parse_qs(parsed.query)
        body = self._body()
        data = json.loads(body or b"{}") if body else {}
        if route == "/token" and qs.get("grant_type") == ["password"]:
            u = USERS.get((data.get("email") or "").lower())
            if not u or u["password"] != data.get("password"):
                return self._send(400, {"error": "invalid_grant", "error_description": "Invalid login credentials"})
            return self._send(200, session_for(u))
        if route == "/token" and qs.get("grant_type") == ["pkce"]:
            u = CODES.pop(data.get("auth_code", ""), None)
            if not u: return self._send(400, {"error": "invalid_grant", "error_description": "invalid code"})
            return self._send(200, session_for(u))
        if route == "/recover":
            u = USERS.get((data.get("email") or "").lower())
            if u:
                code = uuid.uuid4().hex
                CODES[code] = u
                redirect_to = qs.get("redirect_to", [data.get("redirect_to", "")])[0]
                link = redirect_to + ("&" if "?" in redirect_to else "?") + "code=" + code
                with open(MAIL, "a") as f: f.write(json.dumps({"to": u["email"], "subject": "Reset password", "link": link}) + "\n")
            return self._send(200, {})
        if route == "/logout":
            return self._send(204, raw=b"")
        if route == "/user":
            claims = self._bearer()
            if not claims: return self._send(401, {"message": "invalid JWT"})
            u = USERS.get(claims.get("email", ""))
            if self.command == "PUT":
                if u and data.get("password"): u["password"] = data["password"]
                return self._send(200, {"id": claims["sub"], "aud": "authenticated", "role": "authenticated", "email": claims.get("email")})
            return self._send(200, {"id": claims["sub"], "aud": "authenticated", "role": "authenticated", "email": claims.get("email")})
        return self._send(404, {"message": "auth route not emulated: " + route})

    # ---------- STORAGE ----------
    def _storage_name_ok(self, name):
        return bool(re.fullmatch(r"projects/[0-9a-f-]{36}/[a-z]+/[0-9a-f-]{36}\.(jpe?g|png|webp|gif)", name, re.I))

    def _obj_write(self):
        claims = self._bearer()
        if self.command == "POST":
            name = urllib.parse.unquote(self.path[len("/storage/v1/object/portfolio/"):].split("?")[0])
            ctype = self.headers.get("content-type", "")
            body = self._body()
            if ctype.startswith("multipart/form-data"):
                body, ctype = parse_multipart(body, ctype)
            if not claims: return self._send(403, {"message": "unauthorized"})
            if ctype not in ALLOWED_MIME or len(body) > MAX_BYTES:
                return self._send(415, {"message": "mime type not allowed or too large"})
            # Tulis metadata lewat PostgREST (schema storage) agar kebijakan RLS berlaku.
            meta = json.dumps({"bucket_id": "portfolio", "name": name, "owner": claims["sub"], "metadata": {"mimetype": ctype, "size": len(body)}}).encode()
            status, data, _ = self._pg("POST", "/objects", {"content-profile": "storage", "content-type": "application/json", "prefer": "return=representation"}, meta)
            if status >= 300:
                return self._send(403 if status in (401, 403) or b"row-level" in data else 409, raw=data)
            os.makedirs(os.path.dirname(os.path.join(STORE, name)), exist_ok=True)
            with open(os.path.join(STORE, name), "wb") as f: f.write(body)
            return self._send(200, {"Key": "portfolio/" + name, "Id": json.loads(data)[0].get("id")})
        if self.command == "DELETE":
            body = json.loads(self._body() or b"{}")
            names = body.get("prefixes", [])
            if not claims or not names: return self._send(400, {"message": "bad request"})
            inlist = "(" + ",".join('"' + n + '"' for n in names) + ")"
            status, data, _ = self._pg("DELETE", f"/objects?bucket_id=eq.portfolio&name=in.{urllib.parse.quote(inlist)}",
                                       {"content-profile": "storage", "prefer": "return=representation"})
            deleted = json.loads(data or b"[]") if status < 300 else []
            for row in deleted:
                fp = os.path.join(STORE, row["name"])
                if os.path.exists(fp): os.remove(fp)
            return self._send(200, [{"name": r["name"], "bucket_id": "portfolio"} for r in deleted])
        return self._send(405, {"message": "method"})

    def _public_obj(self):
        name = urllib.parse.unquote(self.path[len("/storage/v1/object/public/portfolio/"):].split("?")[0])
        fp = os.path.join(STORE, name)
        if not os.path.isfile(fp) or ".." in name: return self._send(404, {"message": "not found"})
        ctype = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp", "gif": "image/gif"}.get(name.rsplit(".", 1)[-1].lower(), "application/octet-stream")
        with open(fp, "rb") as f: data = f.read()
        return self._send(200, raw=data, ctype=ctype)

    def _list(self):
        claims = self._bearer()
        if not claims: return self._send(403, {"message": "unauthorized"})
        body = json.loads(self._body() or b"{}")
        prefix = (body.get("prefix") or "").strip("/")
        like = (prefix + "/%") if prefix else "%"
        status, data, _ = self._pg("GET", f"/objects?select=name,id,created_at,metadata&bucket_id=eq.portfolio&name=like.{urllib.parse.quote(like)}",
                                   {"accept-profile": "storage"})
        if status >= 300: return self._send(403, raw=data)
        rows = json.loads(data)
        depth = len(prefix.split("/")) if prefix else 0
        out, seen = [], set()
        for r in rows:
            parts = r["name"].split("/")
            if len(parts) > depth + 1:
                folder = parts[depth]
                if folder not in seen:
                    seen.add(folder); out.append({"name": folder, "id": None, "created_at": None, "metadata": None})
            else:
                out.append({"name": parts[-1], "id": r["id"], "created_at": r["created_at"], "metadata": r.get("metadata")})
        return self._send(200, out)

    def log_message(self, *a): pass

class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True

Server(("127.0.0.1", 3001), H).serve_forever()
