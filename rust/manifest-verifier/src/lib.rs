use sha2::{Digest, Sha256};
use std::fs;
use std::path::Path;

pub fn sha256_hex(bytes: &[u8]) -> String {
    let digest = Sha256::digest(bytes);
    let mut output = String::with_capacity(64);
    for byte in digest {
        use std::fmt::Write;
        write!(&mut output, "{byte:02x}").expect("writing to String cannot fail");
    }
    output
}

pub fn verify_sha256(bytes: &[u8], expected: &str) -> Result<(), String> {
    if expected.len() != 64
        || !expected
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
    {
        return Err("expected digest must be 64 lowercase hexadecimal characters".into());
    }

    let actual = sha256_hex(bytes);
    if actual == expected {
        Ok(())
    } else {
        Err(format!("SHA-256 mismatch: expected {expected}, observed {actual}"))
    }
}

pub fn sha256_file(path: &Path) -> Result<String, String> {
    let bytes = fs::read(path).map_err(|error| format!("cannot read {}: {error}", path.display()))?;
    Ok(sha256_hex(&bytes))
}

#[cfg(test)]
mod tests {
    use super::{sha256_hex, verify_sha256};

    #[test]
    fn shared_golden_vectors_match() {
        for line in include_str!("../../../tests/fixtures/sha256-vectors.tsv").lines() {
            let (expected, input) = line.split_once('\t').expect("vector must contain a tab");
            assert_eq!(sha256_hex(input.as_bytes()), expected, "input: {input:?}");
            assert!(verify_sha256(input.as_bytes(), expected).is_ok());
        }
    }

    #[test]
    fn rejects_malformed_expected_digest() {
        assert!(verify_sha256(b"abc", "ABC").is_err());
        assert!(verify_sha256(b"abc", "abc").is_err());
        assert!(verify_sha256(b"abc", &"g".repeat(64)).is_err());
    }

    #[test]
    fn rejects_digest_mismatch() {
        let error = verify_sha256(b"abc", &"0".repeat(64)).unwrap_err();
        assert!(error.contains("SHA-256 mismatch"));
    }
}
