import json, hmac, hashlib, base64, time, urllib.request, urllib.error, uuid
BASE = "http://127.0.0.1:3000"
SECRET = b"test-jwt-secret-yang-panjangnya-lebih-dari-32-karakter"
ADMIN = "11111111-1111-1111-1111-111111111111"
USER = "22222222-2222-2222-2222-222222222222"

def b64(d): return base64.urlsafe_b64encode(d).rstrip(b"=").decode()
def token(role, sub=None):
    h = b64(json.dumps({"alg":"HS256","typ":"JWT"}).encode())
    claims = {"role": role, "exp": int(time.time())+3600}
    if sub: claims["sub"] = sub
    p = b64(json.dumps(claims).encode())
    sig = b64(hmac.new(SECRET, f"{h}.{p}".encode(), hashlib.sha256).digest())
    return f"{h}.{p}.{sig}"

TOK = {"anon": token("anon"), "admin": token("authenticated", ADMIN), "user": token("authenticated", USER)}
results = []

def call(method, path, who="anon", body=None, prefer=None):
    headers = {"apikey": TOK["anon"], "Authorization": f"Bearer {TOK[who]}", "Content-Type": "application/json"}
    if prefer: headers["Prefer"] = prefer
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read().decode()
            return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: return e.code, json.loads(raw)
        except Exception: return e.code, raw

def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  -> {detail}" if detail and not cond else ""))

# ---- A1: anon tidak melihat proyek draft (query sama dengan lib/queries.ts)
sel = "*,category:categories(*),images:project_images(*)"
s, d = call("GET", f"/projects?select={sel}&status=eq.published&order=sort_order.asc")
check("A1 anon list published kosong sebelum publish", s == 200 and d == [], (s, d))

# ---- A2: admin membuat proyek (createProject)
s, d = call("POST", "/projects", "admin", {"title":"Logo Kopi Senja","slug":"logo-kopi-senja","status":"draft","sort_order":0}, "return=representation")
check("A2 admin insert proyek", s == 201 and d and d[0]["id"], (s, d))
pid = d[0]["id"]

# ---- A3: user biasa tidak boleh insert (RLS)
s, d = call("POST", "/projects", "user", {"title":"x","slug":"x-user","status":"draft"}, "return=representation")
check("A3 user biasa ditolak insert proyek", s in (401, 403), (s, d))

# ---- A4: saveProjectDraft upsert (idempotent)
draft = {"slug":"logo-kopi-senja","title":"Logo Kopi Senja v2","client":None,"category_id":None,"subcategory_id":None,
         "summary":"Ringkasan","background":None,"challenge":None,"goal":None,"process":None,"concepts":None,"result":None,"software":["Illustrator"]}
for _ in range(2):
    s, d = call("POST", "/project_drafts?on_conflict=project_id", "admin", {"project_id": pid, "data": draft}, "resolution=merge-duplicates,return=minimal")
check("A4 admin upsert draft (dua kali, idempoten)", s in (200, 201, 204), (s, d))
s, d = call("GET", f"/project_drafts?project_id=eq.{pid}&select=data", "admin")
check("A4b draft tersimpan satu baris dengan judul baru", s == 200 and len(d) == 1 and d[0]["data"]["title"] == "Logo Kopi Senja v2", (s, d))

# ---- A5: anon tidak bisa membaca draft
s, d = call("GET", "/project_drafts?select=*", "anon")
check("A5 anon tidak bisa membaca project_drafts", s == 200 and d == [], (s, d))

# ---- A6: embedding project_drafts(project_id) untuk daftar admin (projects/page.tsx)
s, d = call("GET", "/projects?select=id,title,slug,status,is_featured,sort_order,category:categories(name),project_drafts(project_id)&order=sort_order.asc", "admin")
has_draft_shape = s == 200 and d and ("project_drafts" in d[0])
check("A6 embedding project_drafts pada daftar admin", has_draft_shape, (s, d))
draft_val = d[0]["project_drafts"] if d else None
check("A6b hasDraft terbaca (objek atau array)", draft_val not in (None, [], {}) , (draft_val))

# ---- A7: publishProject: update kolom + hapus draft
pub = {"slug":"logo-kopi-senja","title":"Logo Kopi Senja v2","summary":"Ringkasan","software":["Illustrator"],"client":None,"category_id":None,"subcategory_id":None,"background":None,"challenge":None,"goal":None,"process":None,"concepts":None,"result":None}
s, d = call("PATCH", f"/projects?id=eq.{pid}", "admin", {**pub, "status":"published"}, "return=representation")
check("A7 admin publish proyek", s == 200 and d and d[0]["status"] == "published", (s, d))
s, d = call("DELETE", f"/project_drafts?project_id=eq.{pid}", "admin", None, "return=minimal")
check("A7b hapus draft setelah publish", s in (200, 204), (s, d))

# ---- A8: gambar proyek: path valid di projects/, path di luar ditolak DB
good = f"projects/{pid}/cover/{uuid.uuid4()}.jpg"
s, d = call("POST", "/project_images", "admin", {"project_id": pid, "storage_path": good, "kind": "cover", "sort_order": 0}, "return=representation")
check("A8 insert gambar cover (path valid)", s == 201, (s, d))
s, d = call("POST", "/project_images", "admin", {"project_id": pid, "storage_path": "site/logo.png", "kind": "process", "sort_order": 1}, "return=representation")
check("A8b path di luar projects/ ditolak (23514)", s == 400 and d.get("code") == "23514", (s, d))
s, d = call("POST", "/project_images", "admin", {"project_id": pid, "storage_path": f"projects/{pid}/process/{uuid.uuid4()}.png", "kind": "process", "sort_order": 1}, "return=representation")
img2 = d[0]["id"] if s == 201 else None
check("A8c insert gambar kedua", s == 201, (s, d))

# ---- A9: query publik sama persis dengan lib/queries.ts
s, d = call("GET", f"/projects?select={sel}&status=eq.published&order=sort_order.asc")
ok = s == 200 and len(d) == 1 and isinstance(d[0]["category"], (dict, type(None))) and len(d[0]["images"]) == 2
check("A9 query publik: relasi category & images ter-embed", ok, (s, d))

# ---- A10: featured: is_featured + nulls last (setFeatured & featured page)
s, _ = call("PATCH", f"/projects?id=eq.{pid}", "admin", {"is_featured": True, "featured_order": 0})
s, d = call("GET", f"/projects?select=id,title,is_featured,featured_order,category:categories(name)&status=eq.published&order=sort_order.asc", "admin")
check("A10 query featured dan publik", s == 200 and d and d[0]["is_featured"] is True, (s, d))
s, d = call("GET", f"/projects?select={sel}&status=eq.published&is_featured=eq.true&order=featured_order.asc.nullslast", "anon")
check("A10b homepage featured (nullslast) berfungsi untuk anon", s == 200 and len(d) == 1, (s, d))

# ---- A11: pencarian judul ilike dengan wildcard PostgREST
s, d = call("GET", "/projects?select=id,title&title=ilike.*Kopi*", "admin")
check("A11 pencarian ilike", s == 200 and len(d) == 1, (s, d))

# ---- A12: reorder (PATCH sort_order per id)
s, d = call("PATCH", f"/projects?id=eq.{pid}", "admin", {"sort_order": 5}, "return=minimal")
check("A12 reorder sort_order", s in (200, 204), (s, d))

# ---- A13: analitik dan kunjungan
s, d = call("POST", "/visitor_events", "anon", {"path": "/portfolio"}, "return=minimal")
check("A13 anon mencatat kunjungan (201/204)", s in (201, 204), (s, d))
s, d = call("GET", "/visitor_events?select=id", "anon")
check("A13b anon tidak bisa membaca visitor_events", s == 200 and d == [], (s, d))
s, d = call("POST", "/rpc/admin_visits_daily", "admin", {"p_days": 30})
check("A13c RPC admin_visits_daily untuk admin", s == 200 and len(d) == 30 and sum(r["visits"] for r in d) >= 1, (s, d))
s, d = call("POST", "/rpc/admin_visits_daily", "anon", {"p_days": 30})
check("A13d RPC admin_visits_daily ditolak untuk anon", s in (401, 403), (s, d))
s, d = call("POST", "/rpc/admin_top_paths", "admin", {"p_days": 30, "p_limit": 8})
check("A13e RPC admin_top_paths", s == 200 and d and d[0]["path"] == "/portfolio", (s, d))

# ---- A14: pengaturan situs: setting_drafts dan publish
s, d = call("POST", "/setting_drafts?on_conflict=key", "admin", {"key":"home","value":{"headline":"Baru","intro":"x"}}, "resolution=merge-duplicates,return=minimal")
check("A14 simpan draft konten (setting_drafts)", s in (200, 201, 204), (s, d))
s, d = call("GET", "/setting_drafts?select=key", "anon")
check("A14b anon tidak bisa membaca setting_drafts", s == 200 and d == [], (s, d))
s, d = call("PATCH", "/site_settings?key=eq.home", "admin", {"value":{"headline":"Baru","intro":"x"}}, "return=minimal")
check("A14c publish konten", s in (200, 204), (s, d))
s, d = call("GET", "/site_settings?select=key,value&key=eq.home", "anon")
check("A14d anon membaca nilai publik terbaru", s == 200 and d[0]["value"]["headline"] == "Baru", (s, d))

# ---- A15: kategori & subkategori nested (categories/page.tsx & project editor)
s, d = call("POST", "/subcategories", "admin", {"category_id": (call("GET","/categories?select=id&slug=eq.packaging","admin")[1][0]["id"]), "name":"Box", "slug":"box", "sort_order":0}, "return=representation")
check("A15 buat subkategori", s == 201, (s, d))
s, d = call("GET", "/categories?select=id,name,sort_order,subcategories(id,name,sort_order)&order=sort_order.asc", "admin")
check("A15b kategori dengan subkategori ter-embed", s == 200 and any(len(c["subcategories"]) == 1 for c in d), (s, d))

# ---- A16: pengguna biasa tidak bisa mengubah pengaturan atau storage
s, d = call("PATCH", "/site_settings?key=eq.home", "user", {"value":{"headline":"x"}}, "return=representation")
check("A16 user biasa tidak bisa ubah site_settings", s == 200 and d == [], (s, d))

# ---- A17: hapus proyek menghapus cascade gambar dan draft
s, d = call("POST", "/project_drafts?on_conflict=project_id", "admin", {"project_id": pid, "data": draft}, "resolution=merge-duplicates,return=minimal")
s, _ = call("DELETE", f"/projects?id=eq.{pid}", "admin", None, "return=minimal")
s, imgs = call("GET", f"/project_images?project_id=eq.{pid}&select=id", "admin")
s, drs = call("GET", f"/project_drafts?project_id=eq.{pid}&select=project_id", "admin")
check("A17 cascade hapus gambar dan draft", imgs == [] and drs == [], (imgs, drs))

passed = sum(1 for _, ok in results if ok)
print(f"\nHASIL: {passed}/{len(results)} lulus")
