import React, { useState } from 'react';
import { Dialog, MenuItem, TextField } from '@mui/material';
import { ArrowUpRight, Building2, ChevronDown, ClipboardCheck, MessageSquare, Pencil, Plus, Trash2, X } from 'lucide-react';
import { PlanningStorage } from './planning-pages';
import { checklistGroups, checklistProgress, checklistSources, checklistStates, savedLegacyChecklistItems } from './property-checklist';
import './property-checklist.css';

function PropertyDialog({ property, onClose, onSave }) {
  const [name, setName] = useState(property.name ?? '');
  const [unit, setUnit] = useState(property.unit ?? '');
  function submit(event) {
    event.preventDefault();
    if (name.trim()) onSave({ ...property, name: name.trim(), unit: unit.trim() });
  }
  return <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="checklist-property-dialog-title">
    <form className="checklist-dialog" onSubmit={submit}>
      <header className="guest-dialog-head"><h2 id="checklist-property-dialog-title">{property.id ? '아파트 정보 수정' : '아파트 추가'}</h2>
        <button type="button" className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={17} /></button>
      </header>
      <div className="checklist-dialog-fields">
        <TextField autoFocus fullWidth required size="small" label="단지명" value={name} onChange={(event) => setName(event.target.value)} slotProps={{ htmlInput: { maxLength: 90 } }} />
        <TextField fullWidth size="small" label="동·호수 또는 별칭" value={unit} onChange={(event) => setUnit(event.target.value)} slotProps={{ htmlInput: { maxLength: 70 } }} />
      </div>
      <div className="guest-dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>취소</button>
        <button type="submit" className="primary-button" disabled={!name.trim()}>{property.id ? '저장' : '추가'}</button></div>
    </form>
  </Dialog>;
}

function NoteEditor({ label, note, onSave }) {
  const [draft, setDraft] = useState(note);
  function submit(event) {
    event.preventDefault();
    if (draft.trim() !== note) onSave(draft.trim());
  }
  return <form className="checklist-note" onSubmit={submit}>
    <TextField fullWidth multiline minRows={2} maxRows={6} size="small" label={label} value={draft}
      onChange={(event) => setDraft(event.target.value)} slotProps={{ htmlInput: { maxLength: 600 } }} />
    <button type="submit" className="secondary-button" disabled={draft.trim() === note}>비고 저장</button>
  </form>;
}

function ChecklistItem({ item, entry, onChange }) {
  const [, title, description] = item;
  const status = Object.hasOwn(checklistStates, entry?.status) ? entry.status : 'todo';
  const note = entry?.note ?? '';
  return <li className="checklist-item">
    <div className="checklist-item-row">
      <div><h4><label><input type="checkbox" checked={status === 'done'} aria-label={`${title} 확인 완료`}
        onChange={(event) => onChange({ status: event.target.checked ? 'done' : 'todo' })} />{title}</label></h4><p>{description}</p></div>
      <TextField className="checklist-state" data-state={status} select size="small" value={status}
        onChange={(event) => onChange({ status: event.target.value })}
        slotProps={{ select: { SelectDisplayProps: { 'aria-label': `${title} 상태` } } }}>
        {Object.entries(checklistStates).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
      </TextField>
    </div>
    <details className="checklist-note-toggle">
      <summary data-written={Boolean(note)}><MessageSquare size={14} />{note ? '비고 있음' : '비고'}</summary>
      <NoteEditor key={note} label={`${title} 비고`} note={note} onSave={(value) => onChange({ note: value })} />
    </details>
  </li>;
}

export default function PropertyChecklistPage({ document }) {
  const [selectedId, setSelectedId] = useState(null);
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const properties = Array.isArray(document.data.propertyChecklists) ? document.data.propertyChecklists : [];
  const active = properties.find(({ id }) => id === selectedId) ?? properties[0];
  const progress = active && checklistProgress(active.entries);
  const legacyItems = savedLegacyChecklistItems(active?.entries);

  function updateProperties(updater) {
    document.update((current) => ({ ...current, propertyChecklists: updater(current.propertyChecklists ?? []) }), { automatic: true });
  }
  function saveProperty(property) {
    const entry = property.id ? property : { ...property, id: crypto.randomUUID(), entries: {} };
    updateProperties((list) => property.id ? list.map((item) => item.id === entry.id ? { ...item, name: entry.name, unit: entry.unit } : item) : [entry, ...list]);
    setSelectedId(entry.id);
    setEditor(null);
  }
  function updateEntry(itemId, patch) {
    updateProperties((list) => list.map((property) => property.id === active.id
      ? { ...property, entries: { ...property.entries, [itemId]: { ...property.entries?.[itemId], ...patch } } } : property));
  }
  function renderItems(items) {
    return <ul>{items.map((item) => <ChecklistItem key={item[0]} item={item} entry={active.entries?.[item[0]]}
      onChange={(patch) => updateEntry(item[0], patch)} />)}</ul>;
  }

  if (document.mode === 'loading') return <p role="status">매수 체크리스트를 불러오는 중입니다.</p>;

  return <section className="planning-view property-checklist" aria-label="매수 체크리스트">
    <header className="checklist-toolbar">
      <div><h2>아파트별 확인 기록</h2><p>{properties.length}곳</p></div>
      <button type="button" className="primary-button" onClick={() => setEditor({})}><Plus size={18} /> 아파트 추가</button>
    </header>
    <PlanningStorage document={document} automatic />
    {active ? <div className="checklist-layout">
      <aside className="checklist-properties" aria-label="아파트 목록">
        <TextField className="checklist-mobile-property" select fullWidth size="small" label="아파트 선택" value={active.id} onChange={(event) => setSelectedId(event.target.value)}>
          {properties.map(({ id, name, unit }) => <MenuItem key={id} value={id}>{unit ? `${name} · ${unit}` : name}</MenuItem>)}
        </TextField>
        <ul>{properties.map((property) => {
          const count = checklistProgress(property.entries);
          return <li key={property.id}><button type="button" aria-current={property.id === active.id ? 'true' : undefined} onClick={() => setSelectedId(property.id)}>
            <Building2 size={17} /><span><strong>{property.name}</strong><small>{property.unit || `${count.resolved}/${count.total} 처리`}</small></span>
          </button></li>;
        })}</ul>
      </aside>
      <div className="checklist-content" key={active.id}>
        <header className="checklist-active">
          <div><h3>{active.name}</h3>{active.unit && <p>{active.unit}</p>}</div>
          <div className="guest-row-actions">
            <button type="button" className="icon-button" title="정보 수정" aria-label="아파트 정보 수정" onClick={() => setEditor(active)}><Pencil size={17} /></button>
            <button type="button" className="icon-button guest-delete" title="삭제" aria-label="아파트 기록 삭제" onClick={() => setDeleting(active)}><Trash2 size={17} /></button>
          </div>
        </header>
        <div className="checklist-progress">
          <div><strong>{progress.resolved}/{progress.total} 처리</strong><span>확인 완료 {progress.done} · 해당 없음 {progress.na} · 추가 확인 {progress.followup}</span></div>
          <progress max={progress.total} value={progress.resolved} aria-label="체크리스트 처리 진행률" />
        </div>
        {legacyItems.length > 0 && <details className="checklist-group">
          <summary><h3>기존 통합 기록</h3><span>{legacyItems.length}개<ChevronDown size={17} /></span></summary>
          {renderItems(legacyItems)}
        </details>}
        {checklistGroups.map((group, index) => {
          const counts = checklistProgress(active.entries, [group]);
          return <details key={group.id} className="checklist-group" open={index === 0 ? true : undefined}>
            <summary><h3>{group.title}</h3><span>{group.critical && <b>우선 확인</b>}{counts.resolved}/{counts.total}<ChevronDown size={17} /></span></summary>
            {renderItems(group.items)}
          </details>;
        })}
        <footer className="checklist-sources"><strong>공식 확인 자료</strong>{checklistSources.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={13} /></a>)}</footer>
      </div>
    </div> : <div className="checklist-empty"><ClipboardCheck size={26} /><strong>아직 등록한 아파트가 없어요.</strong></div>}
    {editor && <PropertyDialog property={editor} onClose={() => setEditor(null)} onSave={saveProperty} />}
    {deleting && <Dialog open onClose={() => setDeleting(null)} fullWidth maxWidth="xs" aria-labelledby="checklist-delete-title">
      <div className="checklist-dialog"><header className="guest-dialog-head"><h2 id="checklist-delete-title">아파트 기록 삭제</h2></header>
        <p><strong>{deleting.name}</strong>의 체크 상태와 비고를 삭제할까요?</p>
        <div className="guest-dialog-actions"><button type="button" autoFocus className="secondary-button" onClick={() => setDeleting(null)}>취소</button>
          <button type="button" className="primary-button" onClick={() => { updateProperties((list) => list.filter(({ id }) => id !== deleting.id)); setDeleting(null); }}>삭제</button></div>
      </div>
    </Dialog>}
  </section>;
}
