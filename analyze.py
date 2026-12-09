#!/usr/bin/env python3
"""Clean retail sales data and compute verified KPIs."""

from __future__ import annotations

import json
from io import StringIO
from pathlib import Path

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
INPUT_CSV = BASE_DIR / "retail_sales.csv"
CLEAN_CSV = BASE_DIR / "retail_sales_clean.csv"
EXCEPTIONS_CSV = BASE_DIR / "exceptions.csv"
METRICS_JSON = BASE_DIR / "verified_metrics.json"

# Map source column names to the working schema used for KPIs
COLUMN_ALIASES = {
    "product_category": "category",
    "customer_rating": "rating",
    "return_flag": "is_return",
}


def load_raw(path: Path) -> pd.DataFrame:
    """Load retail_sales.csv, including the quoted-row export format."""
    raw = pd.read_csv(path)
    first_col = str(raw.columns[0])

    # File may store each logical CSV row as one quoted field + empty columns.
    if "order_id" in first_col and "," in first_col:
        lines = [first_col] + raw.iloc[:, 0].astype(str).tolist()
        return pd.read_csv(StringIO("\n".join(lines)))

    return raw


def normalize_columns(df: pd.DataFrame) -> pd.DataFrame:
    df = df.rename(columns={k: v for k, v in COLUMN_ALIASES.items() if k in df.columns})
    required = ["order_id", "order_date", "region", "sales_amount", "category", "rating"]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise KeyError(f"Missing required columns after rename: {missing}")
    return df


def load_and_clean(path: Path) -> pd.DataFrame:
    df = normalize_columns(load_raw(path))

    # Remove duplicate order_id rows (keep first) and rows with missing sales_amount
    df = df.drop_duplicates(subset=["order_id"], keep="first")
    df = df.dropna(subset=["sales_amount"])

    # Standardise region to Title Case; convert order_date to datetime
    df["region"] = df["region"].astype(str).str.strip().str.title()
    df["order_date"] = pd.to_datetime(df["order_date"], errors="coerce")

    # Ensure numeric types used by KPIs
    df["sales_amount"] = pd.to_numeric(df["sales_amount"], errors="coerce")
    df = df.dropna(subset=["sales_amount"])
    df["rating"] = pd.to_numeric(df["rating"], errors="coerce")
    if "is_return" in df.columns:
        df["is_return"] = pd.to_numeric(df["is_return"], errors="coerce").fillna(0).astype(int)

    return df.reset_index(drop=True)


def compute_kpis(df: pd.DataFrame) -> dict:
    total_sales = float(df["sales_amount"].sum())
    total_orders = int(len(df))
    avg_order_value = float(total_sales / total_orders) if total_orders else 0.0

    if "is_return" in df.columns and total_orders:
        is_return = df["is_return"].astype(bool)
        return_rate = float(is_return.mean() * 100)
        return_rate_by_category = (
            df.assign(_is_return=is_return)
            .groupby("category")["_is_return"]
            .mean()
            .mul(100)
            .round(2)
            .to_dict()
        )
    else:
        return_rate = 0.0
        return_rate_by_category = {}

    sales_by_region = (
        df.groupby("region")["sales_amount"].sum().round(2).sort_index().to_dict()
    )

    return {
        "Total Sales": round(total_sales, 2),
        "Total Orders": total_orders,
        "Avg Order Value": round(avg_order_value, 2),
        "Return Rate (%)": round(return_rate, 2),
        "Sales by Region": {str(k): float(v) for k, v in sales_by_region.items()},
        "Return Rate by Category": {
            str(k): float(v) for k, v in sorted(return_rate_by_category.items())
        },
    }


def print_kpis(kpis: dict) -> None:
    print("=" * 50)
    print("RETAIL SALES KPIs")
    print("=" * 50)
    print(f"Total Sales:           ${kpis['Total Sales']:,.2f}")
    print(f"Total Orders:          {kpis['Total Orders']:,}")
    print(f"Avg Order Value:       ${kpis['Avg Order Value']:,.2f}")
    print(f"Return Rate (%):       {kpis['Return Rate (%)']:.2f}%")
    print()
    print("Sales by Region:")
    for region, amount in kpis["Sales by Region"].items():
        print(f"  {region:<20} ${amount:,.2f}")
    print()
    print("Return Rate by Category:")
    for category, rate in kpis["Return Rate by Category"].items():
        print(f"  {category:<20} {rate:.2f}%")
    print("=" * 50)


def main() -> None:
    if not INPUT_CSV.exists():
        raise FileNotFoundError(
            f"Missing {INPUT_CSV.name}. Place retail_sales.csv next to analyze.py."
        )

    df = load_and_clean(INPUT_CSV)
    df.to_csv(CLEAN_CSV, index=False)

    exceptions = df[df["rating"] <= 2].copy()
    exceptions.to_csv(EXCEPTIONS_CSV, index=False)

    kpis = compute_kpis(df)
    with METRICS_JSON.open("w", encoding="utf-8") as f:
        json.dump(kpis, f, indent=2)
        f.write("\n")

    print_kpis(kpis)
    print(f"\nWrote {CLEAN_CSV.name}")
    print(f"Wrote {EXCEPTIONS_CSV.name} ({len(exceptions)} low-rating orders)")
    print(f"Wrote {METRICS_JSON.name}")


if __name__ == "__main__":
    main()
