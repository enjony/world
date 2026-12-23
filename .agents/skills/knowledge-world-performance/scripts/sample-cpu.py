"""Measure CPU for explicit local test PIDs on macOS and Linux. No browser control."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import time


def cpu_seconds(value):
    days, _, clock = value.rpartition("-")
    fields = clock.split(":")
    if len(fields) not in (2, 3):
        raise ValueError("Expected mm:ss or hh:mm:ss CPU time")
    return 86400 * int(days or 0) + sum(float(v) * 60**i for i, v in enumerate(reversed(fields)))


def snapshot(pids):
    """Return PID -> (start identifier, user + system CPU seconds), excluding child processes."""
    result = {}
    if sys.platform == "darwin":
        output = subprocess.check_output(
            ["/bin/ps", "-p", ",".join(map(str, pids)), "-o", "pid=", "-o", "lstart=", "-o", "time="],
            text=True, env={**os.environ, "LC_ALL": "C"}, timeout=5,
        )
        for line in output.splitlines():
            pid, *started, value = line.split()
            result[int(pid)] = (" ".join(started), cpu_seconds(value))
    elif sys.platform.startswith("linux"):
        ticks = os.sysconf("SC_CLK_TCK")
        for pid in pids:
            # The comm field may contain spaces or parentheses. The suffix starts at field 3.
            fields = Path(f"/proc/{pid}/stat").read_bytes().rsplit(b") ", 1)[1].split()
            result[pid] = (fields[19], (int(fields[11]) + int(fields[12])) / ticks)
    else:
        raise ValueError("Use the browser task manager on this platform")
    if set(result) != set(pids):
        raise ValueError("A selected process is unavailable")
    return result


def measure(pids, seconds):
    initial = previous = snapshot(pids)
    start = time.monotonic()
    for _ in range(seconds):
        time.sleep(1)
        current = snapshot(pids)
        for pid in pids:
            if current[pid][0] != previous[pid][0] or current[pid][1] < previous[pid][1]:
                raise ValueError("A selected process changed. Repeat with fresh PIDs")
        previous = current
    elapsed = time.monotonic() - start
    used = {pid: current[pid][1] - initial[pid][1] for pid in pids}
    return {
        "wallSeconds": round(elapsed, 3),
        "cpuSecondsByPID": {pid: round(value, 4) for pid, value in used.items()},
        "cpuPctOfCore": round(100 * sum(used.values()) / elapsed, 2),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pid", type=int, nargs="+", help="PID from the browser task manager")
    parser.add_argument("--seconds", type=int, default=10, help="Number of one-second intervals")
    opts = parser.parse_args()
    if min(opts.pid) <= 0 or len(set(opts.pid)) != len(opts.pid) or opts.seconds < 1:
        parser.error("Choose distinct positive PIDs and a positive interval count")
    try:
        print(json.dumps(measure(opts.pid, opts.seconds)))
    except (ValueError, OSError, subprocess.SubprocessError, IndexError) as error:
        parser.exit(1, f"Invalid CPU sample. {error}\n")
