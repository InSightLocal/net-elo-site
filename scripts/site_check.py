#!/usr/bin/env python3
"""Static checks before Net Elo GitHub Pages publication (no network required)."""
from __future__ import annotations
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from posixpath import normpath
import json
from html import unescape
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
BLOG_HTMLS = sorted((ROOT / "blog").glob("*.html"))
HTMLS = sorted(ROOT.glob("*.html")) + BLOG_HTMLS
KNOWN_INDEXABLE = {
    "index.html", "aide-menagere.html", "vitres.html", "sap.html",
    "a-propos.html", "faq.html", "contact.html", "secteur-intervention.html", "plan-du-site.html", "accessibilite.html", "mentions-legales.html",
}
KNOWN_INDEXABLE.update(p.relative_to(ROOT).as_posix() for p in BLOG_HTMLS)
failures = []

def public_url(name):
    if name == "index.html":
        name = ""
    elif name.endswith("/index.html"):
        name = name.removesuffix("index.html")
    return "https://net-elo.fr/" + name

def resolve_local(name, url):
    path = urlsplit(url).path
    if not path:
        return name
    parent = Path(name).parent.as_posix()
    local = normpath(path.lstrip("/") if path.startswith("/") else f"{parent}/{path}")
    if local == "." or (ROOT / local).is_dir():
        return (Path(local) / "index.html").as_posix()
    return local

# Security invariants for this intentionally static GitHub Pages site.
for path in [*ROOT.rglob("*.php"), ROOT / "composer.json", ROOT / "composer.lock"]:
    if path.exists(): failures.append(f"Fichier serveur inattendu : {path.relative_to(ROOT)}")
if (ROOT / "vendor").exists(): failures.append("Dossier vendor inattendu sur un site statique")

# This repository publishes its contents directly: refuse accidental backend and
# private credential files, even if they are not linked by any page.
private_names = {".env", ".npmrc", ".pypirc", "id_rsa", "id_ed25519"}
retired_dirs = {"gestion", "supabase", "cloudflare", ".wrangler", ".supabase", "node_modules"}
for path in ROOT.rglob("*"):
    rel = path.relative_to(ROOT)
    if ".git" in rel.parts: continue
    if set(rel.parts) & retired_dirs or (
        path.is_file() and (path.name in private_names
        or (path.name.startswith(".env.") and path.name != ".env.example")
        or path.suffix.lower() in {".pem", ".key", ".p12", ".pfx", ".php"}
        or path.name.startswith("wrangler."))
    ):
        failures.append(f"Fichier/dossier incompatible avec le site public : {rel}")

dangerous_js = {
    r"\beval\s*\(": "eval()",
    r"\bnew\s+Function\s*\(": "new Function()",
    r"document\.write\s*\(": "document.write()",
    r"\.innerHTML\s*=": "affectation innerHTML",
}
for js_path in ROOT.rglob("*.js"):
    if ".git" in js_path.relative_to(ROOT).parts: continue
    source = js_path.read_text(encoding="utf-8")
    for pattern, label in dangerous_js.items():
        if re.search(pattern, source, re.I):
            failures.append(f"{js_path.name}: construction JavaScript interdite ({label})")

def unique_json_object(pairs):
    """Reject duplicate properties, including nested JSON-LD objects."""
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Propriété JSON-LD en double : {key}")
        result[key] = value
    return result

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.h1 = 0
        self.main = 0
        self.images = []
        self.ids = set()
        self.hrefs = []
        self.links = []
        self.scripts = []
        self.forms = []
        self.csp = []
        self.resources = []
        self.referrer = []
        self.robots = ""
        self.jsonld = []
        self._script = False
        self._buffer = []
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "h1": self.h1 += 1
        if tag == "main": self.main += 1
        if d.get("id"): self.ids.add(d["id"])
        if tag == "img": self.images.append(d)
        if tag == "a" and d.get("href"): self.hrefs.append(d["href"])
        if tag == "link":
            self.links.append(d)
            if set(d.get("rel", "").split()) & {"stylesheet", "icon", "apple-touch-icon", "manifest", "preload"}:
                self.resources.append(d.get("href", ""))
        if tag == "script" and "src" in d:
            self.scripts.append(d)
            self.resources.append(d["src"])
        if tag == "form": self.forms.append(d)
        if tag == "meta" and d.get("http-equiv", "").lower() == "content-security-policy":
            self.csp.append(d.get("content", ""))
        if tag == "meta" and d.get("name", "").lower() == "referrer":
            self.referrer.append(d.get("content", ""))
        if tag in {"img", "source"} and "srcset" in d:
            self.resources.extend(item.strip().split()[0] for item in d["srcset"].split(",") if item.strip())
        if tag == "meta" and d.get("name") == "robots": self.robots = d.get("content", "")
        if tag == "script" and d.get("type") == "application/ld+json":
            self._script = True
            self._buffer = []
    def handle_data(self, data):
        if self._script: self._buffer.append(data)
    def handle_endtag(self, tag):
        if tag == "script" and self._script:
            try: self.jsonld.append(json.loads("".join(self._buffer), object_pairs_hook=unique_json_object))
            except Exception as exc: failures.append(f"JSON-LD invalide: {exc}")
            self._script = False

parsed = {}
for path in HTMLS:
    html = path.read_text(encoding="utf-8")
    page = Page()
    page.feed(html)
    parsed[path.relative_to(ROOT).as_posix()] = page

for path in HTMLS:
    name = path.relative_to(ROOT).as_posix()
    html = path.read_text(encoding="utf-8")
    page = parsed[name]
    if re.search(r"javascript\s*:", html, re.I): failures.append(f"{path.name}: URL javascript: interdite")
    if re.search(r"\son[a-z]+\s*=", html, re.I): failures.append(f"{path.name}: gestionnaire événement inline interdit")
    if re.search(r"(?:src|href)=[\\\"\\\']http://", html, re.I): failures.append(f"{path.name}: ressource HTTP non chiffrée")
    expected_csp = "default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self' https://www.googletagmanager.com; style-src 'self'; img-src 'self' data: https://www.googletagmanager.com https://*.google-analytics.com; connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com; font-src 'self'; frame-src 'none'; form-action mailto:; manifest-src 'self'"
    if name == 'contact.html':
        expected_csp = expected_csp.replace('https://*.google.com; font-src', 'https://*.google.com https://submit-form.com; font-src').replace('form-action mailto:;', 'form-action https://submit-form.com;')
    if page.csp != [expected_csp]:
        failures.append(f"{name}: CSP manquante ou différente")
    if page.referrer != ["strict-origin-when-cross-origin"]:
        failures.append(f"{name}: politique de référent manquante")
    if [urlsplit(d.get("src", "")).path for d in page.scripts] != ["/site-config.js", "/site.js"] or any("defer" not in d for d in page.scripts):
        failures.append(f"{name}: scripts externes inattendus, doublons ou chargement non différé")
    for resource in page.resources:
        if not resource or urlsplit(resource).scheme or urlsplit(resource).netloc or not (ROOT / resolve_local(name, resource)).is_file():
            failures.append(f"{name}: ressource locale manquante ou distante {resource}")
    for form in page.forms:
        if name != "contact.html" or form.get("action") != "https://submit-form.com/GfTJjlP52" or form.get("method", "").lower() != "post":
            failures.append(f"{name}: formulaire non autorisé")
    if name == "contact.html" and len(page.forms) != 1:
        failures.append("contact.html : formulaire de devis absent ou dupliqué")
    if page.h1 != 1: failures.append(f"{path.name}: {page.h1} H1")
    if page.main != 1: failures.append(f"{path.name}: {page.main} main")
    if path.name != "404.html" and ("menu-toggle" not in page.ids or "site-navigation" not in page.ids):
        failures.append(f"{path.name}: navigation mobile manquante")
    for attrs in page.images:
        if not attrs.get("alt"): failures.append(f"{path.name}: image sans texte alternatif")
        if not attrs.get("width") or not attrs.get("height"):
            failures.append(f"{path.name}: image sans dimensions")
        src = attrs.get("src", "").split("?")[0]
        if src and not src.startswith(("http://","https://","data:")):
            if not (ROOT / resolve_local(name, src)).is_file():
                failures.append(f"{path.name}: image inexistante {src}")
    for href in page.hrefs:
        parsed_url = urlsplit(href)
        if parsed_url.scheme or parsed_url.netloc: continue
        if href.startswith(("mailto:","tel:")): continue
        target = resolve_local(name, href)
        if not (ROOT / target).is_file(): failures.append(f"{path.name}: lien absent {href}")
        if parsed_url.fragment and target in parsed:
            if parsed_url.fragment not in parsed[target].ids:
                failures.append(f"{path.name}: ancre absente {href}")
    if name in KNOWN_INDEXABLE:
        expected = public_url(name)
        if not any(x.get("rel") == "canonical" and x.get("href") == expected for x in page.links):
            failures.append(f"{path.name}: canonical absent ou erroné")
        if "noindex" in page.robots: failures.append(f"{path.name}: noindex inattendu")
    if path.name == "404.html" and "noindex" not in page.robots:
        failures.append("404.html doit être noindex")

sitemap = ET.parse(ROOT / "sitemap.xml").getroot()
ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
locations = [node.text for node in sitemap.findall(f".//{ns}loc")]
expected_locations = {public_url(name) for name in KNOWN_INDEXABLE}
if len(locations) != len(set(locations)):
    failures.append("Sitemap : URL dupliquée")
if set(locations) != expected_locations:
    failures.append(f"Sitemap différent des pages indexables : {set(locations)^expected_locations}")
# Visitors must be able to find both indexable and utility pages from the plan.
plan_targets = {resolve_local("plan-du-site.html", href) for href in parsed["plan-du-site.html"].hrefs if not urlsplit(href).scheme and not urlsplit(href).netloc}
if not (KNOWN_INDEXABLE | {"cgu.html", "confidentialite.html", "cookies.html"}) <= plan_targets:
    failures.append("Plan du site incomplet")
if "index.html" in parsed["plan-du-site.html"].hrefs:
    failures.append("Plan du site : lien accueil non canonique")
for name in ("cgu.html", "confidentialite.html", "cookies.html"):
    if "noindex" not in parsed[name].robots:
        failures.append(f"{name}: noindex attendu")
for file in ("hero-interieur.webp","hero-interieur-mobile.webp","logo-net-elo.webp",
             "logo-sap-credit.webp","illustration-aide-menagere.webp",
             "illustration-lavage-vitres.webp"):
    if not (ROOT / file).is_file(): failures.append(f"Image optimisée manquante : {file}")
# Guard against reintroduction of retired prices and obsolete generators.
business_sources = [
    ROOT / "index.html", ROOT / "aide-menagere.html", ROOT / "vitres.html",
    ROOT / "faq.html", ROOT / "contact.html", ROOT / "secteur-intervention.html",
    ROOT / "llms.txt",
]
joined = "\n".join(p.read_text(encoding="utf-8") for p in business_sources if p.exists())
# The current local occasional cleaning rate is 28 EUR/hour.
# Validate actual structured prices rather than banning the number globally.
def offer_amount(offer):
    spec = offer.get("priceSpecification", {})
    return str(spec.get("price", spec.get("minPrice", offer.get("price", ""))))

for filename, expected in (("aide-menagere.html", {"25", "26", "28", "30"}), ("vitres.html", {"50"})):
    services = [j for j in parsed[filename].jsonld if j.get("@type") == "Service"]
    offers = services[0].get("offers", []) if services else []
    if isinstance(offers, dict): offers = [offers]
    if {offer_amount(o) for o in offers} != expected:
        failures.append(f"{filename}: tarifs structurés incohérents")
    for offer in offers:
        spec = offer.get("priceSpecification", {})
        if filename == "aide-menagere.html" and spec.get("unitCode") != "HUR":
            failures.append(f"{filename}: unité horaire manquante")
        if filename == "vitres.html" and str(spec.get("minPrice")) != "50":
            failures.append(f"{filename}: forfait minimum 50 EUR manquant")
home = next((j for j in parsed["index.html"].jsonld if j.get("@type") == "LocalBusiness"), {})
catalog = home.get("hasOfferCatalog", {}).get("itemListElement", [])
if {offer_amount(o) for o in catalog} != {"25", "26", "28", "30", "50"}:
    failures.append("Accueil : catalogue tarifaire incohérent")
# The inline schemas are the published source of truth. Compare the
# same entities and prices across the pages that describe them.
service = next((j for j in parsed["aide-menagere.html"].jsonld if j.get("@type") == "Service"), {})
windows = next((j for j in parsed["vitres.html"].jsonld if j.get("@type") == "Service"), {})
service_offers = service.get("offers", [])
windows_offers = windows.get("offers", {})
if isinstance(windows_offers, dict): windows_offers = [windows_offers]
def price_signature(o):
    return (offer_amount(o), o.get("priceSpecification", {}).get("unitCode"),
            o.get("validFrom"), o.get("validThrough"))
if {price_signature(o) for o in catalog} != {price_signature(o) for o in service_offers + windows_offers}:
    failures.append("JSON-LD : catalogue accueil différent des pages de prestations")
for offers in (catalog, service_offers):
    if not any(offer_amount(o) == "25" and o.get("validThrough") == "2026-12-31T23:59:59+01:00" for o in offers):
        failures.append("JSON-LD : échéance du tarif régulier 2026 manquante")
    if not any(offer_amount(o) == "26" and o.get("validFrom") == "2027-01-01T00:00:00+01:00" for o in offers):
        failures.append("JSON-LD : entrée en vigueur du tarif régulier 2027 manquante")
for j in (service, windows):
    if j.get("provider", {}).get("@id") != home.get("@id"):
        failures.append("JSON-LD : prestataire différent de l’entreprise d’accueil")
people = [node for j in parsed["index.html"].jsonld for node in j.get("@graph", []) if node.get("@type") == "Person"]
about_person = next((j for j in parsed["a-propos.html"].jsonld if j.get("@type") == "Person"), {})
if len(people) != 1 or any(people[0].get(k) != about_person.get(k) for k in ("@id", "name", "jobTitle", "worksFor", "url")):
    failures.append("JSON-LD : identité Élodie incohérente entre accueil et à propos")
if not people or home.get("founder", {}).get("@id") != people[0].get("@id"):
    failures.append("JSON-LD : lien fondatrice absent")

# Verify the actual displayed FAQ, not merely valid JSON-LD.
def visible_text(markup):
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", "", markup))).strip()

for filename, pattern in (
    ("index.html", r'<article class="answer-card">\s*<h3>(.*?)</h3>\s*<p>(.*?)</p>'),
    ("faq.html", r'<details(?: open)?><summary>(.*?)</summary><p>(.*?)</p></details>'),
):
    markup = (ROOT / filename).read_text(encoding="utf-8")
    questions = [(visible_text(q), visible_text(a)) for q, a in re.findall(pattern, markup, re.S)]
    faq = next((j for j in parsed[filename].jsonld if j.get("@type") == "FAQPage"), {})
    structured = [(q.get("name"), q.get("acceptedAnswer", {}).get("text")) for q in faq.get("mainEntity", [])]
    if not questions or questions != structured:
        failures.append(f"{filename}: FAQ visible différente du JSON-LD")

# No public storefront: the advertised Mon–Fri hours are telephone contact hours.
hours = home.get("contactPoint", {}).get("hoursAvailable", [])
if (not hours or hours[0].get("opens") != "08:00" or hours[0].get("closes") != "18:00"
        or set(hours[0].get("dayOfWeek", [])) != {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday"}):
    failures.append("Accueil : horaires d’appel structurés incorrects")
area = {x.get("name") for x in home.get("areaServed", [])}
for filename in ("aide-menagere.html", "vitres.html", "sap.html", "secteur-intervention.html"):
    item = next((j for j in parsed[filename].jsonld if j.get("@type") == "Service"), {})
    if {x.get("name") for x in item.get("areaServed", [])} != area:
        failures.append(f"{filename}: communes structurées différentes de l’accueil")

for filename in ("index.html", "aide-menagere.html"):
    needed = {"simulateur", "sim-hours", "sim-service", "sim-zone", "sim-period",
              "sim-holiday", "sim-gross", "sim-rate", "sim-duration", "sim-net", "sim-quote"}
    if not needed <= parsed[filename].ids:
        failures.append(f"{filename}: simulateur incomplet")

if re.search(r"(?:lavage de vitres|vitres)[^\n]{0,100}(?:à partir de|dès)\s*30\s*€", joined, re.I): failures.append("Ancien tarif vitres 30 € détecté")
for retired in (
    ".github/workflows/integrate-structured-data.yml",
    ".github/workflows/prepare-site-assets.yml",
    ".github/workflows/seo-phase2.yml",
):
    if (ROOT / retired).exists(): failures.append(f"Workflow obsolète encore présent : {retired}")

if failures:
    print("\n".join("ERREUR — " + x for x in failures))
    sys.exit(1)
print(f"Site Net Elo validé : {len(HTMLS)} pages HTML, {len(locations)} URLs sitemap, ressources, liens et JSON-LD.")
