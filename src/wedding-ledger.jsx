import React, { lazy, Suspense, useState } from 'react';
import { MenuItem, TextField } from '@mui/material';
import { ChevronDown, Paperclip, Pencil, Plus, ReceiptText, Search, SlidersHorizontal, Trash2, Undo2 } from 'lucide-react';
import { HomeBudgetPage, money, PlanningStorage } from './planning-pages';
import { homePurchasePayments, homePurchaseStages, summarizeGuestGifts, summarizeWeddingExpenses, summarizeWeddingGiftAllocations, weddingExpenseAmount, weddingExpenses, weddingLedgerExpenses, weddingLedgerItems } from './planning-model';
import { usePlanningDocument } from './use-planning-document';
import { homeDocumentTypes, usePrivateDocuments, weddingDocumentTypes } from './wedding-documents';
import './wedding-ledger.css';

const emptyBudget = {};
const emptyGuestList = { guests: [] };
const automaticPlanningFields = ['weddingExpenses', 'weddingLedgerBudget', 'weddingGiftAllocations', 'propertyChecklists', 'homePurchasePayments'];
const categoryNames = Object.fromEntries(weddingLedgerItems);
const alwaysVisibleCategories = new Set(['venue', 'studio', 'weddingExtra']);
const ExpenseForm = lazy(() => import('./wedding-expense-form'));
const WeddingBudgetForm = lazy(() => import('./wedding-budget-form'));
const PropertyChecklistPage = lazy(() => import('./property-checklist-page'));
const PrivateDocumentsPage = lazy(() => import('./wedding-documents-page'));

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

function BudgetRow({ category: { label, cash, gift, planned, paid, balance } }) {
  const usage = planned ? Math.max(0, Math.round(100 * paid / planned)) : 0;
  return (
    <div className="ledger-budget-row">
      <div className="ledger-category">
        <strong>{label}</strong>
        {planned > 0 && <progress max="100" value={Math.min(usage, 100)} data-over={balance < 0} aria-label={`${label} 예산 사용률 ${usage}%`} />}
      </div>
      <div><span className="ledger-small-label">현금 계획</span>{cash === null ? <span className="ledger-muted">-</span> : money(cash)}</div>
      <div><span className="ledger-small-label">축의금 배정</span>{gift === null ? <span className="ledger-muted">-</span> : money(gift)}</div>
      <div className="ledger-category-total"><span className="ledger-small-label">계획 합계</span>{balance === null ? <span className="ledger-muted">-</span> : money(planned)}</div>
      <div><span className="ledger-small-label">실제 지출</span>{money(paid)}</div>
      <div><span className="ledger-small-label">남은 계획</span><Balance value={balance} /></div>
    </div>
  );
}

function BudgetBreakdown({ categories }) {
  const visible = [];
  const unconfigured = [];
  for (const category of categories) {
    (category.balance !== null || category.hasRecords || alwaysVisibleCategories.has(category.id) ? visible : unconfigured).push(category);
  }
  return (
    <div className="ledger-breakdown" aria-label="항목별 예산과 실제 지출">
      <div className="ledger-budget-row ledger-column-head" aria-hidden="true"><span>항목</span><span>현금 계획</span><span>축의금 배정</span><span className="ledger-category-total">계획 합계</span><span>실제 지출</span><span>남은 계획</span></div>
      {visible.map((category) => <BudgetRow key={category.id} category={category} />)}
      {unconfigured.length > 0 && <details className="ledger-budget-disclosure">
        <summary>미설정 항목 {unconfigured.length}개 <ChevronDown size={16} /></summary>
        {unconfigured.map((category) => <BudgetRow key={category.id} category={category} />)}
      </details>}
    </div>
  );
}

function WeddingLedgerPage({ document, userId, documentsStore, onOpenWeddingDocuments }) {
  const guestDocument = usePlanningDocument('wedding_guests', userId, emptyGuestList, { readOnly: true });
  const [editor, setEditor] = useState(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [deleted, setDeleted] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [month, setMonth] = useState('all');

  if (document.mode === 'loading' || guestDocument.mode === 'loading') return <p role="status">결혼 가계부를 불러오는 중입니다.</p>;

  const records = weddingLedgerExpenses(document.data);
  const documentCounts = new Map();
  for (const { expense_id } of documentsStore.status === 'ready' ? documentsStore.documents : []) {
    if (expense_id) documentCounts.set(expense_id, (documentCounts.get(expense_id) ?? 0) + 1);
  }
  const gifts = summarizeGuestGifts(guestDocument.savedData.guests, guestDocument.savedData.parentGuestEstimates);
  const summary = summarizeWeddingExpenses(document.data, document.savedData);
  const funding = summarizeWeddingGiftAllocations(document.data.weddingGiftAllocations, gifts);
  const giftsOffline = guestDocument.mode === 'offline';
  const months = [...new Set(records.map(({ date }) => date.slice(0, 7)))].sort().reverse();
  const activeMonth = months.includes(month) ? month : 'all';
  const needle = query.trim().toLocaleLowerCase('ko-KR');
  const filtered = records.filter((entry) => (filter === 'all' || entry.category === filter) &&
    (activeMonth === 'all' || entry.date.startsWith(activeMonth)) &&
    (!needle || [entry.title, entry.note, categoryNames[entry.category]].some((text) => text?.toLocaleLowerCase('ko-KR').includes(needle))))
    .sort((a, b) => b.date.localeCompare(a.date));
  const subtotal = filtered.reduce((sum, entry) => sum + weddingExpenseAmount(entry), 0);

  function updateRecords(updater) {
    document.update((current) => ({ ...current, weddingExpenses: updater(weddingExpenses(current)) }), { automatic: true });
  }

  function saveAllocations(allocations) {
    document.update((current) => ({ ...current, weddingGiftAllocations: allocations }), { automatic: true });
    setBudgetOpen(false);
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
          <h2 id="ledger-summary-title">결혼 예산</h2>
          <button type="button" className={funding.allocated ? 'secondary-button' : 'primary-button'} onClick={() => setBudgetOpen(true)}><SlidersHorizontal size={16} /> 축의금 배정</button>
        </header>
        <div className="ledger-funding" aria-label="결혼 예산 재원">
          <div className="ledger-funding-source">
            <dl><dt>현금 계획 · 내 집 예산</dt><dd>{money(summary.cashPlan)}</dd></dl>
            <small>{document.mode === 'cloud' ? '저장된 결혼비' : '이 기기 기록 기준'} · 신혼여행 제외</small>
          </div>
          <div className="ledger-funding-source">
            <dl><dt>축의금 재원 · 축의명단</dt><dd className="ledger-gift-amount">{money(funding.pool)}</dd></dl>
            <small>{giftsOffline ? '축의명단 연결 실패 · 이 기기 기록 기준' : `받은 ${money(gifts.received)} · 예상 ${money(gifts.expected)}`}</small>
            <small>배정 <strong>{money(funding.allocated)}</strong> · <strong data-over={funding.unallocated < 0}>{funding.unallocated < 0 ? '초과 배정' : '미배정'} {money(Math.abs(funding.unallocated))}</strong></small>
          </div>
        </div>
        <dl className="ledger-totals">
          <div className="ledger-total-funds"><dt>총 재원</dt><dd>{money(summary.cashPlan + funding.pool)}</dd></div>
          <div><dt>계획 예산 합계</dt><dd>{summary.budgetCount ? money(summary.planned) : <span className="ledger-muted">미설정</span>}</dd></div>
          <div><dt>실제 지출</dt><dd>{money(summary.paid)}</dd></div>
          <div><dt>남은 계획 예산</dt><dd><Balance value={summary.balance} /></dd></div>
        </dl>
        <BudgetBreakdown categories={summary.categories} />
      </section>
      <section className="ledger-journal" aria-labelledby="ledger-journal-title">
        <header className="ledger-head">
          <div><h2 id="ledger-journal-title">지출 내역</h2><p>{filtered.length}건 · {money(subtotal)}</p></div>
          <button type="button" className="primary-button" onClick={addExpense}><Plus size={18} /> 지출 기록</button>
        </header>
        <PlanningStorage document={document} automatic />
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
            <div className="ledger-entry-text"><strong>{entry.title}</strong><small>{categoryNames[entry.category]}</small>{entry.note && <p>{entry.note}</p>}
              {documentCounts.has(entry.id) && <button type="button" className="ledger-document-link" aria-label={`${entry.title} 서류 ${documentCounts.get(entry.id)}개`} onClick={() => onOpenWeddingDocuments(entry.id)}>
                <Paperclip size={14} /> 서류 {documentCounts.get(entry.id)}개
              </button>}
            </div>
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
      <Suspense fallback={<p role="status">입력창을 여는 중입니다.</p>}>
        {editor && <ExpenseForm entry={editor} onCommit={commit} onClose={() => setEditor(null)} />}
        {budgetOpen && <WeddingBudgetForm allocations={document.data.weddingGiftAllocations} legacyBudget={document.data.weddingLedgerBudget}
          summary={summary} gifts={gifts} guestsOffline={giftsOffline}
          onSave={saveAllocations} onClose={() => setBudgetOpen(false)} />}
      </Suspense>
    </section>
  );
}

export function HomePlanningPages({ page, userId, userEmail, documentLinkId, onOpenWeddingDocuments, ...budgetProps }) {
  const document = usePlanningDocument('home_budget', userId, emptyBudget, { automaticFields: automaticPlanningFields });
  const weddingStore = usePrivateDocuments(userId, page === 'ledger' || page === 'wedding-documents');
  const homeStore = usePrivateDocuments(userId, page === 'home-documents', 'home');
  if (page === 'property-checklist') return <Suspense fallback={<p role="status">매수 체크리스트를 여는 중입니다.</p>}><PropertyChecklistPage document={document} /></Suspense>;
  if (page === 'wedding-documents' || page === 'home-documents') {
    const home = page === 'home-documents';
    const label = home ? '주택 서류' : '결혼 서류';
    const links = document.scope !== 'shared' ? [] : home
      ? homePurchasePayments(document.savedData).map((entry) => ({ ...entry, title: homePurchaseStages[entry.stage] }))
      : weddingLedgerExpenses(document.savedData);
    return <Suspense fallback={<p role="status">{label}함을 여는 중입니다.</p>}>
      <PrivateDocumentsPage key={`${page}:${documentLinkId}`} store={home ? homeStore : weddingStore} expenses={links}
        initialExpenseId={documentLinkId} documentLabel={label} categories={home ? homeDocumentTypes : weddingDocumentTypes} linkLabel={home ? '납부' : '지출'} userEmail={userEmail} />
    </Suspense>;
  }
  return page === 'ledger'
    ? <WeddingLedgerPage document={document} userId={userId} documentsStore={weddingStore} onOpenWeddingDocuments={onOpenWeddingDocuments} />
    : <HomeBudgetPage {...budgetProps} document={document} userId={userId} />;
}
