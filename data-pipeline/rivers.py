#!/usr/bin/env python3
"""River lines for every map (2026-12-18; HydroRIVERS roadmap step 3).

RiverATLAS v1.0 (Linke et al. 2019, CC BY 4.0; every HydroRIVERS reach and column plus HydroATLAS attributes) is
turned into one PMTiles file by ops/github-workflows/build-rivers.yml (export and rounding: rivers_trial.py round;
tiles: tippecanoe). This module uploads that file to R2 through the S3 API (multipart: the file is over 1 GB,
beyond wrangler's 300 MiB limit) and copies it from staging to production. 2026-12-18: lakes
(ops/github-workflows/build-lakes.yml, releases/lakes/) use the same two commands.

  upload  --file F --bucket B --key K
  copy    --from-bucket A --to-bucket B --key K
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Optional, Sequence

sys.path.insert(0, str(Path(__file__).resolve().parent))

RIVERS_PREFIX = "releases/rivers/"
# 2026-12-18: lakes (HydroLAKES via LakeATLAS) use the same upload and copy
SHARED_TILE_PREFIXES = (RIVERS_PREFIX, "releases/lakes/")
# The file name carries the source and a build number, so it can be cached for a long time and a rebuild
# gets a new name (datasets.json "shared.rivers.tiles" says which one is live).
CACHE_CONTROL = "public, max-age=2592000, immutable"


def check_key(key: str) -> str:
    prefix = next((p for p in SHARED_TILE_PREFIXES if key.startswith(p)), None)
    if not prefix or not key.endswith(".pmtiles") or "/" in key[len(prefix):]:
        raise SystemExit(f"refusing key {key!r}: shared tile files live directly under one of "
                         f"{', '.join(SHARED_TILE_PREFIXES)} and end in .pmtiles")
    return key


def upload(path: Path, bucket: str, key: str, client=None) -> None:
    from publish_release import r2_s3_client
    client = client or r2_s3_client(jobs=8)
    client.upload_file(str(path), bucket, check_key(key),
                       ExtraArgs={"CacheControl": CACHE_CONTROL, "ContentType": "application/octet-stream"})
    print(f"uploaded {path} ({path.stat().st_size / 1e6:,.1f} MB) to {bucket}/{key}")


def copy(src_bucket: str, dst_bucket: str, key: str, client=None) -> None:
    from publish_release import r2_s3_client
    client = client or r2_s3_client(jobs=8)
    client.head_object(Bucket=src_bucket, Key=check_key(key))  # fails clearly when staging has no such file
    client.copy({"Bucket": src_bucket, "Key": key}, dst_bucket, key,
                ExtraArgs={"CacheControl": CACHE_CONTROL, "ContentType": "application/octet-stream",
                           "MetadataDirective": "REPLACE"})
    print(f"copied {src_bucket}/{key} to {dst_bucket}/{key}")


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    u = sub.add_parser("upload")
    u.add_argument("--file", type=Path, required=True)
    u.add_argument("--bucket", required=True)
    u.add_argument("--key", required=True)
    c = sub.add_parser("copy")
    c.add_argument("--from-bucket", required=True)
    c.add_argument("--to-bucket", required=True)
    c.add_argument("--key", required=True)
    a = ap.parse_args(argv)
    if a.cmd == "upload":
        upload(a.file, a.bucket, a.key)
    else:
        copy(a.from_bucket, a.to_bucket, a.key)
    return 0


if __name__ == "__main__":
    sys.exit(main())
