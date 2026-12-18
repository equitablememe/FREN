import assert from 'node:assert/strict';
import test from 'node:test';
import { backup, emptyState, MAX_BACKUP_FILE_BYTES, MAX_STATE_BYTES, mergeBackup, validateState } from '../domain.js';

test('a full legacy notebook store can export and restore a pretty-printed backup', () => {
  const created = '2026-12-17T19:00:00.000Z';
  const notebooks = Array.from({length: 200}, (_, index) => ({
    id: 'book-' + index,
    question: 'Archived notebooks to reproduce a restore error',
    created_at: created,
    sample: false,
    entries: Array.from({length: 25}, (_, note) => ({
      id: 'entry-' + index + '-' + note,
      kind: 'observation',
      text: 'x'.repeat(35),
      source: '',
      test: '',
      created_at: created,
      done: false,
    })),
  }));
  const draft = {schema_version: 1, revision: 1, notebooks};
  let remaining = MAX_STATE_BYTES - Buffer.byteLength(JSON.stringify(draft));
  for (const entry of notebooks[0].entries) {
    const extra = Math.min(remaining, 12000 - entry.text.length);
    entry.text += 'x'.repeat(extra);
    remaining -= extra;
    if (!remaining) break;
  }
  const state = validateState(draft);
  assert.equal(Buffer.byteLength(JSON.stringify(state)), MAX_STATE_BYTES);
  const encoded = JSON.stringify(backup(state), null, 2);
  const bytes = Buffer.byteLength(encoded);
  assert.ok(bytes > 1024 * 1024, 'exercise the previous 1 MiB rejection');
  assert.ok(bytes <= MAX_BACKUP_FILE_BYTES);
  const imported = mergeBackup(emptyState(), JSON.parse(encoded));
  assert.equal(imported.added, notebooks.length);
  assert.deepEqual(imported.state.notebooks, notebooks);
});
