"""Check the transport off-host with no SSH or Azure access."""
import base64
import hashlib
import os
import runpy
import re
import subprocess
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

scripts = Path(__file__).resolve().parents[1]
sender = runpy.run_path(str(scripts / 'send-release.py'))
packet = sender['packet']
azure_packets = sender['azure_packets']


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

    def test_vm_slot_serializes_other_worktrees_and_releases_on_exception(self):
        sibling = runpy.run_path(str(scripts / 'send-release.py'))
        with patch.object(tempfile, 'gettempdir', return_value=self.work.name):
            with self.assertRaisesRegex(ValueError, 'interruption'):
                with sender['command_slot']():
                    with self.assertRaisesRegex(RuntimeError, 'command busy'):
                        with sibling['command_slot']():
                            self.fail("Concurrent VM command")
                    raise ValueError('interruption')
            with sibling['command_slot']():
                self.assertEqual(len(list(Path(self.work.name).glob('*.lock'))), 1)

    def test_invalid_preconditions(self):
        for digest, new, old in [
            ('0' * 64, 'a' * 40, 'b' * 40),
            (self.digest, 'a' * 40, 'a' * 40),
            (self.digest, 'a' * 40, 'truncated'),
        ]:
            with self.assertRaises(ValueError):
                list(packet(self.archive, digest, new, old))
            with self.assertRaises(ValueError):
                next(azure_packets(self.archive, digest, new, old))

    def test_azure_parts_are_bounded_and_only_last_command_can_activate(self):
        packets = list(azure_packets(self.archive, self.digest, 'a' * 40, 'b' * 40))
        self.assertEqual(len(packets), 3)
        restored = bytearray()
        for marker, script in packets:
            subprocess.run(['bash', '-n'], input=script, check=True, text=True)
            inner = script.split("<<'WORLD_RECEIPT'\n")[1].rsplit('WORLD_RECEIPT', 1)[0]
            subprocess.run(['bash', '-n'], input=inner, check=True, text=True)
            self.assertLess(len(script), 180000)
            self.assertIn('CPUQuota=10%', script)
            self.assertIn('.staged-' + self.digest, script)
            self.assertIn('IOSchedulingClass=idle', script)
            self.assertIn('readlink /srv/world/services/world-xmu', script)
            self.assertLess(script.index(sender['CPU_GUARD']), script.index('mkdir -m 700'))
            if marker:
                self.assertNotIn('receive-release.py', script)
                encoded = re.search(r"<<'WORLD_PART'\n(.*?)WORLD_PART\n", script, re.S)[1]
                part = base64.b64decode(encoded)
                self.assertLessEqual(len(part), sender['AZURE_PART'])
                self.assertIn(hashlib.sha256(part).hexdigest(), marker)
                restored.extend(part)
        self.assertEqual(restored, self.data)
        self.assertIsNone(packets[-1][0])
        final = packets[-1][1]
        self.assertIn('cat -- "$stage/0000" "$stage/0001"', final)
        self.assertLess(final.index('sha256sum -c -'), final.index('python3 -I -B receive-release.py'))
        self.assertIn(self.digest + '  release.tar.gz', final)

    def test_cpu_guard_stops_before_writes_even_if_metrics_are_delayed(self):
        # Feed two aggregate CPU rows to the exact guest check, without using
        # a real production host or relying on the test machine's current load.
        guard = sender['CPU_GUARD'].replace(' < /proc/stat', '').replace('sleep 1', ':')
        for busy, idle, allowed in [(5, 95, True), (69, 31, True), (70, 30, False),
                                    (91, 9, False), (0, 0, False)]:
            rows = f'cpu 0 0 0 0 0 0 0 0 0 0\ncpu {busy} 0 0 {idle} 0 0 0 0 0 0\n'
            script = 'set -euo pipefail\n' + guard + 'echo proceed'
            result = subprocess.run(['bash', '-c', script], input=rows, text=True,
                                    capture_output=True)
            self.assertEqual(result.returncode == 0, allowed)
            self.assertEqual('proceed' in result.stdout, allowed)
            if busy + idle:
                self.assertIn(f'VM_CPU {busy}.00%', result.stdout)

    def test_azure_refuses_empty_and_oversized_packages(self):
        for size in (0, sender['AZURE_LIMIT'] + 1):
            data = bytes(size)
            self.archive.write_bytes(data)
            with self.assertRaises(ValueError):
                next(azure_packets(self.archive, hashlib.sha256(data).hexdigest(), 'a'*40, 'b'*40))

    def test_missing_receipt_or_revision_drift_cannot_activate(self):
        deliver = sender['deliver']
        args = self.archive, self.digest, 'a' * 40, 'b' * 40
        markers = [m for m, _ in azure_packets(*args) if m]
        with patch.dict(os.environ, {'WORLD_XMU_SSH_HOST': ''}):
            upload = Mock(return_value='Enable succeeded')
            with patch.dict(deliver.__globals__, azure=upload):
                with self.assertRaisesRegex(SystemExit, 'Part not confirmed'):
                    deliver(*args)
                upload.assert_called_once()
            for main, live in [('c', 'b'), ('a', 'c')]:
                upload = Mock(side_effect=markers)
                checks = [main * 40 + '\trefs/heads/main', '{"commitId":"' + live * 40 + '"}']
                with patch.dict(deliver.__globals__, azure=upload), \
                        patch.object(subprocess, 'check_output', side_effect=checks):
                    with self.assertRaisesRegex(ValueError, 'changed during transfer'):
                        deliver(*args)
                    self.assertEqual(upload.call_count, len(markers))


if __name__ == '__main__':
    unittest.main()
