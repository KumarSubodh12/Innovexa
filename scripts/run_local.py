"""Build and run the local production workspace from one command."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys
import time


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--skip-build", action="store_true", help="Use the existing frontend build")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    frontend = root / "frontend"
    npm = shutil.which("npm")
    if not npm:
        raise SystemExit("npm was not found. Install Node.js and npm first.")
    if not args.skip_build:
        subprocess.run([npm, "run", "build"], cwd=frontend, check=True)
    processes = []
    try:
        processes.append(subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.main:app", "--port", "8000"], cwd=root))
        processes.append(subprocess.Popen([npm, "run", "start"], cwd=frontend))
        print("Open http://localhost:3000 for MÉDISAVOIR. Press Ctrl+C to stop.", flush=True)
        while all(p.poll() is None for p in processes):
            time.sleep(0.5)
        raise SystemExit("A service stopped. Review the logs above.")
    except KeyboardInterrupt:
        pass
    finally:
        for process in processes:
            if process.poll() is None:
                process.terminate()
        for process in processes:
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()


if __name__ == "__main__":
    main()
