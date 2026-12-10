import base64
import fcntl
import json
import os
import pty
import select
import shlex
import shutil
import signal
import struct
import subprocess
import sys
import termios
import time
import uuid


request = json.load(sys.stdin)
tmux = shutil.which("tmux")
if not tmux:
    raise RuntimeError("tmux is required for the terminal UTF-8 check")
socket = "ai1-utf8-" + uuid.uuid4().hex
prefix = [tmux, "-L", socket, "-f", "/dev/null"]
environment = {
    key: value
    for key, value in os.environ.items()
    if key not in ("TMUX", "TMUX_PANE", "LANG", "LC_ALL", "LC_CTYPE")
}
environment["TERM"] = "xterm-256color"
if request.get("locale"):
    environment["LC_ALL"] = request["locale"]
sample = "Sí, son miles. líneas: áéíóú ñ ¿Qué? ▀▄█"
pane_script = (
    "import os; os.write(1, "
    + repr((sample + "\r\nAI1_UTF8_END\r\n").encode())
    + "); data = os.read(0, 4096); "
    + "os.write(1, b'INPUT:' + data + b'AI1_INPUT_END\\r\\n'); os.read(0, 1)"
)
pane = shlex.join([sys.executable, "-c", pane_script])
pid = None
master = None
try:
    if request.get("existing"):
        subprocess.run(
            prefix + ["new", "-d", "-s", "ai1-1", pane],
            env=environment, check=True, capture_output=True,
        )
        subprocess.run(
            prefix + ["set-option", "-t", "=ai1-1:", "mouse", "on"],
            env=environment, check=True, capture_output=True,
        )
    pid, master = pty.fork()
    if pid == 0:
        fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 100, 0, 0))
        args = request["args"].copy()
        args.insert(args.index(";") if ";" in args else len(args), pane)
        os.execve(tmux, prefix + args, environment)
    output = bytearray()
    for marker in [b"AI1_UTF8_END", b"AI1_INPUT_END"]:
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            readable, _, _ = select.select([master], [], [], 0.1)
            if readable:
                output.extend(os.read(master, 65536))
                if marker in output:
                    break
        else:
            raise RuntimeError("Terminal output does not reach " + marker.decode())
        if marker == b"AI1_UTF8_END":
            os.write(master, (sample + "\n").encode())
    flags = subprocess.run(
        prefix + ["list-clients", "-F", "#{client_utf8}"],
        env=environment, check=True, capture_output=True, text=True,
    ).stdout.strip()
    mouse = subprocess.run(
        prefix + ["show-options", "-v", "-t", "=ai1-1:", "mouse"],
        env=environment, check=True, capture_output=True, text=True,
    ).stdout.strip()
    print(json.dumps({
        "output": base64.b64encode(output).decode(),
        "utf8": flags,
        "sample": sample,
        "mouse": mouse,
    }))
finally:
    subprocess.run(prefix + ["kill-server"], env=environment, capture_output=True)
    if pid:
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        os.waitpid(pid, 0)
    if master is not None:
        os.close(master)
