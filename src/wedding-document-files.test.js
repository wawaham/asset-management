import assert from 'node:assert/strict';
import test from 'node:test';
import { addWeddingFiles, weddingDocumentFiles } from './wedding-document-files.js';

const pdf = (name, size = 800) => ({ name, size, type: 'application/pdf', lastModified: 1 });

test('file batches append valid files, ignore duplicate picks and report invalid files', () => {
  const first = pdf('first.pdf');
  const second = pdf('second.pdf');
  const result = addWeddingFiles([first], [first, pdf('large.pdf', 7_000_000), { ...second, type: 'text/html' }, second]);
  assert.deepEqual(result.files, [first, second]);
  assert.match(result.warning, /6MB/);
  assert.match(result.warning, /WebP/);
  assert.equal(addWeddingFiles([], [pdf('empty.pdf', 0)]).files.length, 0);
});

test('a single upload is capped at 10 files', () => {
  const result = addWeddingFiles([], Array.from({ length: 11 }, (_, index) => pdf(`${index}.pdf`)));
  assert.equal(result.files.length, 10);
  assert.match(result.warning, /10/);
});

test('legacy objects retain their original path and new attachments keep upload order', () => {
  const primary = { id: 'old-id', file_name: 'old.pdf', content_type: 'application/pdf', byte_size: 50 };
  assert.deepEqual(weddingDocumentFiles(primary), [{ ...primary, path: 'old-id' }]);
  const additional_files = [
    { id: 'd', upload_order: 1, created_at: '2026-12-05T00:00:00Z' },
    { id: 'b', upload_order: 3, created_at: '2026-12-04T00:00:00Z' },
    { id: 'c', upload_order: 2, created_at: '2026-12-04T00:00:00Z' },
  ];
  assert.deepEqual(weddingDocumentFiles({ ...primary, additional_files }).map(({ path }) => path),
    ['old-id', 'old-id/c', 'old-id/b', 'old-id/d']);
  assert.equal(additional_files[0].id, 'd');
});
