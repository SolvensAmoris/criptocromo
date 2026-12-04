import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from epis_interop import InteropError, canonical_bytes, verify_bundle


class EpisInteropTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.inputs = {}
        for name, content in (
            ("model.py", "model-v1\n"),
            ("requirements.txt", "numpy==2.3.5\n"),
            ("run_campaign.py", "runner-v1\n"),
            ("protocol.json", '{"protocol_id":"ATANOR-AT004-001-AMENDMENT-01","version":"1.0.0"}\n'),
        ):
            path = self.root / name
            path.write_text(content, encoding="utf-8")
            self.inputs[name] = path
        self.bundle = self.root / "bundle"
        self.bundle.mkdir()
        self.revision = "a" * 40
        self.results = {
            "seed": 303,
            "K": 0.5,
            "config": {"N": 24, "dt": 0.1},
            "campaign": {"protocol": "ATANOR-AT004-001-AMENDMENT-01-v1.0.0"},
            "metrics": {"r_mean_last_100": 0.5},
        }
        results_bytes = canonical_bytes(self.results)
        (self.bundle / "results.json").write_bytes(results_bytes)
        input_hashes = {
            "model_source_sha256": self.digest("model.py"),
            "dependency_lock_sha256": self.digest("requirements.txt"),
            "campaign_source_sha256": self.digest("run_campaign.py"),
            "protocol_sha256": self.digest("protocol.json"),
        }
        environment = {
            "python": "3.13.18",
            "python_implementation": "CPython",
            "platform": "test-platform",
            "numpy": "2.3.5",
        }
        identity = {
            "source_revision": self.revision,
            "seed": self.results["seed"],
            "K": self.results["K"],
            "config": self.results["config"],
            "environment": environment,
            **input_hashes,
            "results_sha256": hashlib.sha256(results_bytes).hexdigest(),
        }
        manifest = {
            "schema": "AT-004-run-manifest-v0.2",
            "run_id": hashlib.sha256(canonical_bytes(identity)).hexdigest(),
            "created_at_utc": "2026-12-03T00:00:00+00:00",
            "source_revision": self.revision,
            "seed": self.results["seed"],
            "K": self.results["K"],
            "config": self.results["config"],
            "environment": environment,
            "inputs": input_hashes,
            "artifacts": {
                "results.json": {
                    "sha256": hashlib.sha256(results_bytes).hexdigest(),
                    "bytes": len(results_bytes),
                }
            },
        }
        (self.bundle / "manifest.json").write_bytes(
            json.dumps(manifest, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode() + b"\n"
        )

    def tearDown(self):
        self.temp.cleanup()

    def digest(self, name):
        return hashlib.sha256(self.inputs[name].read_bytes()).hexdigest()

    def verify(self, expected_revision=None):
        return verify_bundle(
            self.bundle,
            model_source_path=self.inputs["model.py"],
            dependency_lock_path=self.inputs["requirements.txt"],
            campaign_source_path=self.inputs["run_campaign.py"],
            protocol_path=self.inputs["protocol.json"],
            expected_revision=expected_revision,
        )

    def test_valid_bundle_maps_to_integrity_only_not_authorization(self):
        evidence = self.verify(self.revision)
        self.assertEqual(evidence["integrity"]["status"], "INTEGRITY_VERIFIED")
        self.assertEqual(evidence["epistemic_boundary"]["validation_status"], "NOT_EVALUATED")
        self.assertEqual(evidence["epistemic_boundary"]["authorization_status"], "NOT_AUTHORIZED")
        self.assertEqual(evidence["epistemic_boundary"]["execution_attestation"], "NOT_INDEPENDENTLY_ATTESTED")

    def test_rejects_modified_results(self):
        tampered = dict(self.results)
        tampered["metrics"] = {"r_mean_last_100": 0.9}
        (self.bundle / "results.json").write_bytes(canonical_bytes(tampered))
        with self.assertRaisesRegex(InteropError, "results.json SHA-256 mismatch"):
            self.verify()

    def test_rejects_modified_source_input(self):
        self.inputs["model.py"].write_text("modified\n", encoding="utf-8")
        with self.assertRaisesRegex(InteropError, "source input SHA-256 mismatch"):
            self.verify()

    def test_rejects_run_id_recalculation_mismatch(self):
        path = self.bundle / "manifest.json"
        manifest = json.loads(path.read_text())
        manifest["run_id"] = "f" * 64
        path.write_text(json.dumps(manifest), encoding="utf-8")
        with self.assertRaisesRegex(InteropError, "run_id does not match"):
            self.verify()

    def test_rejects_campaign_protocol_not_matching_hashed_protocol_document(self):
        results = dict(self.results)
        results["campaign"] = {"protocol": "UNRELATED-PROTOCOL-v9.9.9"}
        results_bytes = canonical_bytes(results)
        (self.bundle / "results.json").write_bytes(results_bytes)
        manifest_path = self.bundle / "manifest.json"
        manifest = json.loads(manifest_path.read_text())
        manifest["artifacts"]["results.json"] = {
            "sha256": hashlib.sha256(results_bytes).hexdigest(),
            "bytes": len(results_bytes),
        }
        identity = {
            "source_revision": manifest["source_revision"],
            "seed": manifest["seed"],
            "K": manifest["K"],
            "config": manifest["config"],
            "environment": manifest["environment"],
            **manifest["inputs"],
            "results_sha256": manifest["artifacts"]["results.json"]["sha256"],
        }
        manifest["run_id"] = hashlib.sha256(canonical_bytes(identity)).hexdigest()
        manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
        with self.assertRaisesRegex(InteropError, "does not match the hashed protocol document"):
            self.verify()

    def test_rejects_wrong_expected_revision(self):
        with self.assertRaisesRegex(InteropError, "does not match the expected revision"):
            self.verify("b" * 40)

    def test_rejects_missing_source_file(self):
        self.inputs["protocol.json"].unlink()
        with self.assertRaisesRegex(InteropError, "source input is missing"):
            self.verify()


if __name__ == "__main__":
    unittest.main()
