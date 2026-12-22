"""Prepare Section C on Docker Desktop. The student applies the YAML separately."""

import base64
import getpass
import json
import re
import secrets
import subprocess
import sys
from pathlib import Path


HERE = Path(__file__).resolve().parent
NAMESPACE = "rentwheels"
# The successful four-job main run that published all three Docker Hub tags.
TAG = "d361ca4685bb9dd790770e23566e4ee7e85b6bbe"


def kubectl(*args, body=None):
    result = subprocess.run(
        ["kubectl", "--context", "docker-desktop", "-n", NAMESPACE, *args],
        input=body, stdout=subprocess.PIPE, text=True, check=True,
    )
    return result.stdout.strip()


def exists(resource):
    return bool(kubectl("get", resource, "--ignore-not-found", "-o", "name"))


def save_secret(name, key, value, secret_type="Opaque"):
    # Feed the Secret on stdin, keeping credentials out of files and command arguments.
    body = json.dumps({
        "apiVersion": "v1", "kind": "Secret", "metadata": {"name": name},
        "type": secret_type, "data": {key: base64.b64encode(value.encode()).decode()},
    })
    print(kubectl("apply", "--server-side", "--field-manager=rentwheels-local", "-f", "-", body=body))


def render(user, private):
    manifest = (HERE / "rentwheels.yaml").read_text(encoding="utf-8")
    manifest = manifest.replace("${IMAGE_REPO}", f"docker.io/{user}/rentwheels")
    manifest = manifest.replace("${IMAGE_TAG}", TAG)
    if not private:
        manifest = manifest.replace("      imagePullSecrets:\n        - name: dockerhub\n", "")
    return manifest


def main():
    if not exists("namespace/" + NAMESPACE):
        sys.exit("First run: kubectl --context docker-desktop create namespace rentwheels")
    user = input("Docker Hub username (owner of rentwheels): ").strip().lower()
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", user):
        sys.exit("Enter just the Docker Hub username, without a URL or repository name.")
    visibility = input("Is the Docker Hub repository private or public? ").strip().lower()
    if visibility not in ("private", "public"):
        sys.exit("Enter either private or public.")
    private = visibility == "private"
    if private:
        reuse = exists("secret/dockerhub") and input(
            "Reuse the existing dockerhub pull secret? [Y/n] "
        ).strip().lower() in ("", "y", "yes")
        if not reuse:
            token = getpass.getpass("Docker Hub read token (hidden): ").strip()
            if not token:
                sys.exit("A private repository requires a token with read access.")
            auth = base64.b64encode(f"{user}:{token}".encode()).decode()
            config = json.dumps({"auths": {"https://index.docker.io/v1/": {"auth": auth}}})
            save_secret("dockerhub", ".dockerconfigjson", config, "kubernetes.io/dockerconfigjson")
    if not exists("secret/database"):
        if exists("pvc/postgres-data"):
            sys.exit("Existing data volume found. Restore its original database secret before proceeding.")
        save_secret("database", "password", secrets.token_hex(24))
    else:
        print("Keeping the existing database password.")

    manifest = render(user, private)
    output = HERE / "local.generated.yaml"
    output.write_text(manifest, encoding="utf-8")
    for line in manifest.splitlines():
        if line.strip().startswith("image:"):
            print(line.strip())
    print("Ready to review k8s/local.generated.yaml. No workloads deployed by this script.")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        sys.exit(f"kubectl failed with exit code {exc.returncode}. Check the message above.")
