"""Integridad del recorte versionado usado por Render."""
from __future__ import annotations

import unittest
from pathlib import Path

from scripts.data.preparar_render import (
    EXPECTED_OUTPUT_SHA256,
    EXPECTED_ROWS,
    verify_output,
)


class RenderDataTests(unittest.TestCase):
    def test_bundled_slice_is_complete_and_build_is_offline(self):
        report = verify_output()
        self.assertEqual(report["output_sha256"], EXPECTED_OUTPUT_SHA256)
        self.assertEqual(report["rows"], EXPECTED_ROWS)
        self.assertEqual(report["station"], "IMATA")
        self.assertEqual(report["first_date"], "20150101")
        self.assertEqual(report["last_date"], "20240630")
        blueprint = Path("render.yaml").read_text(encoding="utf-8")
        self.assertIn("preparar_render.py --solo-verificar", blueprint)
        self.assertNotIn("preparar_render.py --eliminar-fuente", blueprint)


if __name__ == "__main__":
    unittest.main()
