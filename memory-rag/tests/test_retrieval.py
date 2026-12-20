import unittest

from app.main import lexical_scores, split_text, tokens, vector_literal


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

    def test_tokenizer(self):
        self.assertIn("junto.tv", tokens("Junto.TV player"))


if __name__ == "__main__":
    unittest.main()
