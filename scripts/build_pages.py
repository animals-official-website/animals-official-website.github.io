"""Assemble the static Pages artifact with content-addressed local assets."""

import argparse
import hashlib
import re
from pathlib import Path, PurePosixPath
from urllib.parse import quote, unquote

ROOT = Path(__file__).resolve().parents[1]
SITE_URL = "https://animals-official-website.github.io/"
TEXT_TYPES = {".html", ".css", ".js"}
ASSET_EXTENSION = r"(?:css|js|png|jpe?g|webp|gif|svg|ico|avif|wav|mp3|woff2?)"
# Match this site's quoted HTML/CSS/JS resource paths and bare CSS url() values.
REFERENCES = re.compile(
    rf"""(?P<open>["']|url\(\s*)(?P<path>[^"'\s()<>]+\.{ASSET_EXTENSION})"""
    rf"""(?P<suffix>[?#][^"'\s()<>]*)?(?=["')])""",
    re.IGNORECASE,
)


class PagesBuild:
    def __init__(self, output):
        self.output = output
        self.built = {}
        self.building = set()

    def rewrite(self, source):
        def replace(match):
            address = match["path"]
            if address.startswith(SITE_URL):
                prefix = SITE_URL
                relative = address[len(prefix):]
            elif address.startswith("./"):
                prefix, relative = "./", address[2:]
            elif address.startswith("/") or ":" in address:
                return match[0]
            else:
                prefix, relative = "", address

            # JS data paths in this site resolve against document.baseURI.
            parent = source.parent if source.suffix == ".css" or prefix == "./" else PurePosixPath(".")
            directory = PurePosixPath(".") if prefix == SITE_URL else parent
            target = directory / unquote(relative)
            published = self.emit(target)
            destination = published.relative_to(directory).as_posix()
            return match["open"] + prefix + quote(destination) + (match["suffix"] or "")

        path = ROOT / source
        return REFERENCES.sub(replace, path.read_text(encoding="utf-8")).encode("utf-8")

    def emit(self, source):
        if ".." in source.parts or source.is_absolute():
            raise ValueError(f"Resource must be local to the site: {source}")
        if source in self.built:
            return self.built[source]
        if source in self.building:
            raise ValueError(f"Circular resource reference: {source}")

        self.building.add(source)
        if source.suffix in TEXT_TYPES:
            data = self.rewrite(source)
        else:
            data = (ROOT / source).read_bytes()
        self.building.remove(source)

        if source.suffix == ".html":
            published = source
        else:
            digest = hashlib.sha256(data).hexdigest()[:16]
            published = source.with_name(f"{source.stem}.{digest}{source.suffix}")
        target = self.output / published
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        self.built[source] = published
        return published


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New or empty output directory")
    output = parser.parse_args().output.resolve()
    if output.exists() and (not output.is_dir() or any(output.iterdir())):
        parser.error("the output must be a new or empty directory")
    output.mkdir(parents=True, exist_ok=True)
    build = PagesBuild(output)
    build.emit(PurePosixPath("index.html"))
    for font_license in (ROOT / "assets/fonts").glob("*-OFL.txt"):
        (output / font_license.relative_to(ROOT)).write_bytes(font_license.read_bytes())
    (output / ".nojekyll").touch()
    print(f"Built {len(build.built) - 1} hashed resources in {output}")


if __name__ == "__main__":
    main()
