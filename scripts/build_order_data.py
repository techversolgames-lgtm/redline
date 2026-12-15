"""Copy client color-chart textures and build the local order catalog."""

from __future__ import annotations

import json
import re
import shutil
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(r"d:\Downloads\clrchart\clrchart")
DEST = ROOT / "public" / "clrchart"
DATA = ROOT / "src" / "data"
UA = {"User-Agent": "Mozilla/5.0"}

LEATHERS = [
    ("Black", "Solid leather", "Black"),
    ("Beige", "Solid leather", "Beige"),
    ("Burgundy", "Solid leather", "Burgundy"),
    ("Camel", "Solid leather", "Camel"),
    ("Charcoal", "Solid leather", "Charcoal"),
    ("Cognac", "Solid leather", "Cognac"),
    ("Cream", "Solid leather", "Cream"),
    ("Dark green", "Solid leather", "Dark green"),
    ("Dark blue", "Solid leather", "Dark blue"),
    ("Dark red", "Solid leather", "Dark red"),
    ("Hazelnut", "Solid leather", "Hazelnut"),
    ("Light gray", "Solid leather", "Light gray"),
    ("Lime green", "Solid leather", "Lime green"),
    ("Medium blue", "Solid leather", "Medium blue"),
    ("Medium gray", "Solid leather", "Medium gray"),
    ("Millenium yellow", "Solid leather", "Millenium yellow"),
    ("Orange", "Solid leather", "Orange"),
    ("Oyster", "Solid leather", "Oyster"),
    ("Pink", "Solid leather", "Pink"),
    ("Purple", "Solid leather", "Purple"),
    ("Red", "Solid leather", "Red"),
    ("Saddle", "Solid leather", "Saddle"),
    ("Sierra", "Solid leather", "Sierra"),
    ("Stone", "Solid leather", "Stone"),
    ("Tan", "Solid leather", "Tan"),
    ("Taupe", "Solid leather", "Taupe"),
    ("Violety blue", "Solid leather", "Violety blue"),
    ("White", "Solid leather", "White"),
    ("Black PRF", "Perforated leather", "Black"),
    ("Camel PRF", "Perforated leather", "Camel"),
    ("Charcoal PRF", "Perforated leather", "Charcoal"),
    ("Dark blue PRF", "Perforated leather", "Dark blue"),
    ("Hazelnut PRF", "Perforated leather", "Hazelnut"),
    ("Light gray PRF", "Perforated leather", "Light gray"),
    ("Medium gray PRF", "Perforated leather", "Medium gray"),
    ("Millenium PRF", "Perforated leather", "Millenium yellow"),
    ("Red PRF", "Perforated leather", "Red"),
    ("Sierra PRF", "Perforated leather", "Sierra"),
    ("Tan PRF", "Perforated leather", "Tan"),
    ("Violety blue PRF", "Perforated leather", "Violety blue"),
    ("White PRF", "Perforated leather", "White"),
    ("Black NAPPA", "Nappa leather", "Black"),
    ("Black NAPPA PRF", "Nappa leather", "Black perforated"),
    ("Grabber blue NAPPA", "Nappa leather", "Grabber blue"),
    ("ALC 9040", "Alcantara", "Black (9040)"),
    ("ALC 9002", "Alcantara", "Dark charcoal (9002)"),
    ("ALC 9052", "Alcantara", "Charcoal (9052)"),
    ("ALC 4996", "Alcantara", "Red (4996)"),
    ("ALC 7586", "Alcantara", "Cobalt blue (7586)"),
    ("Beige ALC", "Faux Alcantara", "Beige"),
    ("Black ALC", "Faux Alcantara", "Black"),
    ("Blue ALC", "Faux Alcantara", "Blue"),
    ("Dove ALC", "Faux Alcantara", "Dove"),
    ("Red ALC", "Faux Alcantara", "Red"),
    ("Black CF", "Carbon-fiber vinyl", "Black"),
    ("Blue CF", "Carbon-fiber vinyl", "Blue"),
    ("Charcoal CF", "Carbon-fiber vinyl", "Charcoal"),
    ("Orange CF", "Carbon-fiber vinyl", "Orange"),
    ("Red CF", "Carbon-fiber vinyl", "Red"),
    ("Silver CF", "Carbon-fiber vinyl", "Silver"),
    ("Yellow CF", "Carbon-fiber vinyl", "Yellow"),
    ("BRIDE BLK", "Bride", "Black"),
    ("BRIDE RED", "Bride", "Red"),
]

THREADS = [
    "Black",
    "Beige",
    "Brown",
    "Burgundy",
    "Camel",
    "Charcoal",
    "Cognac",
    "Cream",
    "Dark blue",
    "Dark green",
    "Dark red",
    "Grabber blue",
    "Hazelnut",
    "Light blue",
    "Light green",
    "Light gray",
    "Light pink",
    "Light yellow",
    "Lime green",
    "Medium blue",
    "Medium green",
    "Medium gray",
    "Millenium yellow",
    "Orange",
    "Oyster",
    "Pink",
    "Purple",
    "Red",
    "Tan",
    "Taupe",
    "Teal",
    "Turquoise",
    "Saddle",
    "Sierra",
    "Silver",
    "Stone",
    "Violety blue",
    "White",
]


def norm(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower())


def index_files(folder: Path) -> dict[str, Path]:
    found: dict[str, Path] = {}
    if not folder.exists():
        return found
    rank = {".webp": 0, ".png": 1, ".jpg": 2, ".jpeg": 3}
    for path in folder.iterdir():
        if not path.is_file():
            continue
        if path.suffix.lower() not in rank:
            continue
        key = norm(path.stem)
        current = found.get(key)
        if current is None or rank[path.suffix.lower()] < rank[current.suffix.lower()]:
            found[key] = path
    return found


def sample(path: Path) -> str:
    with Image.open(path) as image:
        rgb = image.convert("RGB").resize((1, 1), Image.Resampling.BOX)
        red, green, blue = rgb.getpixel((0, 0))
    return f"#{red:02x}{green:02x}{blue:02x}"


def publish(path: Path, relative: str) -> str:
    target = DEST / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(path, target)
    return "/clrchart/" + relative.replace("\\", "/")


def build_swatches() -> None:
    leather_files = index_files(SRC)
    thread_files = index_files(SRC / "thread")
    leathers = []
    missing = []
    for material_id, group, label in LEATHERS:
        source = leather_files.get(norm(material_id))
        stripe = leather_files.get("stripe" + norm(material_id))
        if source is None:
            missing.append(material_id)
            continue
        swatch = publish(source, source.name)
        stripe_url = publish(stripe, stripe.name) if stripe else swatch
        leathers.append(
            {
                "id": material_id,
                "label": label,
                "group": group,
                "swatch": swatch,
                "stripe": stripe_url,
                "hex": sample(source),
            }
        )
    threads = []
    for material_id in THREADS:
        source = thread_files.get(norm(material_id)) or leather_files.get(norm(material_id))
        if source is None:
            missing.append("thread " + material_id)
            continue
        relative = f"thread/{source.name}" if source.parent.name == "thread" else source.name
        threads.append(
            {
                "id": material_id,
                "label": material_id,
                "swatch": publish(source, relative),
                "hex": sample(source),
            }
        )
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / "swatches.json").write_text(json.dumps({"leathers": leathers, "threads": threads}, indent=2), encoding="utf-8")
    print(f"swatches {len(leathers)} leathers, {len(threads)} threads")
    if missing:
        print("missing", ", ".join(missing))


def fetch(url: str) -> str:
    request = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(request, timeout=40) as response:
        return response.read().decode("utf-8", "replace")


def parse_products(html: str) -> list[dict]:
    blocks = re.findall(
        r'class="order">([^<]+)</a>[\s\S]{0,6000}?class="price" product="([^"]+)">(\d+)',
        html,
    )
    products = []
    seen = set()
    for name, sku, price in blocks:
        if sku in seen:
            continue
        seen.add(sku)
        products.append({"sku": sku, "name": re.sub(r"\s+", " ", name).strip(), "price": int(price)})
    return products


def build_catalog() -> None:
    order_html = Path(r"C:\Users\User\AppData\Local\Temp\order.php.html").read_text(encoding="utf-8", errors="replace")
    makes = []
    for value, label in re.findall(r'<option value="([^"]+)">([^<]+)</option>', order_html):
        if value == "none" or value in makes:
            continue
        if label.strip() == value:
            makes.append(value)
    print(f"makes {len(makes)}")

    def models_for(make: str) -> tuple[str, list[dict]]:
        url = "https://www.redlinegoods.com/getDataTop.php?level=make_top&key_top=" + urllib.parse.quote(make)
        text = fetch(url)
        models = []
        for label, model_id in re.findall(r"new Option\('((?:\\'|[^'])*)','((?:\\'|[^'])*)'\)", text):
            models.append(
                {
                    "id": model_id.replace("\\'", "'").replace("\\/", "/"),
                    "label": label.replace("\\'", "'").replace("\\/", "/"),
                }
            )
        return make, models

    catalog_models: dict[str, list[dict]] = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = [pool.submit(models_for, make) for make in makes]
        for future in as_completed(futures):
            make, models = future.result()
            catalog_models[make] = models
            print(f"models {make} {len(models)}")

    unique: dict[str, str] = {}
    for make in makes:
        for model in catalog_models.get(make, []):
            unique.setdefault(model["id"], model["label"])

    def products_for(model_id: str) -> tuple[str, list[dict]]:
        slug = urllib.parse.quote(model_id, safe="")
        try:
            html = fetch(f"https://www.redlinegoods.com/{slug}shiftboot.php")
        except Exception as error:
            print(f"fail {model_id} {error}")
            return model_id, []
        return model_id, parse_products(html)

    products: dict[str, list[dict]] = {}
    ids = list(unique)
    print(f"fetching products for {len(ids)} models")
    done = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = [pool.submit(products_for, model_id) for model_id in ids]
        for future in as_completed(futures):
            model_id, rows = future.result()
            products[model_id] = rows
            done += 1
            if done % 40 == 0 or done == len(ids):
                print(f"products {done}/{len(ids)}")

    payload = {
        "makes": [
            {
                "id": make,
                "models": [
                    {**model, "products": products.get(model["id"], [])}
                    for model in catalog_models.get(make, [])
                ],
            }
            for make in makes
        ]
    }
    (DATA / "catalog.json").write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    filled = sum(1 for rows in products.values() if rows)
    print(f"catalog models {len(ids)} with products {filled}")


if __name__ == "__main__":
    build_swatches()
    sample_html = Path(r"C:\Users\User\AppData\Local\Temp\e46boot.html").read_text(encoding="utf-8", errors="replace")
    sample_products = parse_products(sample_html)
    print("e46 products", len(sample_products))
    for row in sample_products:
        print(f"  {row['price']} {row['sku']} {row['name']}")
    build_catalog()
