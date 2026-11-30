import React, { useState } from 'react';
import { Dialog, InputAdornment, MenuItem, TextField } from '@mui/material';
import { ArrowUpRight, Pencil, Plus, ReceiptText, Search, Trash2, Undo2, X } from 'lucide-react';
import { HomeBudgetPage, money, PlanningStorage } from './planning-pages';
import { summarizeWeddingExpenses, weddingExpenseAmount, weddingExpenses, weddingLedgerExpenses, weddingLedgerItems } from './planning-model';
import { usePlanningDocument } from './use-planning-document';
import './wedding-ledger.css';

const emptyBudget = {};
const categoryNames = Object.fromEntries(weddingLedgerItems);

function today() {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function Balance({ value }) {
  if (value === null) return <span className="ledger-muted">예산 미설정</span>;
  if (value === 0) return <span>0원</span>;
  return <span data-over={value < 0}>{value < 0 && '초과 '}{money(Math.abs(value))}</span>;
}

function ExpenseForm({ entry, onCommit, onClose }) {
  const [draft, setDraft] = useState(entry);
  const [error, setError] = useState('');
  const isEditing = Boolean(entry.id);
  const set = (key) => (event) => setDraft((value) => ({ ...value, [key]: event.target.value }));

  function submit(event) {
    event.preventDefault();
    const rawAmount = String(draft.amount).replace(/,/g, '').trim();
    const amount = Number(rawAmount);
    if (!draft.title.trim() || !/^\d{1,12}$/.test(rawAmount) || amount < 1) {
      setError('결제 내역과 1원 이상의 금액을 입력해 주세요.');
      return;
    }
    onCommit({ ...draft, id: draft.id || crypto.randomUUID(), title: draft.title.trim(), amount, note: draft.note.trim() });
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="ledger-form-title">
      <form className="ledger-form" onSubmit={submit}>
        <header className="guest-dialog-head">
          <h2 id="ledger-form-title">{isEditing ? '지출 수정' : '지출 기록'}</h2>
          <button type="button" className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={17} /></button>
        </header>
        <div className="ledger-form-grid">
          <TextField className="ledger-wide" size="small" autoFocus required label="결제 내역" value={draft.title} onChange={set('title')}
            placeholder="예: 예식장 계약금" slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField select size="small" label="예산 항목" value={draft.category} onChange={set('category')}>
            {weddingLedgerItems.map(([id, label]) => <MenuItem value={id} key={id}>{label}</MenuItem>)}
          </TextField>
          <TextField size="small" type="date" required label="결제일" value={draft.date} onChange={set('date')}
            slotProps={{ inputLabel: { shrink: true } }} />
          <TextField select size="small" label="구분" value={draft.kind} onChange={set('kind')}>
            <MenuItem value="charge">결제</MenuItem><MenuItem value="refund">환불</MenuItem>
          </TextField>
          <TextField size="small" required label="금액" value={draft.amount} onChange={set('amount')}
            slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 16 }, input: { endAdornment: <InputAdornment position="end">원</InputAdornment> } }} />
          <TextField className="ledger-wide" size="small" multiline minRows={2} maxRows={5} label="메모 (선택)" value={draft.note} onChange={set('note')}
            placeholder="예: 잔금 납부일, 결제한 사람" slotProps={{ htmlInput: { maxLength: 400 } }} />
        </div>
        {error && <p className="ledger-error" role="alert">{error}</p>}
        <div className="guest-dialog-actions">
          <button type="button" className="secondary-button" onClick={onClose}>취소</button>
          <button type="submit" className="primary-button">{isEditing ? '변경 반영' : '기록 추가'}</button>
        </div>
      </form>
    </Dialog>
  );
}

function BudgetBreakdown({ summary }) {
  return (
    <div className="ledger-breakdown" aria-label="항목별 예산과 실제 지출">
      <div className="ledger-budget-row ledger-column-head" aria-hidden="true"><span>항목</span><span>계획 예산</span><span>실제 지출</span><span>남은 예산</span></div>
      {summary.categories.map(({ id, label, planned, paid, balance }) => {
        const usage = planned ? Math.max(0, Math.round(100 * paid / planned)) : 0;
        return <div className="ledger-budget-row" key={id}>
          <div className="ledger-category">
            <strong>{label}</strong>
            {planned > 0 && <progress max="100" value={Math.min(usage, 100)} data-over={balance < 0} aria-label={`${label} 예산 사용률 ${usage}%`} />}
          </div>
          <div><span className="ledger-small-label">계획 예산</span>{balance === null ? <span className="ledger-muted">미설정</span> : money(planned)}</div>
          <div><span className="ledger-small-label">실제 지출</span>{money(paid)}</div>
          <div><span className="ledger-small-label">남은 예산</span><Balance value={balance} /></div>
        </div>;
      })}
    </div>
  );
}

function WeddingLedgerPage({ document, onOpenBudget }) {
  const [editor, setEditor] = useState(null);
  const [deleted, setDeleted] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [month, setMonth] = useState('all');

  if (document.mode === 'loading') return <p role="status">결혼 가계부를 불러오는 중입니다.</p>;

  const records = weddingLedgerExpenses(document.data);
  const summary = summarizeWeddingExpenses(document.data);
  const months = [...new Set(records.map(({ date }) => date.slice(0, 7)))].sort().reverse();
  const activeMonth = months.includes(month) ? month : 'all';
  const needle = query.trim().toLocaleLowerCase('ko-KR');
  const filtered = records.filter((entry) => (filter === 'all' || entry.category === filter) &&
    (activeMonth === 'all' || entry.date.startsWith(activeMonth)) &&
    (!needle || [entry.title, entry.note, categoryNames[entry.category]].some((text) => text?.toLocaleLowerCase('ko-KR').includes(needle))))
    .sort((a, b) => b.date.localeCompare(a.date));
  const subtotal = filtered.reduce((sum, entry) => sum + weddingExpenseAmount(entry), 0);

  function updateRecords(updater) {
    document.update((current) => ({ ...current, weddingExpenses: updater(weddingExpenses(current)) }));
  }

  function addExpense() {
    setEditor({ category: filter === 'all' ? weddingLedgerItems[0][0] : filter, date: today(), title: '', amount: '', note: '', kind: 'charge' });
  }

  function commit(entry) {
    updateRecords((list) => editor.id ? list.map((current) => current.id === entry.id ? entry : current) : [entry, ...list]);
    if (!editor.id) {
      setQuery('');
      if (filter !== 'all' && filter !== entry.category) setFilter('all');
      if (activeMonth !== 'all' && !entry.date.startsWith(activeMonth)) setMonth('all');
    }
    setEditor(null);
  }

  function remove(entry) {
    updateRecords((list) => list.filter(({ id }) => id !== entry.id));
    setDeleted(entry);
  }

  function undo() {
    updateRecords((list) => list.some(({ id }) => id === deleted.id) ? list : [deleted, ...list]);
    setDeleted(null);
  }

  return (
    <section className="planning-view ledger-view" aria-label="결혼 가계부">
      <section className="ledger-summary" aria-labelledby="ledger-summary-title">
        <header className="ledger-head">
          <div><h2 id="ledger-summary-title">결혼 예산</h2><p>내 집 예산에 입력한 금액 기준</p></div>
          <button type="button" className="secondary-button" onClick={onOpenBudget}>내 집 예산 <ArrowUpRight size={16} /></button>
        </header>
        <dl className="ledger-totals">
          <div><dt>계획 예산</dt><dd>{summary.budgetCount ? money(summary.planned) : <span className="ledger-muted">미설정</span>}</dd></div>
          <div><dt>실제 지출</dt><dd>{money(summary.paid)}</dd></div>
          <div><dt>남은 예산</dt><dd><Balance value={summary.balance} /></dd></div>
        </dl>
        <BudgetBreakdown summary={summary} />
      </section>
      <section className="ledger-journal" aria-labelledby="ledger-journal-title">
        <header className="ledger-head">
          <div><h2 id="ledger-journal-title">지출 내역</h2><p>{filtered.length}건 · {money(subtotal)}</p></div>
          <button type="button" className="primary-button" onClick={addExpense}><Plus size={18} /> 지출 기록</button>
        </header>
        <PlanningStorage document={document} />
        {deleted && <div className="guest-undo"><span role="status">지출 내역을 삭제했습니다.</span>
          <button type="button" className="secondary-button" onClick={undo}><Undo2 size={15} /> 되돌리기</button>
        </div>}
        {records.length > 0 && <div className="ledger-filters">
          <label className="guest-search"><Search size={16} /><input type="search" aria-label="지출 검색" placeholder="지출 내역 검색" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <TextField select size="small" label="예산 항목" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <MenuItem value="all">전체 항목</MenuItem>
            {weddingLedgerItems.map(([id, label]) => <MenuItem value={id} key={id}>{label}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="결제월" value={activeMonth} onChange={(event) => setMonth(event.target.value)}>
            <MenuItem value="all">전체 기간</MenuItem>
            {months.map((key) => <MenuItem value={key} key={key}>{key.replace('-', '.')}</MenuItem>)}
          </TextField>
        </div>}
        {filtered.length ? <ul className="ledger-entries">
          {filtered.map((entry) => <li className="ledger-entry" key={entry.id}>
            <time dateTime={entry.date}>{entry.date.replaceAll('-', '.')}</time>
            <div className="ledger-entry-text"><strong>{entry.title}</strong><small>{categoryNames[entry.category]}</small>{entry.note && <p>{entry.note}</p>}</div>
            <div className="ledger-entry-amount" data-refund={entry.kind === 'refund'}>
              {money(weddingExpenseAmount(entry))}{entry.kind === 'refund' && <small>환불</small>}
            </div>
            <div className="guest-row-actions">
              <button type="button" className="icon-button" title="수정" aria-label={`${entry.title} 수정`} onClick={() => setEditor(entry)}><Pencil size={16} /></button>
              <button type="button" className="icon-button guest-delete" title="삭제" aria-label={`${entry.title} 삭제`} onClick={() => remove(entry)}><Trash2 size={16} /></button>
            </div>
          </li>)}
        </ul> : <div className="ledger-empty"><ReceiptText size={24} /><strong>{records.length ? '조건에 맞는 지출이 없습니다.' : '아직 기록된 지출이 없습니다.'}</strong></div>}
      </section>
      {editor && <ExpenseForm entry={editor} onCommit={commit} onClose={() => setEditor(null)} />}
    </section>
  );
}

export function BudgetPlanningPage({ page, userId, onOpenBudget, ...budgetProps }) {
  const document = usePlanningDocument('home_budget', userId, emptyBudget);
  return page === 'ledger'
    ? <WeddingLedgerPage document={document} onOpenBudget={onOpenBudget} />
    : <HomeBudgetPage {...budgetProps} document={document} userId={userId} />;
}
