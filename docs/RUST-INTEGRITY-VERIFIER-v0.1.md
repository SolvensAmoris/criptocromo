# Rust integrity verifier v0.1

**Status:** implementation candidate; CI acceptance gates passed on source commit `796dbc4a7c43f5efcb6e8e8d9cce2f1981da211c`. PR #36 remains open and unmerged.  
**Scope:** byte-level SHA-256 calculation and expected-digest verification.

## Boundary

The crate at `rust/manifest-verifier` is an independent verifier for exact file bytes. It calculates file digests incrementally with a 64 KiB buffer, so verification does not require loading an entire artifact into memory, or compares a file against an externally supplied lowercase hexadecimal digest.

It does **not**:
- parse or validate AT-004 or OpenTimestamps JSON schemas;
- canonicalize JSON or normalize line endings;
- infer authorization, provenance, authorship, scientific validity, or truth;
- replace the existing Python, TypeScript, Git, or OpenTimestamps workflows;
- mutate evidence files or rewrite manifests.

The distinction is intentional: a matching digest establishes byte equality against the supplied expected value, not the authority or correctness of that value.

## Commands

From the crate directory:

```bash
cargo run --locked -- digest path/to/manifest.json
cargo run --locked -- verify path/to/manifest.json <64-character-lowercase-sha256>
cargo test --locked
```

Exit status is zero for a successful digest/verification and nonzero for malformed input, read errors, or a mismatch. The CLI prints `PASS` only after an exact match.

## Cross-runtime vectors

`tests/fixtures/sha256-vectors.tsv` is the shared golden-vector file consumed by Rust unit tests and the Node.js compatibility test. It includes empty input, ASCII, UTF-8, and JSON bytes. Both implementations must produce the same lowercase SHA-256 output for each exact byte sequence.

This is a compatibility check for SHA-256 byte handling. It is not a proof of equivalence between the Python manifest writer, TypeScript application, and Rust verifier.

## Dependency and reproducibility

The SHA-256 primitive is provided by the pinned `sha2 = 0.10.8` crate. Transitive dependencies are recorded in the crate-local `Cargo.lock`; CI uses `--locked`. The Rust toolchain is pinned in the CI workflow.

## Acceptance gates

- `cargo fmt --check`
- `cargo clippy -- -D warnings`
- `cargo test --locked`
- Node.js shared-vector test
- Existing repository CI remains green

Those gates passed on source commit `796dbc4a7c43f5efcb6e8e8d9cce2f1981da211c` in [CI run #48153389473](https://github.com/SolvensAmoris/criptocromo/actions/runs/48153389473). The PR remains open for review; merge and integration into `main` have not occurred.
