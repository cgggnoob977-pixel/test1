import csv
import json
import random
from datetime import date, timedelta
from pathlib import Path


ROOT = Path(__file__).parent
FIELDS = [
    "sale_id",
    "date",
    "product_name",
    "brand",
    "category",
    "quantity_sold",
    "unit_price_baht",
    "unit_cost_baht",
    "stock_after_sale",
]
PRODUCTS = [
    ("iPhone 17 Pro Max 256GB", "Apple", "สมาร์ตโฟน", 48900, 41700, 12),
    ("iPhone 17 Pro 256GB", "Apple", "สมาร์ตโฟน", 42900, 36600, 16),
    ("iPhone 17 256GB", "Apple", "สมาร์ตโฟน", 29900, 25500, 20),
    ("iPhone 16 128GB", "Apple", "สมาร์ตโฟน", 26900, 23200, 24),
    ("iPhone 16e 128GB", "Apple", "สมาร์ตโฟน", 22900, 19800, 18),
    ("iPad mini Wi-Fi 128GB", "Apple", "แท็บเล็ต", 19900, 16900, 10),
    ("Galaxy S25 Ultra 256GB", "Samsung", "สมาร์ตโฟน", 46900, 39700, 13),
    ("Galaxy S25 256GB", "Samsung", "สมาร์ตโฟน", 29900, 25300, 20),
    ("Galaxy Z Flip7 256GB", "Samsung", "สมาร์ตโฟน", 36900, 31700, 11),
    ("Galaxy A56 5G 256GB", "Samsung", "สมาร์ตโฟน", 14999, 12300, 26),
    ("Galaxy A36 5G 128GB", "Samsung", "สมาร์ตโฟน", 11999, 9900, 29),
    ("Galaxy Tab S10 FE 128GB", "Samsung", "แท็บเล็ต", 17900, 15100, 14),
    ("Xiaomi 15 Ultra 512GB", "Xiaomi", "สมาร์ตโฟน", 42990, 36900, 12),
    ("Xiaomi 15 256GB", "Xiaomi", "สมาร์ตโฟน", 29990, 25700, 17),
    ("Redmi Note 14 Pro 5G", "Xiaomi", "สมาร์ตโฟน", 12990, 10500, 30),
    ("Redmi 14C 256GB", "Xiaomi", "สมาร์ตโฟน", 5999, 4650, 34),
    ("POCO X7 Pro 256GB", "Xiaomi", "สมาร์ตโฟน", 11999, 9800, 24),
    ("Find X8 Pro 512GB", "OPPO", "สมาร์ตโฟน", 39999, 34200, 10),
    ("Reno13 5G 256GB", "OPPO", "สมาร์ตโฟน", 18999, 15900, 19),
    ("A5 Pro 5G 256GB", "OPPO", "สมาร์ตโฟน", 8999, 7200, 28),
    ("Find X8 5G 256GB", "OPPO", "สมาร์ตโฟน", 29999, 25800, 15),
    ("X200 Pro 512GB", "vivo", "สมาร์ตโฟน", 39999, 34300, 10),
    ("V50 5G 256GB", "vivo", "สมาร์ตโฟน", 15999, 13200, 23),
    ("Y29 5G 256GB", "vivo", "สมาร์ตโฟน", 8999, 7250, 30),
    ("V40 Lite 5G 256GB", "vivo", "สมาร์ตโฟน", 10999, 9000, 24),
    ("GT 7 Pro 512GB", "realme", "สมาร์ตโฟน", 24999, 21200, 12),
    ("14 Pro+ 5G 256GB", "realme", "สมาร์ตโฟน", 14999, 12300, 22),
    ("AirPods 4", "Apple", "อุปกรณ์เสริม", 5990, 4650, 25),
    ("Galaxy Buds3", "Samsung", "อุปกรณ์เสริม", 4990, 3720, 24),
    ("หัวชาร์จ USB-C 30W", "ทั่วไป", "อุปกรณ์เสริม", 790, 390, 40),
    ("เคสกันกระแทก รุ่น Clear", "ทั่วไป", "อุปกรณ์เสริม", 490, 180, 55),
    ("ฟิล์มกระจกเต็มจอ", "ทั่วไป", "อุปกรณ์เสริม", 390, 120, 60),
    ("Power Bank 10000mAh", "ทั่วไป", "อุปกรณ์เสริม", 1290, 690, 35),
]


def build_rows():
    rng = random.Random(20251126)
    start = date(2025, 1, 1)
    sales = []
    stock = {product[0]: product[5] for product in PRODUCTS}

    for index in range(1, 351):
        day_offset = (index * 11 + index // 9) % 90
        product = PRODUCTS[(index * 13 + index // 6) % len(PRODUCTS)]
        quantity = 1 if product[2] != "อุปกรณ์เสริม" else rng.randint(1, 3)
        name, brand, category, price, cost, _ = product
        if stock[name] < quantity:
            stock[name] += rng.randint(12, 24)
        stock[name] -= quantity
        sales.append(
            {
                "sale_id": f"SALE-{index:04d}",
                "date": (start + timedelta(days=day_offset)).isoformat(),
                "product_name": name,
                "brand": brand,
                "category": category,
                "quantity_sold": str(quantity),
                "unit_price_baht": f"{price:.2f}",
                "unit_cost_baht": f"{cost:.2f}",
                "stock_after_sale": str(stock[name]),
            }
        )

    sales.sort(key=lambda row: (row["date"], row["sale_id"]))
    sales[16]["quantity_sold"] = "-2"
    sales[29]["unit_price_baht"] = ""
    sales[52]["date"] = "2025-02-30"
    sales[71]["stock_after_sale"] = "-3"
    sales[93]["unit_cost_baht"] = "-50.00"
    sales[121]["product_name"] = ""
    sales[157]["quantity_sold"] = "1.5"
    sales[199]["unit_cost_baht"] = f"{float(sales[199]['unit_price_baht'] or 0) * 1.2:.2f}"
    sales[246]["sale_id"] = sales[122]["sale_id"]
    sales[301]["brand"] = ""
    return sales


if __name__ == "__main__":
    records = build_rows()
    with (ROOT / "phone_store_sales_350.csv").open("w", newline="", encoding="utf-8-sig") as file:
        writer = csv.DictWriter(file, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(records)

    (ROOT / "data.js").write_text(
        "window.PHONE_STORE_ROWS = " + json.dumps(records, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Generated {len(records)} synthetic phone-store sales records.")
