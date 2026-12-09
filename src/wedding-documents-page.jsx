import React, { useEffect, useRef, useState } from 'react';
import { Dialog, MenuItem, TextField } from '@mui/material';
import { Download, FileText, Lock, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { money } from './planning-pages';
import { addWeddingFiles, weddingDocumentFiles, weddingDocumentMimeTypes, weddingFileKey } from './wedding-document-files';
import WeddingDocumentPreview from './wedding-document-preview';
import './wedding-documents.css';

const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium' });

function DocumentForm({ entry, expenses, documentLabel, categories, linkLabel, onSave, onClose }) {
  const [draft, setDraft] = useState(() => ({ title: '', category: Object.keys(categories)[0], expense_id: '', ...entry }));
  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dragDepth = useRef(0);
  const existingFiles = entry.id ? weddingDocumentFiles(entry) : [];
  const set = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  function queueFiles(selected) {
    if (busy || !selected.length) return;
    const result = addWeddingFiles(files, selected);
    setFiles(result.files);
    setError(result.warning);
    if (!draft.title && result.files.length) set('title', result.files[0].name.replace(/\.[^.]+$/, '').slice(0, 120));
  }

  function containsFiles(event) {
    return event.dataTransfer.types.includes('Files');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !draft.title.trim() || (!draft.id && !files.length)) return;
    setBusy(true);
    setError('');
    try { await onSave(draft, files); onClose(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="wedding-doc-form-title">
    <form className="wedding-doc-form" onSubmit={submit}
      onDragOver={(event) => { if (containsFiles(event)) event.preventDefault(); }}
      onDrop={(event) => { if (event.dataTransfer.files.length) event.preventDefault(); }}>
      <header className="guest-dialog-head"><h2 id="wedding-doc-form-title">{draft.id ? '서류 정보 수정' : `${documentLabel} 올리기`}</h2>
        <button type="button" className="icon-button" aria-label="닫기" onClick={onClose} disabled={busy}><X size={17} /></button>
      </header>
      <div className="wedding-doc-form-fields">
        <label className="wedding-doc-file-picker" data-dragging={dragging} data-busy={busy}
          onDragEnter={(event) => {
            if (!containsFiles(event)) return;
            event.preventDefault();
            dragDepth.current += 1;
            if (!busy) setDragging(true);
          }}
          onDragOver={(event) => {
            if (!containsFiles(event)) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
          }}
          onDragLeave={() => {
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (dragDepth.current === 0) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            dragDepth.current = 0;
            setDragging(false);
            queueFiles([...event.dataTransfer.files]);
          }}>
          <Upload size={20} /><span><strong>{draft.id ? '파일 추가' : '파일 선택 또는 끌어다 놓기'}</strong><small>PDF, JPG, PNG, WebP · 파일당 6MB · 한 번에 최대 10개</small></span>
          <input className="sr-only" aria-label="서류 파일" type="file" multiple accept={weddingDocumentMimeTypes.join(',')} disabled={busy}
            onChange={(event) => {
              queueFiles([...event.target.files]);
              event.target.value = '';
            }} />
        </label>
        {(existingFiles.length > 0 || files.length > 0) && <ul className="wedding-upload-list" aria-label="첨부 파일 목록">
          {existingFiles.map(({ id, file_name }) => <li key={id}><FileText size={15} /><span>{file_name}</span><small>저장됨</small></li>)}
          {files.map((file) => {
            const key = weddingFileKey(file);
            return <li key={key}><FileText size={15} /><span>{file.name}</span>
              <button className="icon-button" type="button" aria-label={`${file.name} 선택 제거`} disabled={busy}
                onClick={() => setFiles((current) => current.filter((item) => weddingFileKey(item) !== key))}><X size={16} /></button></li>;
          })}
        </ul>}
        <TextField fullWidth required size="small" label="서류 이름" value={draft.title} onChange={(event) => set('title', event.target.value)} disabled={busy}
          slotProps={{ htmlInput: { maxLength: 120 } }} />
        <TextField select size="small" label="분류" value={draft.category} onChange={(event) => set('category', event.target.value)} disabled={busy}>
          {Object.entries(categories).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label={`관련 ${linkLabel}`} value={draft.expense_id ?? ''} onChange={(event) => set('expense_id', event.target.value)} disabled={busy}>
          <MenuItem value="">연결 없음</MenuItem>
          {draft.expense_id && !expenses.some(({ id }) => id === draft.expense_id) && <MenuItem value={draft.expense_id}>삭제된 {linkLabel}</MenuItem>}
          {expenses.map(({ id, title, date, amount }) => <MenuItem key={id} value={id}>{date} · {title} · {money(amount)}</MenuItem>)}
        </TextField>
      </div>
      {error && <p className="wedding-doc-error" role="alert">{error}</p>}
      <div className="guest-dialog-actions">
        <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>취소</button>
        <button type="submit" className="primary-button" disabled={busy || !draft.title.trim() || (!draft.id && !files.length)}>{busy ? '저장 중' : draft.id ? '저장' : '업로드'}</button>
      </div>
    </form>
  </Dialog>;
}

function DocumentPasswordDialog({ action, onConfirm, onClose }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);

  useEffect(() => { if (error && !pending) input.current?.focus(); }, [error, pending]);

  async function submit(event) {
    event.preventDefault();
    if (pending || !input.current?.value) return;
    const password = input.current.value;
    input.current.value = '';
    setPending(true);
    setError('');
    try { await onConfirm(password); }
    catch (err) {
      setError(err.message);
      setPending(false);
    }
  }

  return <Dialog open fullWidth maxWidth="xs" onClose={pending ? undefined : onClose}
    aria-labelledby="document-password-title" aria-describedby="document-password-info">
    <form className="wedding-doc-form" onSubmit={submit}>
      <header className="guest-dialog-head"><h2 id="document-password-title">비밀번호 확인</h2>
        <button type="button" className="icon-button" aria-label="닫기" disabled={pending} onClick={onClose}><X size={17} /></button>
      </header>
      <p id="document-password-info">{action === 'download' ? '서류를 내려받으려면' : '서류를 미리 보려면'} 현재 로그인한 계정의 비밀번호를 입력해 주세요.</p>
      <TextField inputRef={input} type="password" required autoFocus fullWidth size="small" label="계정 비밀번호"
        autoComplete="off" disabled={pending} error={Boolean(error)} />
      {error && <p className="wedding-doc-error" role="alert">{error}</p>}
      <div className="guest-dialog-actions">
        <button type="button" className="secondary-button" disabled={pending} onClick={onClose}>취소</button>
        <button type="submit" className="primary-button" disabled={pending}>{pending ? '확인 중' : '확인'}</button>
      </div>
    </form>
  </Dialog>;
}

export default function PrivateDocumentsPage({ store, expenses, initialExpenseId, documentLabel, categories, linkLabel, userEmail }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [expenseId, setExpenseId] = useState(initialExpenseId || '');
  const [editor, setEditor] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const [previewing, setPreviewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState(null);
  const mounted = useRef(false);
  const ready = store.status === 'ready';
  const expenseById = new Map(expenses.map((entry) => [entry.id, entry]));
  const search = query.trim().toLocaleLowerCase('ko-KR');
  const filtered = store.documents.filter((entry) => (category === 'all' || category === entry.category) &&
    (!expenseId || expenseId === entry.expense_id) && (!search || [entry.title, ...weddingDocumentFiles(entry).map((file) => file.file_name)]
      .some((name) => name.toLocaleLowerCase('ko-KR').includes(search))));
  const statuses = {
    loading: '서류를 불러오는 중입니다.', unavailable: '계정 연결이 필요한 저장소입니다.', denied: '이 계정은 공유 서류에 접근할 수 없습니다.',
    setup: '비공개 서류 저장소가 아직 설정되지 않았습니다.', error: '서류를 불러오지 못했습니다.',
  };

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!previewing) return undefined;
    const { access } = previewing;
    const timer = window.setTimeout(() => {
      setPreviewing(null);
      setMessage({ text: '미리보기가 잠겼습니다. 다시 열 때 비밀번호를 확인해 주세요.' });
    }, Math.max(0, access.expiresAt - Date.now()));
    return () => { window.clearTimeout(timer); void access.release(); };
  }, [previewing]);

  async function verifyAccess(password) {
    const { entry, action: intention } = challenge;
    const access = await store.unlock(entry.id, userEmail, password);
    if (!mounted.current) { void access.release(); return; }
    if (intention === 'preview') {
      setChallenge(null);
      setPreviewing({ entry, access });
    } else {
      try {
        await access.downloadFile(weddingDocumentFiles(entry)[0]);
        setChallenge(null);
      } finally {
        void access.release();
      }
    }
  }

  async function action(entry, run, success) {
    setMessage(null);
    setBusyId(entry.id);
    try { await run(entry); if (success) setMessage({ text: success }); }
    catch (error) { setMessage({ text: error.message, error: true }); }
    finally { setBusyId(null); }
  }

  return <section className="planning-view wedding-documents" aria-label={documentLabel}>
    <header className="wedding-doc-toolbar">
      <div><h2>{documentLabel}함</h2><p><Lock size={14} /> 인웅 · 운정 비공개{ready && ` · ${store.documents.length}개`}</p></div>
      <button type="button" className="primary-button" disabled={!ready} onClick={() => setEditor({ expense_id: expenseById.has(expenseId) ? expenseId : '' })}><Plus size={17} /> 서류 올리기</button>
    </header>
    {message && <p className={message.error ? 'wedding-doc-error' : 'wedding-doc-message'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    {!ready ? <div className="wedding-doc-empty" role="status"><Lock size={24} /><strong>{statuses[store.status]}</strong>
      {['setup', 'error'].includes(store.status) && <button type="button" className="secondary-button" onClick={store.refresh}>다시 확인</button>}
    </div> : <>
      <div className="wedding-doc-filters">
        <label className="guest-search"><Search size={16} /><input type="search" aria-label="서류 검색" placeholder="서류 이름 검색" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <TextField select size="small" label="분류" value={category} onChange={(event) => setCategory(event.target.value)}>
          <MenuItem value="all">전체 분류</MenuItem>{Object.entries(categories).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
        </TextField>
        {expenseId && <button type="button" className="secondary-button wedding-doc-filter-chip" onClick={() => setExpenseId('')}>{expenseById.get(expenseId)?.title ?? `연결된 ${linkLabel}`} <X size={14} /></button>}
      </div>
      {filtered.length ? <ul className="wedding-doc-list">
        {filtered.map((entry) => {
          const files = weddingDocumentFiles(entry);
          return <li key={entry.id}>
          <button type="button" className="wedding-doc-open" title="미리보기" aria-label={`${entry.title} 미리보기`} onClick={() => setChallenge({ entry, action: 'preview' })}>
            <FileText size={21} className="wedding-doc-file-icon" />
            <span className="wedding-doc-name"><strong>{entry.title}</strong><small>{files.length > 1 ? `첨부 파일 ${files.length}개` : entry.file_name}</small>
              {entry.expense_id && <small>{expenseById.get(entry.expense_id)?.title ?? `삭제된 ${linkLabel}`}</small>}</span>
          </button>
          <div className="wedding-doc-meta"><span>{categories[entry.category]}</span><small>{dateFormat.format(new Date(entry.created_at))}</small></div>
          <div className="guest-row-actions">
            {files.length === 1 && <button type="button" className="icon-button" title="다운로드" aria-label={`${entry.title} 다운로드`} disabled={busyId !== null}
              onClick={() => setChallenge({ entry, action: 'download' })}><Download size={17} /></button>}
            <button type="button" className="icon-button" title="수정" aria-label={`${entry.title} 수정`} onClick={() => setEditor(entry)}><Pencil size={16} /></button>
            <button type="button" className="icon-button guest-delete" title="삭제" aria-label={`${entry.title} 삭제`} onClick={() => setDeleting(entry)}><Trash2 size={16} /></button>
          </div>
          </li>;
        })}
      </ul> : <div className="wedding-doc-empty"><FileText size={26} /><strong>{store.documents.length ? '조건에 맞는 서류가 없습니다.' : '아직 올린 서류가 없습니다.'}</strong></div>}
    </>}
    {challenge && <DocumentPasswordDialog action={challenge.action} onConfirm={verifyAccess} onClose={() => setChallenge(null)} />}
    {previewing && <WeddingDocumentPreview entry={previewing.entry} loadFile={previewing.access.loadFile}
      downloadFile={previewing.access.downloadFile} onClose={() => setPreviewing(null)} />}
    {editor && <DocumentForm entry={editor} expenses={expenses} documentLabel={documentLabel} categories={categories} linkLabel={linkLabel} onClose={() => setEditor(null)} onSave={async (draft, files) => {
      await store.saveDocument(draft, files);
      setMessage({ text: draft.id ? '서류 정보를 저장했습니다.' : '서류를 올렸습니다.' });
    }} />}
    {deleting && <Dialog open onClose={busyId ? undefined : () => setDeleting(null)} maxWidth="xs" fullWidth aria-labelledby="wedding-doc-delete-title">
      <div className="wedding-doc-form"><header className="guest-dialog-head"><h2 id="wedding-doc-delete-title">{documentLabel} 삭제</h2></header>
        <p><strong>{deleting.title}</strong>에 첨부된 파일을 모두 삭제할까요? 연결된 {linkLabel} 기록은 유지됩니다.</p>
        <div className="guest-dialog-actions"><button type="button" autoFocus className="secondary-button" disabled={busyId !== null} onClick={() => setDeleting(null)}>취소</button>
          <button type="button" className="primary-button" disabled={busyId !== null} onClick={() => action(deleting, async ({ id }) => {
            try { await store.deleteDocument(id); } finally { setDeleting(null); }
          }, '서류를 삭제했습니다.')}>{busyId ? '삭제 중' : '삭제'}</button></div>
      </div>
    </Dialog>}
  </section>;
}
