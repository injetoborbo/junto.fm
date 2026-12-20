import unittest

from app.main import execute_many, lexical_scores, split_text, startup_sync_needed, tokens, vector_literal


class RetrievalTests(unittest.TestCase):
    def test_split_text_preserves_content(self):
        original = ("alpha beta gamma\n" * 200).strip()
        chunks = split_text(original)
        self.assertGreater(len(chunks), 1)
        self.assertIn("alpha", " ".join(chunks))
        self.assertIn("gamma", " ".join(chunks))

    def test_bm25_prefers_relevant_document(self):
        docs = [
            "LiveKit video room distribution credentials",
            "banana wardrobe avatar animation",
            "Spotify synchronized music player queue",
        ]
        scores = lexical_scores("LiveKit video distribution", docs)
        self.assertGreater(scores[0], scores[1])
        self.assertGreater(scores[0], scores[2])

    def test_vector_literal(self):
        self.assertEqual(vector_literal([0.25, -0.5, 1.0]), "[0.25000000,-0.50000000,1.00000000]")


    def test_execute_many_uses_psycopg_cursor(self):
        class FakeCursor:
            def __init__(self):
                self.calls = []

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

            def executemany(self, query, rows):
                self.calls.append((query, rows))

        class FakeConnection:
            def __init__(self):
                self.fake_cursor = FakeCursor()

            def cursor(self):
                return self.fake_cursor

        conn = FakeConnection()
        rows = [("a", 1), ("b", 2)]
        execute_many(conn, "INSERT INTO sample VALUES (%s, %s)", rows)
        self.assertEqual(
            conn.fake_cursor.calls,
            [("INSERT INTO sample VALUES (%s, %s)", rows)],
        )


    def test_startup_sync_only_runs_when_needed(self):
        self.assertTrue(startup_sync_needed(100, False, 10))
        self.assertFalse(startup_sync_needed(100, True, 10))
        self.assertFalse(startup_sync_needed(100, False, 100))
        self.assertFalse(startup_sync_needed(0, False, 0))

    def test_tokenizer(self):
        self.assertIn("junto.tv", tokens("Junto.TV player"))


if __name__ == "__main__":
    unittest.main()
