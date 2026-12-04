# EPIS interoperability: Criptocromo AT-004

**Status:** prototype adapter; integrity verification only  
**Source:** `experiments/ATANOR-AT004-001/revised/run_manifest.py`  
**Bridge:** `experiments/ATANOR-AT004-001/revised/epis_interop.py`

## Purpose

The adapter converts one AT-004 run bundle into a versioned EPIS evidence envelope. It does not import or duplicate the EPIS validator. Its responsibility is narrower: verify the exact bytes and identity relationships in a Criptocromo run bundle before exposing it as an evidence candidate.

## Checks performed

- Manifest schema is exactly `AT-004-run-manifest-v0.2`.
- Git source revision is a full lowercase 40-character SHA and can be pinned to an expected revision.
- `results.json` digest and byte length match the manifest.
- Seed, K and configuration match between results and manifest.
- Model, dependency lock, campaign runner and protocol files match their recorded SHA-256 digests.
- Deterministic `run_id` is recomputed from the canonical identity payload and compared.

## Epistemic boundary

A successful adapter result is `INTEGRITY_VERIFIED`, not `VALID`. The envelope explicitly leaves scientific validation unevaluated, records execution as not independently attested, and sets authorization to `NOT_AUTHORIZED`.

The existing manifest is self-generated. Its hashes establish byte consistency against the supplied files; they do not independently prove that the declared revision was checked out, that the files were executed, that the output is scientifically correct, or that anyone authorized a campaign. The bridge does not create or infer an EPIS authorization event.

## Local verification

From this directory:

```bash
python -m unittest -v test_epis_interop.py
```

To verify and export one existing run bundle:

```bash
python epis_interop.py \
  --bundle PATH_TO_RUN_BUNDLE \
  --model model.py \
  --lock requirements.txt \
  --campaign run_campaign.py \
  --protocol ../protocol/AT-004-PROTOCOL-AMENDMENT-01-v1.0.0.json \
  --output epis-evidence.json
```

The bridge verifies provenance inputs; it does not execute a campaign. It must not be used as an authorization mechanism.
