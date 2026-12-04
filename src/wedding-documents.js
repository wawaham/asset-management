import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const bucket = 'wedding-documents-private';
const table = 'wedding_documents';
const columns = 'id, title, category, file_name, content_type, byte_size, expense_id, created_at';
export const weddingDocumentTypes = { contract: '계약서', quote: '견적서', receipt: '영수증·결제 증빙', other: '기타' };
export const weddingDocumentMimeTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const weddingDocumentMaxBytes = 6 * 1024 * 1024;

export function checkWeddingDocumentFile(file) {
  if (!file || file.size <= 0) return '업로드할 파일을 선택해 주세요.';
  if (!weddingDocumentMimeTypes.includes(file.type)) return 'PDF, JPG, PNG, WebP 파일만 올릴 수 있습니다.';
  if (file.size > weddingDocumentMaxBytes) return '파일은 6MB 이하여야 합니다.';
  return '';
}

function folder() {
  return supabase.storage.from(bucket);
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
          setStatus(['42P01', 'PGRST205'].includes(error.code) ? 'setup' : 'error');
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

  async function saveDocument(draft, file) {
    if (status !== 'ready') throw new Error('저장소에 연결되지 않았습니다.');
    const fields = { title: draft.title.trim(), category: draft.category, expense_id: draft.expense_id || null };
    if (draft.id) {
      const result = await supabase.from(table).update(fields).eq('id', draft.id).select(columns).single();
      if (result.error) throw new Error('서류 정보를 저장하지 못했습니다.');
      setDocuments((current) => current.map((item) => item.id === draft.id ? result.data : item));
      return;
    }

    const fileError = checkWeddingDocumentFile(file);
    if (fileError) throw new Error(fileError);
    const id = crypto.randomUUID();
    const uploaded = await folder().upload(id, file, { upsert: false, contentType: file.type, cacheControl: '0' });
    if (uploaded.error) throw new Error('파일을 올리지 못했습니다. 연결 상태를 확인해 주세요.');
    const result = await supabase.from(table).insert({ ...fields, id, file_name: file.name.slice(0, 255), content_type: file.type, byte_size: file.size })
      .select(columns).single();
    if (result.error) {
      const existing = await supabase.from(table).select(columns).eq('id', id).maybeSingle();
      if (existing.data) {
        setDocuments((current) => [existing.data, ...current]);
        return;
      }
      // Do not remove a file if the server could have committed its metadata.
      if (!existing.error) await folder().remove([id]);
      throw new Error('서류 목록에 등록하지 못했습니다. 다시 시도해 주세요.');
    }
    setDocuments((current) => [result.data, ...current]);
  }

  async function downloadDocument(entry) {
    const result = await folder().download(entry.id);
    if (result.error) throw new Error('파일을 내려받지 못했습니다.');
    const url = URL.createObjectURL(result.data);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = entry.file_name;
    window.document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function deleteDocument(id) {
    const deleted = await folder().remove([id]);
    if (deleted.error) throw new Error('파일을 삭제하지 못했습니다.');
    const result = await supabase.from(table).delete().eq('id', id);
    if (result.error) throw new Error('파일은 삭제됐지만 목록 정리를 완료하지 못했습니다. 다시 시도해 주세요.');
    setDocuments((current) => current.filter((entry) => entry.id !== id));
  }

  return { status, documents, saveDocument, downloadDocument, deleteDocument, refresh: () => setReloadVersion((value) => value + 1) };
}
