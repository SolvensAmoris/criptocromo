use sha2::{Digest, Sha256};
use std::fs::File;
use std::io::{self, BufReader, Read};
use std::path::Path;

fn digest_to_hex(digest: impl AsRef<[u8]>) -> String {
    let mut output = String::with_capacity(64);
    for byte in digest.as_ref() {
        use std::fmt::Write;
        write!(&mut output, "{byte:02x}").expect("writing to String cannot fail");
    }
    output
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    digest_to_hex(Sha256::digest(bytes))
}

pub fn sha256_reader<R: Read>(mut reader: R) -> io::Result<String> {
    let mut hasher = Sha256::new();
    let mut buffer = [0_u8; 64 * 1024];

    loop {
        let bytes_read = reader.read(&mut buffer)?;
        if bytes_read == 0 {
            break;
        }
        hasher.update(&buffer[..bytes_read]);
    }

    Ok(digest_to_hex(hasher.finalize()))
}

fn validate_expected_digest(expected: &str) -> Result<(), String> {
    if expected.len() != 64
        || !expected
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
    {
        return Err("expected digest must be 64 lowercase hexadecimal characters".into());
    }
    Ok(())
}

fn verify_digest(actual: &str, expected: &str) -> Result<(), String> {
    validate_expected_digest(expected)?;
    if actual == expected {
        Ok(())
    } else {
        Err(format!(
            "SHA-256 mismatch: expected {expected}, observed {actual}"
        ))
    }
}

pub fn verify_sha256(bytes: &[u8], expected: &str) -> Result<(), String> {
    verify_digest(&sha256_hex(bytes), expected)
}

pub fn sha256_file(path: &Path) -> Result<String, String> {
    let file =
        File::open(path).map_err(|error| format!("cannot open {}: {error}", path.display()))?;
    sha256_reader(BufReader::new(file))
        .map_err(|error| format!("cannot hash {}: {error}", path.display()))
}

pub fn verify_sha256_file(path: &Path, expected: &str) -> Result<(), String> {
    validate_expected_digest(expected)?;
    let actual = sha256_file(path)?;
    verify_digest(&actual, expected)
}

#[cfg(test)]
mod tests {
    use super::{sha256_hex, sha256_reader, verify_sha256, verify_sha256_file};
    use std::io::{self, Cursor, Read};
    use std::path::Path;

    struct GeneratedReader {
        remaining: usize,
        max_requested: usize,
    }

    impl Read for GeneratedReader {
        fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
            self.max_requested = self.max_requested.max(buffer.len());
            let count = buffer.len().min(self.remaining);
            buffer[..count].fill(b'a');
            self.remaining -= count;
            Ok(count)
        }
    }

    #[test]
    fn shared_golden_vectors_match() {
        for line in include_str!("../../../tests/fixtures/sha256-vectors.tsv").lines() {
            let (expected, input) = line.split_once('\t').expect("vector must contain a tab");
            assert_eq!(sha256_hex(input.as_bytes()), expected, "input: {input:?}");
            assert!(verify_sha256(input.as_bytes(), expected).is_ok());
            assert_eq!(
                sha256_reader(Cursor::new(input.as_bytes())).unwrap(),
                expected
            );
        }
    }

    #[test]
    fn streaming_reader_uses_bounded_chunks_for_large_input() {
        let input_size = 16 * 1024 * 1024;
        let mut reader = GeneratedReader {
            remaining: input_size,
            max_requested: 0,
        };

        let digest = sha256_reader(&mut reader).unwrap();

        assert_eq!(
            digest,
            "5b6ff2e19d0da0fe323061018fc381393492884e74af8296c81ab9cb2694783a"
        );
        assert_eq!(reader.remaining, 0);
        assert_eq!(reader.max_requested, 64 * 1024);
    }

    #[test]
    fn rejects_malformed_expected_digest_without_normalizing() {
        let valid = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        assert!(verify_sha256(b"abc", &valid.to_ascii_uppercase()).is_err());
        assert!(verify_sha256(b"abc", &format!("{valid}\n")).is_err());
        assert!(verify_sha256(b"abc", &format!(" {valid}")).is_err());
        assert!(verify_sha256(b"abc", &format!("{valid} ")).is_err());
        assert!(verify_sha256(b"abc", "abc").is_err());
        assert!(verify_sha256(b"abc", &"g".repeat(64)).is_err());
    }

    #[test]
    fn rejects_digest_mismatch() {
        let error = verify_sha256(b"abc", &"0".repeat(64)).unwrap_err();
        assert!(error.contains("SHA-256 mismatch"));
    }

    #[test]
    fn file_verification_reports_missing_files() {
        let error =
            verify_sha256_file(Path::new("missing-sha256-test-file"), &"0".repeat(64)).unwrap_err();
        assert!(error.contains("cannot open"));
    }
}
