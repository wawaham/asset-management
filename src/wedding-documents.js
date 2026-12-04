import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { checkWeddingDocumentFile, weddingDocumentBatchLimit, weddingDocumentFiles } from './wedding-document-files';

const bucket = 'wedding-documents-private';
const table = 'wedding_documents';
const columns = 'id, title, category, file_name, content_type, byte_size, expense_id, created_at, additional_files:wedding_document_attachments(id, file_name, content_type, byte_size, upload_order, created_at)';
export const weddingDocumentTypes = { contract: '계약서', quote: '견적서', receipt: '영수증·결제 증빙', other: '기타' };

function folder() {
  return supabase.storage.from(bucket);
}

async function loadWeddingFile(file) {
  const result = await folder().download(file.path);
  if (result.error) throw new Error('파일을 불러오지 못했습니다.');
  return result.data;
}

export async function downloadWeddingFile(file) {
  const blob = await loadWeddingFile(file);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement('a');
  link.href = url;
  link.download = file.file_name;
  window.document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function useWeddingDocuments(userId, enabled) {
  const [status, setStatus] = useState('loading');
  const [documents, setDocuments] = useState([]);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    if (!supabase || !userId) { setStatus('unavailable'); return; }
    let active = true;
    setStatus('loading');
    async function load() {
      try {
        const [member, result] = await Promise.all([
          supabase.from('planning_members').select('user_id').eq('user_id', userId).maybeSingle(),
          supabase.from(table).select(columns).order('created_at', { ascending: false }),
        ]);
        if (!active) return;
        const error = member.error ?? result.error;
        if (error) {
          setStatus(['42P01', 'PGRST200', 'PGRST205'].includes(error.code) ? 'setup' : 'error');
          return;
        }
        setDocuments(member.data ? result.data ?? [] : []);
        setStatus(member.data ? 'ready' : 'denied');
      } catch {
        if (active) setStatus('error');
      }
    }
    load();
    return () => { active = false; };
  }, [userId, enabled, reloadVersion]);

  async function saveDocument(draft, files) {
    if (status !== 'ready') throw new Error('저장소에 연결되지 않았습니다.');
    const create = !draft.id;
    if (create && !files.length) throw new Error('올릴 파일을 선택해 주세요.');
    if (files.length > weddingDocumentBatchLimit) throw new Error('한 번에 파일을 10개까지 올릴 수 있습니다.');
    for (const file of files) {
      const error = checkWeddingDocumentFile(file);
      if (error) throw new Error(error);
    }
    const id = draft.id || crypto.randomUUID();
    const fields = { title: draft.title.trim(), category: draft.category, expense_id: draft.expense_id || null };
    const uploads = files.map((file, index) => {
      const primary = create && index === 0;
      const fileId = primary ? id : crypto.randomUUID();
      return { file, path: primary ? id : `${id}/${fileId}`,
        metadata: { id: fileId, file_name: file.name.slice(0, 255), content_type: file.type, byte_size: file.size } };
    });
    for (let index = 0; index < uploads.length; index += 3) {
      const batch = uploads.slice(index, index + 3);
      const settled = await Promise.allSettled(batch.map(({ path, file }) =>
        folder().upload(path, file, { upsert: false, contentType: file.type, cacheControl: '0' })));
      if (settled.some((entry) => entry.status === 'rejected' || entry.value.error)) {
        await folder().remove(uploads.slice(0, index + batch.length).map(({ path }) => path));
        throw new Error('파일을 올리지 못했습니다. 연결 상태를 확인해 주세요.');
      }
    }
    const result = await supabase.rpc('save_wedding_document_files', {
      p_id: id, p_create: create, p_fields: fields, p_files: uploads.map(({ metadata }) => metadata),
    });
    let saved = result.data;
    if (result.error) {
      const existing = await supabase.from(table).select(columns).eq('id', id).maybeSingle();
      const savedPaths = new Set(existing.data ? weddingDocumentFiles(existing.data).map(({ path }) => path) : []);
      if (existing.data && Object.entries(fields).every(([key, value]) => existing.data[key] === value) &&
          uploads.every(({ path }) => savedPaths.has(path))) {
        saved = existing.data;
      } else {
        // Keep any files already referenced if the connection failed after the database committed.
        const unused = uploads.filter(({ path }) => !savedPaths.has(path)).map(({ path }) => path);
        if (!existing.error && unused.length) await folder().remove(unused);
        throw new Error('서류를 저장하지 못했습니다. 다시 시도해 주세요.');
      }
    }
    setDocuments((current) => create ? [saved, ...current] : current.map((item) => item.id === id ? saved : item));
  }

  async function deleteDocument(id) {
    const latest = await supabase.from(table).select(columns).eq('id', id).maybeSingle();
    if (latest.error) throw new Error('첨부 파일 목록을 확인하지 못했습니다.');
    if (latest.data) {
      const deleted = await folder().remove(weddingDocumentFiles(latest.data).map(({ path }) => path));
      if (deleted.error) throw new Error('파일을 삭제하지 못했습니다.');
      const result = await supabase.from(table).delete().eq('id', id);
      if (result.error) throw new Error('파일은 삭제됐지만 목록 정리를 완료하지 못했습니다. 다시 시도해 주세요.');
    }
    setDocuments((current) => current.filter((entry) => entry.id !== id));
  }

  return { status, documents, saveDocument, loadWeddingFile, deleteDocument, refresh: () => setReloadVersion((value) => value + 1) };
}
