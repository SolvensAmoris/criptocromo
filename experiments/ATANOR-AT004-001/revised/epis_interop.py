"""EPIS evidence bridge for AT-004 run bundles.

This adapter verifies byte-level provenance. It does not validate scientific
claims, prove execution independently, or authorize publication/execution.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
from typing import Any

SCHEMA = "AT-004-run-manifest-v0.2"
EVIDENCE_SCHEMA = "starkcore-epis-evidence-envelope-v1"
INPUTS = {
    "model_source_sha256": "model_source_path",
    "dependency_lock_sha256": "dependency_lock_path",
    "campaign_source_sha256": "campaign_source_path",
    "protocol_sha256": "protocol_path",
}


class InteropError(ValueError):
    """Raised when an AT-004 bundle cannot be safely represented as evidence."""


def canonical_bytes(value: object) -> bytes:
    return json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
        allow_nan=False,
    ).encode("utf-8")


def sha256_bytes(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def _require_sha(value: Any, label: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"[0-9a-f]{64}", value):
        raise InteropError(f"{label} must be a lowercase SHA-256 digest")
    return value


def verify_bundle(
    bundle_dir: str | Path,
    *,
    model_source_path: str | Path,
    dependency_lock_path: str | Path,
    campaign_source_path: str | Path,
    protocol_path: str | Path,
    expected_revision: str | None = None,
) -> dict:
    """Verify a single AT-004 run bundle and return an EPIS evidence envelope."""
    root = Path(bundle_dir)
    manifest_path = root / "manifest.json"
    results_path = root / "results.json"
    if not manifest_path.is_file() or not results_path.is_file():
        raise InteropError("bundle must contain manifest.json and results.json")

    try:
        manifest_bytes = manifest_path.read_bytes()
        results_bytes = results_path.read_bytes()
        manifest = json.loads(manifest_bytes)
        results = json.loads(results_bytes)
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise InteropError(f"bundle JSON is unreadable: {exc}") from exc

    if not isinstance(manifest, dict) or manifest.get("schema") != SCHEMA:
        raise InteropError(f"manifest schema must be {SCHEMA}")
    if not isinstance(results, dict):
        raise InteropError("results.json must contain a JSON object")

    revision = manifest.get("source_revision")
    if not isinstance(revision, str) or not re.fullmatch(r"[0-9a-f]{40}", revision):
        raise InteropError("source_revision must be a full lowercase Git SHA")
    if expected_revision is not None and revision != expected_revision:
        raise InteropError("source_revision does not match the expected revision")

    seed = manifest.get("seed")
    coupling_k = manifest.get("K")
    config = manifest.get("config")
    environment = manifest.get("environment")
    inputs = manifest.get("inputs")
    artifacts = manifest.get("artifacts")
    if isinstance(seed, bool) or not isinstance(seed, int) or seed < 0:
        raise InteropError("manifest seed must be a non-negative integer")
    if isinstance(coupling_k, bool) or not isinstance(coupling_k, (int, float)) or not math.isfinite(coupling_k):
        raise InteropError("manifest K must be finite and numeric")
    if not isinstance(config, dict) or not isinstance(environment, dict):
        raise InteropError("manifest config and environment must be objects")
    if not isinstance(inputs, dict) or not isinstance(artifacts, dict):
        raise InteropError("manifest inputs and artifacts must be objects")

    result_seed = results.get("seed")
    result_k = results.get("K")
    if isinstance(result_seed, bool) or not isinstance(result_seed, int):
        raise InteropError("results seed must be an integer")
    if isinstance(result_k, bool) or not isinstance(result_k, (int, float)) or not math.isfinite(result_k):
        raise InteropError("results K must be finite and numeric")
    if result_seed != seed or result_k != coupling_k or results.get("config") != config:
        raise InteropError("results identity does not match manifest identity")
    result_artifact = artifacts.get("results.json")
    if not isinstance(result_artifact, dict):
        raise InteropError("manifest lacks results.json artifact metadata")
    results_digest = _require_sha(result_artifact.get("sha256"), "results digest")
    if sha256_bytes(results_bytes) != results_digest:
        raise InteropError("results.json SHA-256 mismatch")
    if result_artifact.get("bytes") != len(results_bytes):
        raise InteropError("results.json byte length mismatch")

    for digest_key, argument_name in INPUTS.items():
        expected = _require_sha(inputs.get(digest_key), digest_key)
        path = Path({
            "model_source_path": model_source_path,
            "dependency_lock_path": dependency_lock_path,
            "campaign_source_path": campaign_source_path,
            "protocol_path": protocol_path,
        }[argument_name])
        if not path.is_file():
            raise InteropError(f"required source input is missing: {argument_name}")
        if sha256_file(path) != expected:
            raise InteropError(f"source input SHA-256 mismatch: {argument_name}")

    identity = {
        "source_revision": revision,
        "seed": seed,
        "K": coupling_k,
        "config": config,
        "environment": environment,
        "model_source_sha256": inputs["model_source_sha256"],
        "dependency_lock_sha256": inputs["dependency_lock_sha256"],
        "campaign_source_sha256": inputs["campaign_source_sha256"],
        "protocol_sha256": inputs["protocol_sha256"],
        "results_sha256": results_digest,
    }
    expected_run_id = sha256_bytes(canonical_bytes(identity))
    run_id = _require_sha(manifest.get("run_id"), "run_id")
    if run_id != expected_run_id:
        raise InteropError("run_id does not match the canonical manifest identity")

    protocol = results.get("campaign")
    campaign_protocol = protocol.get("protocol") if isinstance(protocol, dict) else None
    if not isinstance(campaign_protocol, str) or not campaign_protocol.strip():
        raise InteropError("results lack a campaign protocol identifier")
    try:
        protocol_document = json.loads(Path(protocol_path).read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise InteropError(f"protocol JSON is unreadable: {exc}") from exc
    protocol_id = protocol_document.get("protocol_id") if isinstance(protocol_document, dict) else None
    protocol_version = protocol_document.get("version") if isinstance(protocol_document, dict) else None
    expected_protocol = f"{protocol_id}-v{protocol_version}"
    if not isinstance(protocol_id, str) or not isinstance(protocol_version, str) or campaign_protocol != expected_protocol:
        raise InteropError("campaign protocol identifier does not match the hashed protocol document")

    return {
        "schema": EVIDENCE_SCHEMA,
        "source": {
            "repository": "SolvensAmoris/criptocromo",
            "experiment": "ATANOR-AT004-001",
            "campaign_protocol": campaign_protocol,
            "run_id": run_id,
            "source_revision": revision,
        },
        "subject": {"seed": seed, "K": coupling_k, "config": config},
        "integrity": {
            "status": "INTEGRITY_VERIFIED",
            "manifest_sha256": sha256_bytes(manifest_bytes),
            "results_sha256": results_digest,
            "input_sha256": dict(inputs),
        },
        "epistemic_boundary": {
            "validation_status": "NOT_EVALUATED",
            "authorization_status": "NOT_AUTHORIZED",
            "execution_attestation": "NOT_INDEPENDENTLY_ATTESTED",
            "scientific_claim_status": "NOT_EVALUATED",
            "limitations": [
                "Hash verification establishes byte consistency, not scientific truth.",
                "The manifest is self-generated and does not independently attest execution.",
                "This envelope does not validate claims or grant authorization.",
            ],
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bundle", required=True)
    parser.add_argument("--model", required=True)
    parser.add_argument("--lock", required=True)
    parser.add_argument("--campaign", required=True)
    parser.add_argument("--protocol", required=True)
    parser.add_argument("--expected-revision")
    parser.add_argument("--output", default="epis-evidence.json")
    args = parser.parse_args()
    envelope = verify_bundle(
        args.bundle,
        model_source_path=args.model,
        dependency_lock_path=args.lock,
        campaign_source_path=args.campaign,
        protocol_path=args.protocol,
        expected_revision=args.expected_revision,
    )
    Path(args.output).write_text(
        json.dumps(envelope, sort_keys=True, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({
        "status": envelope["integrity"]["status"],
        "run_id": envelope["source"]["run_id"],
        "validation_status": envelope["epistemic_boundary"]["validation_status"],
        "authorization_status": envelope["epistemic_boundary"]["authorization_status"],
    }, sort_keys=True))


if __name__ == "__main__":
    main()
