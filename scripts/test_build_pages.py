import shutil
import tempfile
import unittest
from pathlib import Path, PurePosixPath
from unittest.mock import patch

import build_pages


class PagesBuildTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)
        self.source = self.work / "source"
        self.source.mkdir()
        for filename in ("index.html", "style.css", "metallic.css", "app.js", "content.js", "audio.js", "lasers.js"):
            shutil.copyfile(build_pages.ROOT / filename, self.source / filename)
        shutil.copytree(build_pages.ROOT / "assets", self.source / "assets")
        root = patch.object(build_pages, "ROOT", self.source)
        root.start()
        self.addCleanup(root.stop)

    def build(self, label):
        artifact = build_pages.PagesBuild(self.work / label)
        artifact.emit(PurePosixPath("index.html"))
        return artifact

    def test_rebuild_is_deterministic_and_preserves_binary_bytes(self):
        first, again = self.build("first"), self.build("again")
        self.assertEqual(first.built, again.built)
        for source, published in first.built.items():
            result = (first.output / published).read_bytes()
            self.assertEqual(result, (again.output / published).read_bytes())
            if source.suffix not in build_pages.TEXT_TYPES:
                self.assertEqual(result, (self.source / source).read_bytes())
        index = (first.output / "index.html").read_text()
        monkey = PurePosixPath("assets/artists/monkey.webp")
        self.assertIn(build_pages.SITE_URL + str(first.built[monkey]), index)

    def test_dependency_changes_update_only_affected_cache_keys(self):
        before = self.build("before")
        resources = ("assets/wave.svg", "assets/sounds/タヌキ鳴き声.wav", "assets/artists/cat.webp")
        for asset in resources:
            with (self.source / asset).open("ab") as output:
                output.write(b"changed")
        after = self.build("after")
        changed = {str(source) for source, name in before.built.items() if after.built[source] != name}
        self.assertEqual(changed, {*resources, "style.css", "content.js", "app.js", "lasers.js"})
        for suffix in (".css", ".js"):
            for source, name in after.built.items():
                if source.suffix == suffix:
                    self.assertTrue((after.output / name).is_file())
        self.assertNotEqual((before.output / "index.html").read_bytes(), (after.output / "index.html").read_bytes())

    def test_missing_resource_fails_the_build(self):
        (self.source / "assets/mark.svg").unlink()
        with self.assertRaises(FileNotFoundError):
            self.build("missing")
