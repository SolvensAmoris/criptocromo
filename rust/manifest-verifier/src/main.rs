use manifest_integrity_verifier::{sha256_file, verify_sha256_file};
use std::env;
use std::path::PathBuf;
use std::process::ExitCode;

fn usage() -> &'static str {
    "Usage:\n  manifest-integrity-verifier digest <file>\n  manifest-integrity-verifier verify <file> <expected-lowercase-sha256>"
}

fn run() -> Result<(), String> {
    let mut args = env::args_os().skip(1);
    let command = args
        .next()
        .and_then(|value| value.into_string().ok())
        .ok_or_else(|| usage().to_string())?;

    match command.as_str() {
        "digest" => {
            let path = args
                .next()
                .map(PathBuf::from)
                .ok_or_else(|| usage().to_string())?;
            if args.next().is_some() {
                return Err(usage().to_string());
            }
            println!("{}", sha256_file(&path)?);
        }
        "verify" => {
            let path = args
                .next()
                .map(PathBuf::from)
                .ok_or_else(|| usage().to_string())?;
            let expected = args
                .next()
                .and_then(|value| value.into_string().ok())
                .ok_or_else(|| usage().to_string())?;
            if args.next().is_some() {
                return Err(usage().to_string());
            }
            verify_sha256_file(&path, &expected)?;
            println!("PASS sha256 {expected}  {}", path.display());
        }
        _ => return Err(usage().to_string()),
    }
    Ok(())
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("FAIL {error}");
            ExitCode::FAILURE
        }
    }
}
