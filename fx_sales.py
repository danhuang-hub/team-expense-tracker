#!/usr/bin/env python3
"""Convert Harbour Retail Total Sales from HKD to USD using a live FX rate."""

from __future__ import annotations

import json
from pathlib import Path

import requests

BASE_DIR = Path(__file__).resolve().parent
METRICS_JSON = BASE_DIR / "verified_metrics.json"
FX_URL = "https://open.er-api.com/v6/latest/HKD"


def main() -> None:
    with METRICS_JSON.open(encoding="utf-8") as f:
        metrics = json.load(f)

    total_sales_hkd = float(metrics["Total Sales"])

    response = requests.get(FX_URL, timeout=10)
    print(f"HTTP status code: {response.status_code}")
    response.raise_for_status()

    payload = response.json()
    usd_rate = float(payload["rates"]["USD"])
    print(f"Live HKD-to-USD rate: {usd_rate}")

    total_sales_usd = total_sales_hkd * usd_rate
    print(f"Harbour Retail Total Sales (HKD): HKD {total_sales_hkd:,.2f}")
    print(f"Harbour Retail Total Sales (USD): USD {total_sales_usd:,.2f}")


if __name__ == "__main__":
    main()
