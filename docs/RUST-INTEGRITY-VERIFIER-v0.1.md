# Rust integrity verifier v0.1

**Status:** merged into `main` via merge commit `e65f8c218a20d25a65c876ed4a43a1924d62e205` (PR #36). Post-merge CI run [#48154145691](https://github.com/SolvensAmoris/criptocromo/actions/runs/48154145691) and NetLogo equivalence run [#48154145702](https://github.com/SolvensAmoris/criptocromo/actions/runs/48154145702) reported PASS.  
**Scope:** byte-level SHA-256 calculation and expected-digest verification.

## Boundary

The crate at `rust/manifest-verifier` is an independent verifier for exact file bytes. It calculates file digests incrementally with a 64 KiB buffer, so verification does not require loading an entire artifact into memory, or compares a file against an externally supplied lowercase hexadecimal digest.

It does **not**:
- parse or validate AT-004 or OpenTimestamps JSON schemas;
- canonicalize JSON or normalize line endings;
- infer authorization, provenance, authorship, scientific validity, or truth;
- replace the existing Python, TypeScript, Git, or OpenTimestamps workflows;
- mutate evidence files or rewrite manifests;
- provide an atomic filesystem snapshot or guarantee that a file remains unchanged while it is read.

A matching digest establishes byte equality against the supplied expected value, not the authority or correctness of that value.

## Input contract

Expected digests must be exactly 64 lowercase hexadecimal characters. Uppercase, leading/trailing whitespace, and newline suffixes are rejected. The verifier does not trim or normalize input.

## File stability and TOCTOU boundary

The file API opens a path and hashes the byte stream read from that file. It does not lock the file, compare pre-read and post-read metadata, or create a filesystem snapshot. If another process modifies the file during the read, the resulting digest is only the digest of the bytes observed by the reader; it must not be interpreted as proof that those bytes represented one stable point-in-time version.

Callers that require stable evidence must provide an immutable or staged artifact and control concurrent writers outside this crate. This is an explicit caller precondition, not a property proven by the verifier. Metadata checks alone would not establish atomicity or eliminate all TOCTOU races.

## Commands

From the crate directory:

```bash
cargo run --locked -- digest path/to/manifest.json
cargo run --locked -- verify path/to/manifest.json <64-character-lowercase-sha256>
cargo test --locked
```

Exit status is zero for a successful digest/verification and nonzero for malformed input, read errors, or a mismatch. The CLI prints `PASS` only after an exact match.

## Cross-runtime vectors

`tests/fixtures/sha256-vectors.tsv` is consumed by Rust unit tests and the Node.js compatibility test. It includes empty input, ASCII, UTF-8, and JSON bytes. CI checks the fixture file against a pinned SHA-256 digest before running either implementation.

The fixture digest pin is stored in this same repository and workflow. It detects accidental or unilateral fixture changes relative to the committed pin, but it is **not an independent trust root**: a change to both fixture and pin can be proposed in one repository change. Independent assurance still depends on review and repository controls.

The streaming regression test hashes 16 MiB of generated input without materializing that input in memory and asserts that the reader is never asked for more than the fixed 64 KiB buffer.

These checks establish compatibility for the tested byte sequences. They are not proof of equivalence between the Python manifest writer, TypeScript application, and Rust verifier.

## Dependency and reproducibility

The SHA-256 primitive is provided by the pinned `sha2 = 0.10.8` crate. Transitive dependencies are recorded in the crate-local `Cargo.lock`; CI uses `--locked`. The Rust toolchain is pinned in the CI workflow.

## Acceptance gates

- `cargo fmt --check`
- `cargo clippy -- -D warnings`
- `cargo test --locked`, including malformed-input and bounded-streaming tests
- CI fixture digest pin check
- Node.js shared-vector test
- Existing repository CI remains green

The original v0.1 acceptance gates passed on source commit `796dbc4a7c43f5efcb6e8e8d9cce2f1981da211c` in [CI run #48153389473](https://github.com/SolvensAmoris/criptocromo/actions/runs/48153389473). The integration status above supersedes the earlier pre-merge status.
