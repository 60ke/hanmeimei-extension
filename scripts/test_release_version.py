import unittest
from release_version import choose, version

MAIN = "refs/heads/main"


def release(tag, draft=False, prerelease=False):
    return dict(tag_name=tag, draft=draft, prerelease=prerelease)


class ReleaseTests(unittest.TestCase):
    def test_main(self):
        self.assertEqual(choose("0.1.18", [], MAIN), "v0.1.18")
        self.assertEqual(choose("0.1.10", [release("v0.1.9")], MAIN), "v0.1.10")
        published = [release("v0.1.18"), release("v0.1.9")]
        for current in ["0.1.18", "0.1.18.0", "0.1.17"]:
            self.assertEqual(choose(current, published, MAIN), "")
        self.assertEqual(choose("0.1.18.1", published, MAIN), "v0.1.18.1")

    def test_refs(self):
        for ref in ["refs/heads/dev", "refs/pull/1/merge", "refs/tags/v1.3"]:
            self.assertEqual(choose("1.2", [], ref), "")
        self.assertEqual(choose("1.2", [], "refs/tags/v1.2"), "v1.2")
        self.assertEqual(choose("1.2", [release("v1.2")], "refs/tags/v1.2"), "")

    def test_reserved(self):
        self.assertEqual(choose("1.2", [release("v2.0", prerelease=True)], MAIN), "v1.2")
        with self.assertRaises(RuntimeError):
            choose("1.2", [release("v1.2", draft=True)], MAIN)

    def test_invalid(self):
        for text in ["0", "0.1.01", "1.65536", "1.2.3.4.5", "1.2-beta"]:
            with self.assertRaises(ValueError):
                version(text)


if __name__ == "__main__":
    unittest.main()
