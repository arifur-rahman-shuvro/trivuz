# Question package (schema 1.0)

Two files: `TRIVUZ-Questions.json` and `TRIVUZ-Assets.zip`. The copy-paste prompt (`lib/prompt.ts`) and the importer
(`lib/package.ts`) share this contract. Change both together; `tests/package.test.ts` feeds the prompt's own examples to the importer.

```json
{ "schema_version": "1.0", "package_id": "HSC-PHY-CH1-20261227-A",
  "blocks": [{ "level": "HSC", "subject": "Physics", "paper": 1, "chapter": "…", "topic": "…",
    "questions": [{ "import_id": "Q0001", "question": "…", "options": ["…","…","…","…"], "answer": "B",
      "explanation": "…", "difficulty": "medium", "review_flags": [],
      "media": [{ "asset_id": "ASSET-001", "role": "question", "order": 1, "caption": "…" }] }] }] }
```

The other question fields are those of the paste importer. `role`: `question`, `stimulus`, `option` (with `"option": "A"`), `explanation`.

```
manifest.json   { "schema_version": "1.0", "package_id": "…", "assets": [{ "asset_id": "ASSET-001", "file": "images/1.webp" }] }
images/1.webp
```

## What the importer does
- Checks both files in the browser (paths, real file type, sizes, references). Limits: 500 questions, 300 pictures, 100 MB ZIP, 5 MB per picture.
- Stores a picture as `question-images/pkg/<sha256>.<ext>`: repeats are stored once, nothing is overwritten. Over 1 MB is shrunk.
- Turns each `media` entry into a `![caption](url)` line in that field, so question versions, every screen and offline packs carry it.
- Imports all or nothing on the server (`admin_import_package`); skipping questions is an explicit choice.
- Keeps a record per import. Undo deletes untouched questions and archives used ones. Picture files are kept.
