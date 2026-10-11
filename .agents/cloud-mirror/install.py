#!/usr/bin/env python3
"""Install the checked-in skill snapshot without transferring credentials."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import tarfile


def digest(data):
    return hashlib.sha256(data).hexdigest()


def safe_path(root, name):
    path = PurePosixPath(name)
    if path.is_absolute() or ".." in path.parts or not path.parts:
        raise ValueError(f"Unsafe archive path: {name}")
    target = root.joinpath(*path.parts)
    if not target.resolve().is_relative_to(root.resolve()):
        raise ValueError(f"Path escapes installation directory: {name}")
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true", help="Check an existing installation")
    parser.add_argument("--verify-archive", action="store_true", help="Check archive without writing files")
    args = parser.parse_args()
    base = Path(__file__).resolve().parent
    repo = base.parent.parent
    manifest = json.loads((base / "catalog.json").read_text(encoding="utf-8"))
    archive = base / "payload.tar.gz"
    if digest(archive.read_bytes()) != manifest["archive_sha256"]:
        raise ValueError("Skill archive checksum does not match catalog")
    expected = {item["path"]: item for item in manifest["files"]}
    installed = base / "installed"
    if not args.verify_archive and os.name == "nt":
        raise RuntimeError("Install in the Linux Cloud environment; Windows supports archive verification only")
    seen = set()
    with tarfile.open(archive, "r:gz") as bundle:
        for member in bundle:
            if not member.isfile() or member.name not in expected or member.name in seen:
                raise ValueError(f"Unexpected archive entry: {member.name}")
            seen.add(member.name)
            item = expected[member.name]
            target = safe_path(installed, member.name)
            data = bundle.extractfile(member).read()
            if len(data) != item["bytes"] or digest(data) != item["sha256"]:
                raise ValueError(f"Skill file checksum mismatch: {member.name}")
            if args.verify_archive:
                continue
            if args.verify:
                if not target.is_file() or digest(target.read_bytes()) != item["sha256"]:
                    raise ValueError(f"Installed file differs: {member.name}")
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                if not target.is_file() or digest(target.read_bytes()) != item["sha256"]:
                    target.write_bytes(data)
                target.chmod(item["mode"])
    if seen != set(expected):
        raise ValueError("Skill archive is incomplete")
    if not args.verify_archive:
        skill_root = repo / ".agents" / "skills"
        skill_root.mkdir(parents=True, exist_ok=True)
        for skill in manifest["skills"]:
            target = safe_path(installed, skill["path"])
            if not (target / "SKILL.md").is_file():
                raise ValueError(f"Missing skill entrypoint: {skill['id']}")
            link = skill_root / ("mirror-" + skill["id"].replace("--", "-"))
            if link.is_symlink():
                if link.resolve() != target.resolve():
                    raise ValueError(f"Existing skill link points elsewhere: {link}")
            elif link.exists():
                raise ValueError(f"Refusing to overwrite an existing skill folder: {link}")
            elif args.verify:
                raise ValueError(f"Missing skill link: {link}")
            else:
                link.symlink_to(os.path.relpath(target, link.parent), target_is_directory=True)
    print(json.dumps({"skills": len(manifest["skills"]), "files": len(seen),
                      "archive_sha256": manifest["archive_sha256"],
                      "result": "archive verified" if args.verify_archive else
                                "installation verified" if args.verify else "installed",
                      "connectors": "Account authorization must be verified separately"}))


if __name__ == "__main__":
    main()
