"""Integridad del recorte versionado usado por Render."""
from __future__ import annotations

import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch

import scripts.data.preparar_render as render_data
from scripts.data.preparar_render import (
    EXPECTED_NORMALIZED_LF_SHA256,
    EXPECTED_OUTPUT_VARIANTS,
    EXPECTED_ROWS,
    verify_output,
)


class RenderDataTests(unittest.TestCase):
    def test_bundled_slice_is_complete_and_build_is_offline(self):
        report = verify_output()
        self.assertEqual(report["normalized_lf_sha256"], EXPECTED_NORMALIZED_LF_SHA256)
        self.assertIn(report["checkout_output_sha256"], EXPECTED_OUTPUT_VARIANTS)
        self.assertEqual(
            report["checkout_bytes"],
            EXPECTED_OUTPUT_VARIANTS[report["checkout_output_sha256"]],
        )
        self.assertEqual(report["rows"], EXPECTED_ROWS)
        self.assertEqual(report["station"], "IMATA")
        self.assertEqual(report["first_date"], "20150101")
        self.assertEqual(report["last_date"], "20240630")
        blueprint = Path("render.yaml").read_text(encoding="utf-8")
        self.assertIn("preparar_render.py --solo-verificar", blueprint)
        self.assertNotIn("preparar_render.py --eliminar-fuente", blueprint)

    def test_lf_checkout_used_by_render_has_the_expected_identity(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            output = root / "data" / "processed" / "imata_senamhi.csv"
            manifest = root / "data" / "processed" / "imata_senamhi.manifest.json"
            output.parent.mkdir(parents=True)
            text = render_data.OUTPUT.read_text(encoding="utf-8")
            output.write_text(text, encoding="utf-8", newline="\n")
            manifest.write_bytes(render_data.MANIFEST.read_bytes())
            with patch.object(render_data, "PROJECT", root), patch.object(render_data, "OUTPUT", output), patch.object(render_data, "MANIFEST", manifest):
                report = render_data.verify_output()
        self.assertEqual(report["checkout_bytes"], 2_874_545)
        self.assertEqual(report["checkout_output_sha256"], EXPECTED_NORMALIZED_LF_SHA256)


if __name__ == "__main__":
    unittest.main()
