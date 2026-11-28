"""
Wrapper: run a command; press 's' at any time to terminate it.
"""
import subprocess
import sys
import threading
import time

try:
    import msvcrt
    HAS_MSVCRT = True
except ImportError:
    HAS_MSVCRT = False


def listen_for_skip(stop_event, skip_event):
    while not stop_event.is_set():
        if HAS_MSVCRT and msvcrt.kbhit():
            ch = msvcrt.getch()
            if ch in (b"s", b"S"):
                skip_event.set()
                return
        time.sleep(0.05)


def main():
    if len(sys.argv) < 2:
        print("Usage: run_with_skip.py <command> [args...]", file=sys.stderr)
        sys.exit(1)

    # Fallback for non-Windows (shouldn't happen here)
    if not HAS_MSVCRT:
        sys.exit(subprocess.run(sys.argv[1:]).returncode)

    stop_event = threading.Event()
    skip_event = threading.Event()

    listener = threading.Thread(
        target=listen_for_skip,
        args=(stop_event, skip_event),
        daemon=True,
    )
    listener.start()

    try:
        proc = subprocess.Popen(sys.argv[1:], stdin=subprocess.DEVNULL)
    except FileNotFoundError as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)

    while proc.poll() is None:
        if skip_event.is_set():
            print("\n[Skip requested - terminating script...]")
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
            print("[Skipped]")
            sys.exit(0)
        time.sleep(0.1)

    stop_event.set()
    sys.exit(proc.returncode)


if __name__ == "__main__":
    main()