import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { previewPlanningImport } from './planning-import';

const privateTable = 'planning_documents';
const sharedTable = 'shared_planning_documents';
const emptyChoices = {};

function readCache(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.data && typeof saved.data === 'object') return saved;
  } catch { /* The server can still be used when browser storage is unavailable. */ }
  return null;
}

export function usePlanningDocument(kind, userId, initialData, { readOnly = false } = {}) {
  const personalKey = `asset-planning:${userId || 'local'}:${kind}`;
  const sharedKey = `asset-planning-shared:${userId}:${kind}`;
  const [scope, setScope] = useState(() => readCache(sharedKey) ? 'shared' : 'private');
  const scopeRef = useRef(scope);
  const storageKey = scope === 'shared' ? sharedKey : personalKey;
  const [record, setRecord] = useState(() => readCache(storageKey) || { data: initialData, revision: null, dirty: false });
  const [mode, setMode] = useState(userId && supabase ? 'loading' : 'local');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [message, setMessage] = useState('');
  const [conflict, setConflict] = useState(false);
  const [localError, setLocalError] = useState(false);
  const [budgetChoices, setBudgetChoices] = useState(emptyChoices);
  const [previousDraft, setPreviousDraft] = useState(() => {
    const cached = readCache(personalKey);
    return cached?.dirty ? cached.data : null;
  });

  useEffect(() => {
    if (!userId || !supabase) return;
    let active = true;
    let loadSequence = 0;
    async function load() {
      if (savingRef.current) return;
      const request = ++loadSequence;
      function applyRecord(nextScope, nextRecord) {
        const sameScope = scopeRef.current === nextScope;
        scopeRef.current = nextScope;
        setScope(nextScope);
        setRecord((current) => sameScope && current.dirty ? current : nextRecord);
      }
      try {
        const { data: shared, error: sharedError } = await supabase.from(sharedTable)
          .select('data, revision, budget_choices').eq('kind', kind).maybeSingle();
        if (sharedError && !['42P01', 'PGRST205'].includes(sharedError.code)) throw sharedError;
        if (!active || request !== loadSequence || savingRef.current) return;
        if (shared) {
          const draft = readCache(sharedKey);
          const personal = readCache(personalKey);
          setPreviousDraft(personal?.dirty ? personal.data : null);
          applyRecord('shared', draft?.dirty ? draft : { data: shared.data, revision: shared.revision, dirty: false });
          setBudgetChoices(shared.budget_choices || emptyChoices);
          setMode('cloud');
          return;
        }

        const { data, error } = await supabase.from(privateTable).select('data, revision')
          .eq('user_id', userId).eq('kind', kind).maybeSingle();
        if (!active || request !== loadSequence || savingRef.current) return;
        if (error && !['42P01', 'PGRST205'].includes(error.code)) throw error;
        const cached = readCache(personalKey);
        setBudgetChoices(emptyChoices);
        if (error) {
          applyRecord('private', cached || { data: initialData, revision: null, dirty: false });
          setMode('local');
          return;
        }
        const nextRecord = cached?.dirty || (!data && cached)
          ? cached : { data: data?.data || initialData, revision: data?.revision ?? null, dirty: false };
        applyRecord('private', nextRecord);
        setMode('cloud');
      } catch {
        if (active && request === loadSequence && !savingRef.current) setMode('offline');
      }
    }
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') load();
    }
    load();
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [kind, userId, personalKey, sharedKey, initialData]);

  useEffect(() => {
    if (readOnly || mode === 'loading') return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(record));
      setLocalError(false);
    } catch {
      setLocalError(true);
    }
  }, [record, storageKey, readOnly, mode]);

  function update(updater) {
    setMessage('');
    setRecord((current) => ({ ...current, data: updater(current.data), dirty: true }));
  }

  async function save() {
    if (mode !== 'cloud' || savingRef.current || !record.dirty) return;
    savingRef.current = true;
    setSaving(true);
    setMessage('');
    try {
      const payload = { data: record.data, revision: (record.revision ?? 0) + 1 };
      const query = supabase.from(scope === 'shared' ? sharedTable : privateTable);
      let write;
      if (scope === 'shared') write = query.update(payload).eq('kind', kind).eq('revision', record.revision);
      else if (record.revision === null) write = query.insert({ user_id: userId, kind, ...payload });
      else write = query.update(payload).eq('user_id', userId).eq('kind', kind).eq('revision', record.revision);
      const { data, error } = await write.select('revision').maybeSingle();
      if (error && error.code !== '23505') throw error;
      if (!data) {
        setConflict(true);
        setMessage('다른 기기에서 저장한 내용이 있어 덮어쓰지 않았습니다. 현재 수정본은 이 브라우저에 남아 있습니다.');
        return;
      }
      setRecord((current) => ({ ...current, revision: data.revision, dirty: current.data !== record.data }));
      setMessage(scope === 'shared' ? '공유 기록에 저장했습니다.' : '계정에 저장했습니다.');
    } catch {
      setMessage('서버에 저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function reloadSaved() {
    if (savingRef.current || !window.confirm('이 화면의 수정본을 버리고 서버에 저장된 기록을 불러올까요?')) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const query = supabase.from(scope === 'shared' ? sharedTable : privateTable).select('data, revision').eq('kind', kind);
      const { data, error } = await (scope === 'shared' ? query : query.eq('user_id', userId)).single();
      if (error) throw error;
      setRecord({ ...data, dirty: false });
      setConflict(false);
      setMessage('서버 기록을 불러왔습니다.');
    } catch {
      setMessage('서버 기록을 다시 불러오지 못했습니다.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const legacyDraft = mode === 'cloud' && scope === 'shared' ? previousDraft : null;
  const importPreview = legacyDraft && !readOnly ? previewPlanningImport(kind, record.data, legacyDraft, budgetChoices) : null;
  function importDraft() {
    if (!importPreview?.additions) return;
    update((current) => previewPlanningImport(kind, current, legacyDraft, budgetChoices).data);
  }

  return { data: record.data, dirty: record.dirty, mode, scope, saving, message, conflict, localError, update, save, reloadSaved, budgetChoices, legacyDraft, importPreview, importDraft };
}
