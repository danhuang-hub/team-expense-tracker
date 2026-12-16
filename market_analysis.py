"""Educational market analysis toolkit (historical data only; not advice)."""
import json
from pathlib import Path
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import yfinance as yf

TICKERS = ["SPY", "AAPL", "MSFT", "JPM", "0005.HK", "0700.HK", "^HSI"]
# MacBook: ~/Downloads/class7_finance
OUT_DIR = Path.home() / "Downloads" / "class7_finance"


def download_prices(tickers=TICKERS):
    """Download 3y of adjusted daily Close prices."""
    try:
        raw = yf.download(tickers, period="3y", auto_adjust=True, progress=False)
        # MultiIndex columns: keep Close only
        close = raw["Close"].copy() if isinstance(raw.columns, pd.MultiIndex) else raw[["Close"]]
        return close
    except Exception as exc:
        print(f"Download failed: {exc}")
        raise


def clean_prices(prices):
    """Sort, forward-fill gaps ≤3 days, drop remaining NaNs."""
    before = len(prices)
    cleaned = prices.sort_index().ffill(limit=3).dropna()
    after = len(cleaned)
    print(f"Rows before clean: {before}, after: {after}")
    print(f"First date: {cleaned.index.min().date()}, Last date: {cleaned.index.max().date()}")
    return cleaned


def calculate_metrics(prices, returns):
    """Compute per-ticker performance and trend metrics."""
    rows = []
    for t in prices.columns:
        p, r = prices[t], returns[t]
        total_ret = p.iloc[-1] / p.iloc[0] - 1
        ann_ret = (1 + total_ret) ** (252 / len(r)) - 1
        ann_vol = r.std() * np.sqrt(252)
        sharpe = ann_ret / ann_vol if ann_vol else np.nan
        # Max drawdown from peak equity
        dd = (p / p.cummax() - 1).min()
        sma20, sma50 = p.rolling(20).mean().iloc[-1], p.rolling(50).mean().iloc[-1]
        trend = "UP_TREND" if sma20 > sma50 else "DOWN_TREND"
        rows.append({
            "ticker": t, "latest_price": p.iloc[-1], "total_return": total_ret,
            "annualised_return": ann_ret, "annualised_volatility": ann_vol,
            "sharpe": sharpe, "max_drawdown": dd, "SMA20": sma20, "SMA50": sma50,
            "trend": trend,
        })
    return pd.DataFrame(rows).set_index("ticker")


def save_outputs(prices, returns, metrics, corr, out_dir=OUT_DIR):
    """Write CSVs, JSON summary, and charts into out_dir."""
    out_dir.mkdir(parents=True, exist_ok=True)
    prices.to_csv(out_dir / "prices.csv", index_label="Date")
    returns.to_csv(out_dir / "returns.csv", index_label="Date")
    metrics.to_csv(out_dir / "metrics.csv")
    corr.to_csv(out_dir / "correlation.csv")

    payload = {
        "metrics": metrics.reset_index().to_dict(orient="records"),
        "date_range": {"start": str(prices.index.min().date()), "end": str(prices.index.max().date())},
        "n_observations": int(len(prices)),
        "data_source": "Yahoo Finance via yfinance, unofficial, for education only",
    }
    with open(out_dir / "verified_metrics.json", "w") as f:
        json.dump(payload, f, indent=2)

    # Cumulative performance rebased to 100
    cum = prices / prices.iloc[0] * 100
    ax = cum.plot(figsize=(10, 5), title="Cumulative Returns (rebased to 100)")
    ax.set_ylabel("Index")
    plt.tight_layout()
    plt.savefig(out_dir / "cumulative_returns.png")
    plt.close()

    # Correlation heatmap
    fig, ax = plt.subplots(figsize=(8, 6))
    im = ax.imshow(corr.values, cmap="coolwarm", vmin=-1, vmax=1)
    ax.set_xticks(range(len(corr.columns)))
    ax.set_yticks(range(len(corr.index)))
    ax.set_xticklabels(corr.columns, rotation=45, ha="right")
    ax.set_yticklabels(corr.index)
    fig.colorbar(im, ax=ax)
    ax.set_title("Return Correlation Heatmap")
    plt.tight_layout()
    plt.savefig(out_dir / "correlation_heatmap.png")
    plt.close()
    print(f"Saved outputs to: {out_dir}")


def main():
    prices = clean_prices(download_prices())
    returns = prices.pct_change().dropna()
    metrics = calculate_metrics(prices, returns)
    corr = returns.corr()
    save_outputs(prices, returns, metrics, corr)
    # CHECK: metrics sorted by total return, then DONE
    print(metrics.sort_values("total_return", ascending=False))
    print("DONE")


if __name__ == "__main__":
    main()
