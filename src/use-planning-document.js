import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { previewPlanningImport } from './planning-import';

const privateTable = 'planning_documents';
const sharedTable = 'shared_planning_documents';
const emptyChoices = {};
const noAutomaticFields = [];
const pendingWrites = new Map();

function pickFields(data, fields) {
  return Object.fromEntries(fields.filter((key) => Object.hasOwn(data, key)).map((key) => [key, data[key]]));
}

function omitFields(data, fields) {
  return Object.fromEntries(Object.entries(data).filter(([key]) => !fields.includes(key)));
}

function sameData(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => Object.hasOwn(right, key) && sameData(left[key], right[key]));
}

function readCache(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.data && typeof saved.data === 'object') return saved;
  } catch { /* The server can still be used when browser storage is unavailable. */ }
  return null;
}

export function usePlanningDocument(kind, userId, initialData, { readOnly = false, automaticFields = noAutomaticFields } = {}) {
  const personalKey = `asset-planning:${userId || 'local'}:${kind}`;
  const sharedKey = `asset-planning-shared:${userId}:${kind}`;
  const [scope, setScope] = useState(() => readCache(sharedKey) ? 'shared' : 'private');
  const scopeRef = useRef(scope);
  const storageKey = scope === 'shared' ? sharedKey : personalKey;
  const [record, setRecord] = useState(() => readCache(storageKey) || { data: initialData, revision: null, dirty: false });
  const [mode, setMode] = useState(userId && supabase ? 'loading' : 'local');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const serverRecord = useRef(null);
  const [autoSaveFailed, setAutoSaveFailed] = useState(false);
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
    let firstLoad = true;
    async function load() {
      if (savingRef.current) return;
      const request = ++loadSequence;
      function applyRecord(nextScope, nextRecord, remote) {
        const sameScope = scopeRef.current === nextScope;
        scopeRef.current = nextScope;
        serverRecord.current = remote;
        setScope(nextScope);
        const preferCurrent = !firstLoad && sameScope;
        firstLoad = false;
        setRecord((current) => preferCurrent && current.dirty ? current : nextRecord);
      }
      try {
        const pending = pendingWrites.get(sharedKey) ?? pendingWrites.get(personalKey);
        if (pending) await pending;
        if (!active || request !== loadSequence || savingRef.current) return;
        const { data: shared, error: sharedError } = await supabase.from(sharedTable)
          .select('data, revision, budget_choices').eq('kind', kind).maybeSingle();
        if (sharedError && !['42P01', 'PGRST205'].includes(sharedError.code)) throw sharedError;
        if (!active || request !== loadSequence || savingRef.current) return;
        if (shared) {
          const draft = readCache(sharedKey);
          const personal = readCache(personalKey);
          setPreviousDraft(personal?.dirty ? personal.data : null);
          applyRecord('shared', draft?.dirty ? draft : { data: shared.data, revision: shared.revision, dirty: false }, shared);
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
          applyRecord('private', cached || { data: initialData, revision: null, dirty: false }, null);
          setMode('local');
          return;
        }
        const nextRecord = cached?.dirty || (!data && cached)
          ? cached : { data: data?.data || initialData, revision: data?.revision ?? null, dirty: false };
        applyRecord('private', nextRecord, data ?? { data: initialData, revision: null });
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
    window.addEventListener('online', load);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('online', load);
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

  function update(updater, { automatic = false } = {}) {
    setMessage('');
    if (automatic) setAutoSaveFailed(false);
    setRecord((current) => ({ ...current, data: updater(current.data), dirty: true, autoPending: automatic || current.autoPending }));
  }

  function markConflict() {
    setConflict(true);
    setMessage('다른 기기에서 저장한 내용이 있어 덮어쓰지 않았습니다. 현재 수정본은 이 브라우저에 남아 있습니다.');
  }

  async function save({ automatic = false } = {}) {
    if (mode !== 'cloud' || savingRef.current || !record.dirty || conflict) return;
    const base = serverRecord.current;
    if (automaticFields.length && base?.revision !== record.revision) {
      markConflict();
      return;
    }
    const writtenData = automatic ? { ...base.data, ...pickFields(record.data, automaticFields) }
      : { ...omitFields(record.data, automaticFields), ...pickFields(base?.data ?? {}, automaticFields) };
    savingRef.current = true;
    setSaving(true);
    setMessage('');
    const settled = (async () => {
      try {
        const payload = { data: writtenData, revision: (record.revision ?? 0) + 1 };
        const query = supabase.from(scope === 'shared' ? sharedTable : privateTable);
        let write;
        if (scope === 'shared') write = query.update(payload).eq('kind', kind).eq('revision', record.revision);
        else if (record.revision === null) write = query.insert({ user_id: userId, kind, ...payload });
        else write = query.update(payload).eq('user_id', userId).eq('kind', kind).eq('revision', record.revision);
        const { data, error } = await write.select('revision').maybeSingle();
        if (error && error.code !== '23505') throw error;
        if (!data) {
          markConflict();
          return;
        }
        serverRecord.current = { data: writtenData, revision: data.revision };
        function acknowledge(current) {
          return {
            ...current, revision: data.revision,
            dirty: !sameData(current.data, writtenData),
            autoPending: current.autoPending && automaticFields.some((key) => !sameData(current.data[key], writtenData[key])),
          };
        }
        // A tab change can unmount this hook before the write completes.
        const cached = readCache(storageKey);
        if (cached?.revision === record.revision) {
          try { localStorage.setItem(storageKey, JSON.stringify(acknowledge(cached))); } catch { /* The server write succeeded. */ }
        }
        setRecord(acknowledge);
        setMessage(scope === 'shared' ? '공유 기록에 저장했습니다.' : '계정에 저장했습니다.');
      } catch {
        if (automatic) setAutoSaveFailed(true);
        setMessage('서버에 저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.');
      } finally {
        pendingWrites.delete(storageKey);
        savingRef.current = false;
        setSaving(false);
      }
    })();
    pendingWrites.set(storageKey, settled);
    await settled;
  }

  async function reloadSaved() {
    const draftLabel = kind === 'home_budget' ? '아직 저장하지 않은 내 집 예산과 결혼 가계부 수정본' : '아직 저장하지 않은 명단 수정본';
    if (savingRef.current || !window.confirm(`${draftLabel}을 버리고 서버에 저장된 기록을 불러올까요?`)) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const query = supabase.from(scope === 'shared' ? sharedTable : privateTable).select('data, revision').eq('kind', kind);
      const { data, error } = await (scope === 'shared' ? query : query.eq('user_id', userId)).single();
      if (error) throw error;
      serverRecord.current = data;
      setRecord({ ...data, dirty: false });
      setAutoSaveFailed(false);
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
  function previewManualImport(current) {
    return previewPlanningImport(kind, current, omitFields(legacyDraft, automaticFields), budgetChoices);
  }
  const importPreview = legacyDraft && !readOnly ? previewManualImport(record.data) : null;
  function previewAutomaticImport(current) {
    return previewPlanningImport(kind, pickFields(current, automaticFields), pickFields(legacyDraft, automaticFields), emptyChoices);
  }
  const automaticImportPreview = legacyDraft && automaticFields.length && !readOnly ? previewAutomaticImport(record.data) : null;
  function importDraft({ automatic = false } = {}) {
    const preview = automatic ? automaticImportPreview : importPreview;
    if (!preview?.additions) return;
    update((current) => automatic
      ? { ...current, ...previewAutomaticImport(current).data }
      : previewManualImport(current).data, { automatic });
  }

  useEffect(() => {
    if (!readOnly && automaticFields.length && record.autoPending && mode === 'cloud' && !saving && !conflict && !autoSaveFailed) {
      save({ automatic: true });
    }
  }, [readOnly, automaticFields, record, mode, saving, conflict, autoSaveFailed]);

  const automaticDirty = automaticFields.length > 0 && record.dirty && (record.autoPending || automaticFields.some((key) => !sameData(record.data[key], serverRecord.current?.data[key])));
  const manualDirty = record.dirty && (!automaticFields.length || !sameData(omitFields(record.data, automaticFields), omitFields(serverRecord.current?.data ?? {}, automaticFields)));
  return { data: record.data, savedData: serverRecord.current?.data ?? record.data, dirty: manualDirty, mode, scope, saving, message, conflict, localError, automaticDirty, autoPending: record.autoPending, autoSaveFailed, update, save, reloadSaved, budgetChoices, legacyDraft, importPreview, automaticImportPreview, importDraft };
}
