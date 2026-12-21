"""Check the transport off-host with no SSH or Azure access."""
import base64
import hashlib
import runpy
import re
import subprocess
from pathlib import Path
import tempfile
import unittest

scripts = Path(__file__).resolve().parents[1]
packet = runpy.run_path(str(scripts / 'send-release.py'))['packet']


class Transfer(unittest.TestCase):
    def setUp(self):
        self.work = tempfile.TemporaryDirectory()
        self.addCleanup(self.work.cleanup)
        self.archive = Path(self.work.name) / 'release.tar.gz'
        self.data = bytes(range(256)) * 512 + b'x'
        self.archive.write_bytes(self.data)
        self.digest = hashlib.sha256(self.data).hexdigest()

    def test_roundtrip(self):
        script = ''.join(packet(self.archive, self.digest, 'a' * 40, 'b' * 40))
        subprocess.run(['bash', '-n'], input=script, check=True, text=True)
        parts = re.findall(r"<<'WORLD_ASSET'\n(.*?)WORLD_ASSET\n", script, re.S)
        self.assertEqual(len(parts), 2)
        self.assertEqual(base64.b64decode(parts[0]), (scripts / 'receive-release.py').read_bytes())
        self.assertEqual(base64.b64decode(parts[1]), self.data)
        self.assertIn(self.digest, script)
        for command in ('bun install', 'bun run', 'git clone', 'npm install'):
            self.assertNotIn(command, script)

    def test_invalid_preconditions(self):
        for digest, new, old in [
            ('0' * 64, 'a' * 40, 'b' * 40),
            (self.digest, 'a' * 40, 'a' * 40),
            (self.digest, 'a' * 40, 'truncated'),
        ]:
            with self.assertRaises(ValueError):
                list(packet(self.archive, digest, new, old))


if __name__ == '__main__':
    unittest.main()
