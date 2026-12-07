"""Clean the hotel-bookings data and calculate a 2D t-SNE embedding.

Run from the repository root: python scripts/prepare_data.py hotel_bookings.csv
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE
from sklearn.preprocessing import OneHotEncoder, StandardScaler

NUMERIC_FEATURES = ["total_guests", "total_nights", "lead_time"]
CATEGORICAL_FEATURES = [
    "reserved_room_type",
    "market_segment",
    "deposit_type",
    "meal",
]
REQUIRED_COLUMNS = [
    "adults",
    "children",
    "babies",
    "adr",
    "stays_in_week_nights",
    "stays_in_weekend_nights",
    "is_canceled",
    "hotel",
    "country",
    "arrival_date_month",
    "reserved_room_type",
    "market_segment",
    "deposit_type",
    "meal",
    "lead_time",
]
MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]
SEASON_BY_MONTH = {
    "December": "Invierno",
    "January": "Invierno",
    "February": "Invierno",
    "March": "Primavera",
    "April": "Primavera",
    "May": "Primavera",
    "June": "Verano",
    "July": "Verano",
    "August": "Verano",
    "September": "Otoño",
    "October": "Otoño",
    "November": "Otoño",
}


def prepare_bookings(source: pd.DataFrame) -> pd.DataFrame:
    missing = set(REQUIRED_COLUMNS) - set(source.columns)
    if missing:
        raise ValueError(f"Missing expected columns: {sorted(missing)}")

    data = source.loc[source["adults"] < 5].copy()
    data["children"] = data["children"].fillna(0)
    data = data[(data["children"] < 5) & (data["babies"] < 5)].copy()
    data = data[(data["adr"] > 0) & (data["adr"] < 1000)].copy()
    data = data[
        (data["stays_in_week_nights"] + data["stays_in_weekend_nights"] > 0)
        & (data["adults"] + data["children"] + data["babies"] > 0)
    ].copy()
    data = data[data["is_canceled"] == 0].copy()

    data["total_guests"] = data["adults"] + data["children"] + data["babies"]
    data["total_nights"] = (
        data["stays_in_weekend_nights"] + data["stays_in_week_nights"]
    )

    for column in CATEGORICAL_FEATURES:
        data[column] = data[column].fillna("Unknown").astype(str)

    data["group_profile"] = np.select(
        [
            (data["adults"] == 1) & (data["children"] == 0) & (data["babies"] == 0),
            (data["adults"] == 2) & (data["children"] == 0) & (data["babies"] == 0),
            (data["children"] > 0) | (data["babies"] > 0),
            (data["adults"] >= 3) & (data["children"] == 0) & (data["babies"] == 0),
        ],
        ["Solo", "Pareja", "Familia", "Grupo adultos"],
        default="Otros",
    )
    data["season"] = data["arrival_date_month"].map(SEASON_BY_MONTH)
    data["stay_type"] = np.select(
        [
            (data["stays_in_weekend_nights"] > 0)
            & (data["stays_in_week_nights"] == 0),
            (data["stays_in_weekend_nights"] == 0)
            & (data["stays_in_week_nights"] > 0),
            (data["stays_in_weekend_nights"] > 0)
            & (data["stays_in_week_nights"] > 0),
        ],
        ["Solo fin de semana", "Solo entre semana", "Mixta"],
        default="Sin noches",
    )
    data["stay_context_group"] = np.select(
        [
            data["market_segment"].isin({"Corporate", "Aviation"}),
            (data["stays_in_weekend_nights"] > 0)
            & (data["stays_in_week_nights"] == 0),
            (data["stays_in_weekend_nights"] == 0)
            & (data["stays_in_week_nights"] > 0),
            (data["stays_in_weekend_nights"] > 0)
            & (data["stays_in_week_nights"] > 0),
        ],
        ["Trabajo", "Fin de semana", "Entre semana", "Mixta"],
        default="Otros",
    )
    top_countries = data["country"].value_counts().head(8).index
    data["country_group"] = data["country"].where(
        data["country"].isin(top_countries), "Otros"
    ).fillna("Otros")

    data["guests_group"] = pd.cut(
        data["total_guests"],
        bins=[0, 1, 2, 3, 4, 5, np.inf],
        labels=["1", "2", "3", "4", "5", ">5"],
    )
    data["nights_group"] = pd.cut(
        data["total_nights"],
        bins=[0, 1, 2, 3, 6, 7, 14, np.inf],
        labels=["1", "2", "3", "4–6", "7", "8–14", ">14"],
    )
    data["weekend_nights_group"] = pd.cut(
        data["stays_in_weekend_nights"],
        bins=[-1, 0, 1, 2, 3, np.inf],
        labels=["0", "1", "2", "3", ">3"],
    )
    data["weekday_nights_group"] = pd.cut(
        data["stays_in_week_nights"],
        bins=[-1, 0, 1, 2, 3, 5, 7, np.inf],
        labels=["0", "1", "2", "3", "4–5", "6–7", ">7"],
    )
    data["lead_time_group"] = pd.cut(
        data["lead_time"],
        bins=[-1, 7, 30, 90, 180, 365, np.inf],
        labels=["0–7", "8–30", "31–90", "91–180", "181–365", ">365 días"],
    )
    data["adr_group"] = pd.cut(
        data["adr"],
        bins=[-np.inf, 50, 75, 100, 150, 200, 300, np.inf],
        labels=["≤50", "50–75", "75–100", "100–150", "150–200", "200–300", ">300"],
    )
    if "is_repeated_guest" in data:
        data["repeated_guest_group"] = data["is_repeated_guest"].map(
            {0: "Nuevo cliente", 1: "Cliente repetidor"}
        )
    for column, output_column in [
        ("total_of_special_requests", "special_requests_group"),
        ("booking_changes", "booking_changes_group"),
        ("previous_cancellations", "previous_cancellations_group"),
        ("previous_bookings_not_canceled", "previous_bookings_group"),
    ]:
        if column in data:
            data[output_column] = pd.cut(
                data[column],
                bins=[-1, 0, 1, 2, np.inf],
                labels=["0", "1", "2", "3 o más"],
            )

    return data.reset_index(drop=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("csv", nargs="?", default="hotel_bookings.csv")
    parser.add_argument("--perplexity", type=float, default=40)
    parser.add_argument("--iterations", type=int, default=1000)
    parser.add_argument("--random-state", type=int, default=42)
    args = parser.parse_args()

    source_path = Path(args.csv)
    if not source_path.exists():
        raise FileNotFoundError(f"Input CSV not found: {source_path}")

    data = prepare_bookings(pd.read_csv(source_path))
    print(f"Bookings after cleaning: {len(data):,}", flush=True)

    preprocessor = ColumnTransformer(
        transformers=[
            ("numeric", StandardScaler(), NUMERIC_FEATURES),
            (
                "categorical",
                OneHotEncoder(handle_unknown="ignore"),
                CATEGORICAL_FEATURES,
            ),
        ]
    )
    features = preprocessor.fit_transform(data[NUMERIC_FEATURES + CATEGORICAL_FEATURES])
    if hasattr(features, "toarray"):
        features = features.toarray()
    print(f"One-hot feature matrix: {features.shape}", flush=True)

    n_components = min(30, features.shape[1], features.shape[0] - 1)
    reduced = PCA(
        n_components=n_components,
        random_state=args.random_state,
    ).fit_transform(features)
    print(f"PCA feature matrix: {reduced.shape}", flush=True)
    print(
        f"Computing t-SNE: perplexity={args.perplexity}, "
        f"iterations={args.iterations}, random_state={args.random_state}…",
        flush=True,
    )

    coordinates = TSNE(
        n_components=2,
        perplexity=args.perplexity,
        learning_rate="auto",
        init="pca",
        random_state=args.random_state,
        max_iter=args.iterations,
        method="barnes_hut",
        angle=0.5,
        verbose=1,
    ).fit_transform(reduced)
    data["tsne_1"] = coordinates[:, 0]
    data["tsne_2"] = coordinates[:, 1]

    output_dir = Path("public/data")
    output_dir.mkdir(parents=True, exist_ok=True)
    data_path = output_dir / "hotel_bookings_tsne.csv.gz"
    data.to_csv(
        data_path,
        index=False,
        compression={"method": "gzip", "compresslevel": 6},
        float_format="%.12g",
    )
    metadata = {
        "rows": len(data),
        "columns": list(data.columns),
        "cleaning": {
            "adults_lt": 5,
            "children_lt": 5,
            "babies_lt": 5,
            "children_missing": 0,
            "adr_exclusive_range": [0, 1000],
            "positive_guests_and_nights": True,
            "is_canceled": 0,
        },
        "tsne": {
            "algorithm": "sklearn.manifold.TSNE",
            "n_components": 2,
            "perplexity": args.perplexity,
            "learning_rate": "auto",
            "max_iter": args.iterations,
            "init": "pca",
            "metric": "euclidean",
            "method": "barnes_hut",
            "angle": 0.5,
            "random_state": args.random_state,
        },
        "preprocessing": {
            "numeric_features": NUMERIC_FEATURES,
            "categorical_features": CATEGORICAL_FEATURES,
            "dimensionality_reduction": f"PCA({n_components}, random_state={args.random_state})",
        },
        "color_groups": {
            "country_group": "Top eight countries by frequency; all others are Otros.",
            "stay_context_group": (
                "Corporate/Aviation market segments are Trabajo; remaining bookings "
                "are grouped by weekend-only nights, weekday-only nights, mixed nights, or Otros."
            ),
        },
    }
    (output_dir / "metadata.json").write_text(
        json.dumps(metadata, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    print(
        f"Done: {data_path} "
        f"({data_path.stat().st_size / 1024 / 1024:.1f} MB)",
        flush=True,
    )


if __name__ == "__main__":
    main()
