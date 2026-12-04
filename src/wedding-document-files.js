export const weddingDocumentMimeTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const maxBytes = 6 * 1024 * 1024;
export const weddingDocumentBatchLimit = 10;

export function checkWeddingDocumentFile(file) {
  if (!file || file.size <= 0) return '비어 있는 파일은 올릴 수 없습니다.';
  if (!weddingDocumentMimeTypes.includes(file.type)) return 'PDF, JPG, PNG, WebP 파일만 올릴 수 있습니다.';
  if (file.size > maxBytes) return '파일은 각각 6MB 이하여야 합니다.';
  return '';
}

export function weddingFileKey(file) {
  return JSON.stringify([file.name, file.size, file.type, file.lastModified]);
}

export function addWeddingFiles(current, incoming) {
  const files = [...current];
  const queued = new Set(current.map(weddingFileKey));
  const warnings = new Set();
  for (const file of incoming) {
    const error = checkWeddingDocumentFile(file);
    if (error) { warnings.add(error); continue; }
    const key = weddingFileKey(file);
    if (queued.has(key)) continue;
    if (files.length >= weddingDocumentBatchLimit) { warnings.add('한 번에 파일을 10개까지 올릴 수 있습니다.'); break; }
    queued.add(key);
    files.push(file);
  }
  return { files, warning: [...warnings].join(' ') };
}

export function weddingDocumentFiles(entry) {
  const { id, file_name, content_type, byte_size } = entry;
  const primary = { id, file_name, content_type, byte_size, path: id };
  const additional = [...(entry.additional_files ?? [])].sort((a, b) =>
    Date.parse(a.created_at) - Date.parse(b.created_at) || a.upload_order - b.upload_order || a.id.localeCompare(b.id));
  return [primary, ...additional.map((file) => ({ ...file, path: `${id}/${file.id}` }))];
}
