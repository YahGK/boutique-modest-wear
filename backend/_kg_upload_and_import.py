import os
import re
import sys
import json
import time
import base64
import shutil
import threading
import subprocess
import webbrowser
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

BASE_DIR = os.path.abspath(os.getcwd())
IMPORT_DIR = os.path.join(BASE_DIR, "kg_import")
os.makedirs(IMPORT_DIR, exist_ok=True)

TITLES = [
    "Chemise homme denim gris foncé",
    "Abaya beige à rayures blanches",
    "Abaya bordeaux brodée argent",
    "Abaya noire brodée perles",
    "Ensemble abaya beige et robe noire ceinturée",
    "Kaftan blanc et doré brodé",
    "Abaya noire texturée à motifs",
    "Derbies cuir noir homme",
    "Chemise blanche col et poignets contrastés",
    "Abaya rose poudré unie",
    "Chemise bordeaux à bandes noires cloutées",
    "Pantalon chino kaki",
    "Pantalon chino anthracite",
    "Chaussures casual bleu marine et daim",
    "Chemise bleu clair motifs abstraits",
    "Oxford cuir marron foncé",
    "Chemise bleu ciel col et poignets imprimés",
    "Abaya bleu nuit perlée",
]

HTML = """<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Import KG shops — 18 produits</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 900px; margin: 24px auto; padding: 0 16px; background: #faf9f5; color: #1b2b22; }
  h1 { font-size: 22px; }
  .hint { background: #eef4ef; border: 1px solid #c9d8cf; padding: 12px; border-radius: 6px; margin-bottom: 16px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  @media (max-width: 700px) { .grid { grid-template-columns: 1fr; } }
  .slot { display: flex; gap: 10px; align-items: center; background: #fff; border: 1px solid #ddd; padding: 8px; margin-bottom: 8px; }
  .slot img { width: 56px; height: 56px; object-fit: cover; border-radius: 4px; background: #eee; }
  .slot .num { font-weight: 700; width: 28px; color: #92704d; }
  .slot .title { flex: 1; font-size: 13px; }
  .slot .btns button { cursor: pointer; margin-left: 4px; }
  #file { margin: 10px 0 20px; }
  #submit { background: #1a3d2e; color: #fff; border: 0; padding: 12px 20px; border-radius: 6px; font-size: 15px; cursor: pointer; }
  #submit:disabled { opacity: .5; cursor: not-allowed; }
  #msg { margin-top: 16px; font-weight: 600; }
</style>
</head>
<body>
  <h1>Importer les 18 produits dans KG shops</h1>
  <div class="hint">
    1. Clique sur <b>Choisir les 18 photos</b> et sélectionne toutes les images d’un coup.<br>
    2. Vérifie que chaque photo correspond au bon titre (utilise les flèches ▲ ▼ pour réordonner si besoin).<br>
    3. Clique sur <b>Envoyer et créer les produits</b>.
  </div>
  <input type="file" id="file" accept="image/*" multiple>
  <div class="grid">
    <div id="list"></div>
    <div id="targets"></div>
  </div>
  <br>
  <button id="submit" disabled>Envoyer et créer les produits</button>
  <div id="msg"></div>

<script>
const TITLES = __TITLES__;
let files = [];

function renderTargets() {
  const el = document.getElementById('targets');
  el.innerHTML = '<b>Ordre attendu :</b><br>' + TITLES.map((t, i) =>
    `<div style="font-size:12px;margin:3px 0;">${String(i+1).padStart(2,'0')} — ${t}</div>`
  ).join('');
}

function renderList() {
  const el = document.getElementById('list');
  el.innerHTML = files.map((f, i) => {
    const url = URL.createObjectURL(f);
    return `<div class="slot">
      <span class="num">${String(i+1).padStart(2,'0')}</span>
      <img src="${url}" />
      <div class="title">${f.name}<br><small style="color:#666">${TITLES[i] || 'En trop'}</small></div>
      <div class="btns">
        <button onclick="move(${i}, -1)" ${i===0?'disabled':''}>▲</button>
        <button onclick="move(${i}, 1)" ${i===files.length-1?'disabled':''}>▼</button>
      </div>
    </div>`;
  }).join('');
  document.getElementById('submit').disabled = (files.length === 0);
}

function move(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= files.length) return;
  [files[i], files[j]] = [files[j], files[i]];
  renderList();
}

document.getElementById('file').addEventListener('change', (e) => {
  files = Array.from(e.target.files);
  renderList();
});

document.getElementById('submit').addEventListener('click', async () => {
  const msg = document.getElementById('msg');
  const btn = document.getElementById('submit');
  btn.disabled = true;
  msg.textContent = 'Envoi des photos en cours...';
  try {
    for (let i = 0; i < files.length; i++) {
      const buf = await files[i].arrayBuffer();
      const res = await fetch(`/upload?idx=${i+1}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: buf
      });
      if (!res.ok) throw new Error('Erreur upload ' + (i+1));
      msg.textContent = `Photo ${i+1} / ${files.length} envoyée...`;
    }
    msg.textContent = 'Création des produits dans Django...';
    const done = await fetch('/done', { method: 'POST' });
    const data = await done.json();
    msg.textContent = data.message || 'Terminé !';
  } catch (err) {
    msg.textContent = 'Erreur : ' + err.message;
    btn.disabled = false;
  }
});

renderTargets();
renderList();
</script>
</body>
</html>
""".replace("__TITLES__", json.dumps(TITLES, ensure_ascii=False))

done_event = threading.Event()

class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def do_GET(self):
        if self.path == "/" or self.path.startswith("/?"):
            body = HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/upload":
            qs = parse_qs(parsed.query)
            idx = int(qs.get("idx", ["0"])[0])
            length = int(self.headers.get("Content-Length", "0"))
            data = self.rfile.read(length)
            ext = ".jpg"
            out = os.path.join(IMPORT_DIR, f"{idx:02d}{ext}")
            with open(out, "wb") as f:
                f.write(data)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"OK")
        elif parsed.path == "/done":
            done_event.set()
            body = json.dumps({"ok": True, "message": "Photos reçues, import en cours..."}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

def run_import():
    import_code = r'''
import os
from decimal import Decimal
from django.core.files import File
from django.utils.text import slugify

from apps.accounts.models import User
from apps.sellers.models import SellerProfile
from apps.stores.models import SellerStore
from apps.products.models import Product, ProductImage, Category, ProductVariant, Size, Color

IMPORT_DIR = os.path.join(os.getcwd(), "kg_import")

ITEMS = [
    ("01.jpg", "Chemise homme denim gris foncé", "Homme", Decimal("4500"), "chemise-homme-denim-gris"),
    ("02.jpg", "Abaya beige à rayures blanches", "Femme", Decimal("7500"), "abaya-beige-rayures-blanches"),
    ("03.jpg", "Abaya bordeaux brodée argent", "Femme", Decimal("8500"), "abaya-bordeaux-brodee-argent"),
    ("04.jpg", "Abaya noire brodée perles", "Femme", Decimal("8500"), "abaya-noire-brodee-perles"),
    ("05.jpg", "Ensemble abaya beige et robe noire ceinturée", "Femme", Decimal("7900"), "ensemble-abaya-beige-robe-noire"),
    ("06.jpg", "Kaftan blanc et doré brodé", "Femme", Decimal("9500"), "kaftan-blanc-dore-brode"),
    ("07.jpg", "Abaya noire texturée à motifs", "Femme", Decimal("7800"), "abaya-noire-texturee-motifs"),
    ("08.jpg", "Derbies cuir noir homme", "Homme", Decimal("6500"), "derbies-cuir-noir-homme"),
    ("09.jpg", "Chemise blanche col et poignets contrastés", "Homme", Decimal("4500"), "chemise-blanche-col-poignets-contrastes"),
    ("10.jpg", "Abaya rose poudré unie", "Femme", Decimal("6900"), "abaya-rose-poudre-unie"),
    ("11.jpg", "Chemise bordeaux à bandes noires cloutées", "Homme", Decimal("4900"), "chemise-bordeaux-bandes-noires"),
    ("12.jpg", "Pantalon chino kaki", "Homme", Decimal("3800"), "pantalon-chino-kaki"),
    ("13.jpg", "Pantalon chino anthracite", "Homme", Decimal("3800"), "pantalon-chino-anthracite"),
    ("14.jpg", "Chaussures casual bleu marine et daim", "Homme", Decimal("5900"), "chaussures-casual-bleu-marine-daim"),
    ("15.jpg", "Chemise bleu clair motifs abstraits", "Homme", Decimal("4200"), "chemise-bleu-clair-motifs"),
    ("16.jpg", "Oxford cuir marron foncé", "Homme", Decimal("6800"), "oxford-cuir-marron-fonce"),
    ("17.jpg", "Chemise bleu ciel col et poignets imprimés", "Homme", Decimal("4500"), "chemise-bleu-ciel-col-poignets-imprimes"),
    ("18.jpg", "Abaya bleu nuit perlée", "Femme", Decimal("8200"), "abaya-bleu-nuit-perlee"),
]

def has_field(model, name):
    return any(f.name == name for f in model._meta.get_fields())

def set_if(obj, field, value):
    if has_field(obj.__class__, field):
        setattr(obj, field, value)

# Echelle : si anciens prix en EUR (<1000), on met en FDJ (x100)
for p in Product.objects.all():
    if p.base_price and p.base_price < Decimal("1000"):
        p.base_price = (p.base_price * Decimal("100")).quantize(Decimal("1"))
        if getattr(p, "promo_price", None) and p.promo_price < Decimal("1000"):
            p.promo_price = (p.promo_price * Decimal("100")).quantize(Decimal("1"))
        p.save(update_fields=["base_price", "promo_price"])
print("Anciens prix mis à l'échelle FDJ OK")

# 1. User KG shops
email = "Yahyakg72@gmail.com"
user = User.objects.filter(email__iexact=email).first()
if not user:
    u_defaults = {"is_active": True}
    if has_field(User, "role"):
        u_defaults["role"] = "vendeur"
    if has_field(User, "username"):
        u_defaults["username"] = email
    user = User.objects.create_user(email=email, password="KgShop123!Test", **u_defaults)
    print("User créé :", email)
else:
    set_if(user, "role", "vendeur")
    set_if(user, "is_active", True)
    user.save()
    print("User existant :", email)

# 2. SellerProfile
user_fk = next((f.name for f in SellerProfile._meta.fields if f.is_relation and f.related_model.__name__ == "User"), None)
seller = SellerProfile.objects.filter(**{user_fk: user}).first() if user_fk else SellerProfile.objects.filter(commercial_name__iexact="KG shops").first()
if not seller:
    s_data = {"commercial_name": "KG shops"}
    if user_fk: s_data[user_fk] = user
    seller = SellerProfile(**s_data)
else:
    seller.commercial_name = "KG shops"
set_if(seller, "status", getattr(getattr(SellerProfile, "Status", None), "ACTIVE", "active"))
set_if(seller, "phone", "77278461")
set_if(seller, "city", "Marseille")
set_if(seller, "country", "Djibouti")
set_if(seller, "address", "paris")
seller.save()
print("SellerProfile :", seller.commercial_name)

# 3. SellerStore
seller_fk = next((f.name for f in SellerStore._meta.fields if f.is_relation and f.related_model.__name__ == "SellerProfile"), None)
store = SellerStore.objects.filter(**{seller_fk: seller}).first() if seller_fk else SellerStore.objects.filter(slug="kg-shops").first()
if not store:
    st_data = {}
    if seller_fk: st_data[seller_fk] = seller
    store = SellerStore(**st_data)
    if has_field(SellerStore, "name"): store.name = "KG shops"
    if has_field(SellerStore, "shop_name"): store.shop_name = "KG shops"
    store.slug = "kg-shops"
    set_if(store, "is_active", True)
else:
    store.slug = "kg-shops"
    set_if(store, "is_active", True)
store.save()
print("Boutique :", store.slug)

# 4. Cat / Size / Color existants
cat_homme = Category.objects.filter(name__iexact="Homme").first() or Category.objects.first()
cat_femme = Category.objects.filter(name__iexact="Femme").first() or Category.objects.first()
size_m = Size.objects.filter(name__iexact="M").first() or Size.objects.first()
color_std = Color.objects.first()

# 5. Produits
created = 0
for fname, title, cat_name, price, slug_base in ITEMS:
    img_path = os.path.join(IMPORT_DIR, fname)
    if not os.path.exists(img_path):
        print("MISSING:", img_path)
        continue

    cat = cat_femme if cat_name == "Femme" else cat_homme
    slug = slug_base
    i = 2
    while Product.objects.filter(slug=slug).exists():
        slug = f"{slug_base}-{i}"
        i += 1

    p_data = {
        "name": title,
        "slug": slug,
        "description": f"{title} — sélection KG shops.",
        "base_price": price,
        "is_active": True,
    }
    if has_field(Product, "moderation_status"): p_data["moderation_status"] = "approved"
    seller_prod_fk = next((f.name for f in Product._meta.fields if f.is_relation and f.related_model.__name__ == "SellerProfile"), None)
    if seller_prod_fk: p_data[seller_prod_fk] = seller
    if has_field(Product, "store"): p_data["store"] = store
    if has_field(Product, "created_by"): p_data["created_by"] = user
    cat_fk = next((f.name for f in Product._meta.fields if f.is_relation and f.related_model.__name__ == "Category"), None)
    if cat_fk: p_data[cat_fk] = cat

    product = Product.objects.create(**p_data)
    if has_field(Product, "categories"): product.categories.add(cat)

    if has_field(Product, "image"):
        with open(img_path, "rb") as f:
            product.image.save(fname, File(f), save=False)
        product.save()

    if ProductImage:
        pi = ProductImage(product=product)
        with open(img_path, "rb") as f:
            pi.image.save(fname, File(f), save=False)
        set_if(pi, "is_primary", True)
        set_if(pi, "is_main", True)
        set_if(pi, "alt_text", title)
        pi.save()

    v_data = {
        "product": product,
        "sku": f"KG-{product.id:04d}-M-STD",
    }
    if size_m: v_data["size"] = size_m
    if color_std: v_data["color"] = color_std
    if has_field(ProductVariant, "stock"): v_data["stock"] = 20
    if has_field(ProductVariant, "stock_quantity"): v_data["stock_quantity"] = 20
    if has_field(ProductVariant, "is_active"): v_data["is_active"] = True
    ProductVariant.objects.get_or_create(sku=v_data["sku"], defaults=v_data)

    created += 1
    print(f"OK {created:02d} -> {title} ({price} FDJ)")

print("TOTAL PRODUITS KG SHOP:", created)
'''
    tmp = os.path.join(BASE_DIR, "_run_kg_import.py")
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(import_code)
    py_exe = sys.executable
    res = subprocess.run([py_exe, "manage.py", "shell", "-c", f"exec(open(r'{tmp}', encoding='utf-8').read())"], cwd=BASE_DIR, capture_output=True, text=True)
    print(res.stdout)
    if res.stderr:
        print("STDERR:", res.stderr)
    try:
        os.remove(tmp)
    except Exception:
        pass

server = HTTPServer(("127.0.0.1", 8765), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()

print("Page ouverte dans le navigateur : http://127.0.0.1:8765")
print("Sélectionne tes 18 photos et clique sur le bouton.")
webbrowser.open("http://127.0.0.1:8765")

try:
    done_event.wait(timeout=600)
finally:
    server.shutdown()

run_import()
print("IMPORT TERMINE.")