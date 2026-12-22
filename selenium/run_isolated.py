"""Run the Selenium suite on a temporary copy of the Section A stack."""

import os
import subprocess
import sys
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
# Reuse the three local images. Compose gives this run a separate network and volume.
OVERRIDE = """
services:
  db:
    image: rentwheels-db:latest
    restart: "no"
  api:
    image: rentwheels-api:latest
    restart: "no"
  web:
    image: rentwheels-web:latest
    restart: "no"
"""


def main():
    project = "rwselenium" + uuid4().hex[:12]

    def compose(*args, capture=False):
        return subprocess.run(
            ["docker", "compose", "--progress", "quiet", "-p", project,
             "-f", "docker-compose.yml", "-f", "-", *args],
            cwd=ROOT, input=OVERRIDE, text=True, check=True,
            env={**os.environ, "WEB_PORT": "0"},  # Ask Docker for a free local port.
            stdout=subprocess.PIPE if capture else None,
        )

    try:
        print("Starting temporary RentWheels containers using the Section A images...", flush=True)
        compose("up", "--no-build", "--pull", "never", "-d", "--wait", "--wait-timeout", "120")
        address = compose("port", "web", "80", capture=True).stdout.strip()
        result = subprocess.run(
            [sys.executable, "selenium/test_app.py", *sys.argv[1:]],
            cwd=ROOT, env={**os.environ, "BASE_URL": "http://" + address},
        )
        return result.returncode
    finally:
        # Always target this run's random project, never the main RentWheels volume.
        compose("down", "--volumes")
        print("Temporary test containers and database removed.")


if __name__ == "__main__":
    sys.exit(main())
