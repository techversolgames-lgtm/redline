"""Build the vehicle catalog from pages already saved on this computer."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEMP = Path(r"C:\Users\User\AppData\Local\Temp")


def unescape(value: str) -> str:
    return value.replace("\\'", "'").replace("\\/", "/")


def options(text: str) -> list[dict]:
    rows = []
    seen = set()
    for label, model_id in re.findall(r"new Option\('((?:\\'|[^'])*)','((?:\\'|[^'])*)'\)", text):
        model_id = unescape(model_id)
        if model_id in seen:
            continue
        seen.add(model_id)
        rows.append({"id": model_id, "label": unescape(label), "products": []})
    return rows


def products(html: str) -> list[dict]:
    found = []
    seen = set()
    for name, sku, price in re.findall(
        r'class="order">([^<]+)</a>[\s\S]{0,6000}?class="price" product="([^"]+)">(\d+)',
        html,
    ):
        if sku in seen:
            continue
        seen.add(sku)
        found.append({"sku": sku, "name": re.sub(r"\s+", " ", name).strip(), "price": int(price)})
    return found


def main() -> None:
    order_html = (TEMP / "order.php.html").read_text(encoding="utf-8", errors="replace")
    makes = []
    for value, label in re.findall(r'<option value="([^"]+)">([^<]+)</option>', order_html):
        if value != "none" and label.strip() == value and value not in makes:
            makes.append(value)

    all_models = options((TEMP / "getDataTop-make.js").read_text(encoding="utf-8", errors="replace"))
    bmw_models = options((TEMP / "bmw-models.js").read_text(encoding="utf-8", errors="replace"))
    e46_products = products((TEMP / "e46boot.html").read_text(encoding="utf-8", errors="replace"))

    by_id = {model["id"]: model for model in all_models}
    if "E46" in by_id:
        by_id["E46"]["products"] = e46_products
    for model in bmw_models:
        if model["id"] == "E46":
            model["products"] = e46_products

    payload = {
        "makes": [
            {"id": make, "models": bmw_models if make == "BMW" else []}
            for make in makes
        ],
        "models": list(by_id.values()),
    }
    text = json.dumps(payload, separators=(",", ":"))
    for path in (ROOT / "public" / "catalog.json", ROOT / "src" / "data" / "catalog.json"):
        path.write_text(text, encoding="utf-8")
    print(f"makes {len(makes)} models {len(by_id)} bmw {len(bmw_models)} e46 products {len(e46_products)}")


if __name__ == "__main__":
    main()
