import tempfile
import unittest
from pathlib import Path
from research_native_favorites import full_dat

class TransferTests(unittest.TestCase):
    def test_sparse_ranges_beyond_header_count(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)
            (p/"transfer").write_text("4\n2\n0\n0\nnew 4,1,2,9,10\nerase 2,10,12\n")
            (p/"data").write_bytes(b"A"*4096+b"B"*4096)
            full_dat(p/"transfer",p/"data",p/"out")
            out=(p/"out").read_bytes()
            self.assertEqual(len(out),12*4096)
            self.assertEqual(out[4096:8192],b"A"*4096)
            self.assertEqual(out[9*4096:10*4096],b"B"*4096)
            self.assertEqual(out[2*4096:9*4096],b"\0"*(7*4096))
    def test_incremental_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)
            (p/"transfer").write_text("4\n1\n0\n0\nmove anything\n")
            (p/"data").write_bytes(b"A"*4096)
            with self.assertRaisesRegex(ValueError,"Incremental"):
                full_dat(p/"transfer",p/"data",p/"out")
if __name__=="__main__":
    unittest.main()
