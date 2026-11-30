import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  deleteUpload,
  hasUpload,
  readUpload,
  writeUpload,
} from "../src/lib/upload-storage.ts";

test("local upload storage writes, reads, and deletes files", async () => {
  const previousNetlify = process.env.NETLIFY;
  process.env.NETLIFY = "false";
  const storedPath = `storage/uploads/${randomUUID()}.png`;
  const expected = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

  try {
    await writeUpload(storedPath, expected);
    assert.equal(await hasUpload(storedPath), true);
    assert.deepEqual(await readUpload(storedPath), expected);
    assert.equal(await deleteUpload(storedPath), true);
    assert.equal(await hasUpload(storedPath), false);
  } finally {
    await deleteUpload(storedPath);
    if (previousNetlify === undefined) {
      delete process.env.NETLIFY;
    } else {
      process.env.NETLIFY = previousNetlify;
    }
  }
});

test("upload storage rejects paths outside its managed namespace", async () => {
  await assert.rejects(
    readUpload("../outside.png"),
    /Invalid stored upload path/,
  );
});
