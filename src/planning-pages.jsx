import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Dialog, MenuItem, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { ArrowUpRight, Check, ChevronDown, ClipboardList, House, Pencil, Plus, Save, Search, Trash2, UsersRound, WalletCards, X } from 'lucide-react';
import { budgetGroups, calculateHomeBudget, isCompanyGift, parseManwon, sortWeddingGuests, summarizeGuestGifts, summarizeGuestHeadcount, summarizeParentGuests } from './planning-model';
import { usePlanningDocument } from './use-planning-document';
import './planning.css';

const won = new Intl.NumberFormat('ko-KR');
export const money = (value) => `${won.format(value)}원`;
const statuses = {
  uncontacted: '연락 전', invited: '초대 완료', attending: '참석 예정', declined: '불참',
};
const blankGuest = { name: '', relation: '', status: 'uncontacted', expected: '', received: '', memo: '' };
const emptyGuestList = { guests: [] };
const guestFields = ['guests', 'parentGuestEstimates'];
const weddingCashSpentLabel = '현재 자산에 이미 반영된 결혼·신혼여행 현금 지출';
const HomePurchasePayments = lazy(() => import('./home-purchase-payments'));
const guestOrders = {
  registered: '등록순', name: '이름 가나다순', relation: '관계 가나다순',
  expected: '예상 축의금 높은 순', received: '받은 축의금 높은 순',
};

function MoneyInput({ label, value, onChange, id, disabled }) {
  return (
    <span className="plan-money-input">
      <input id={id} type="text" inputMode="decimal" aria-label={label} value={value ?? ''} placeholder="0" disabled={disabled}
        onChange={(event) => {
          const next = event.target.value.replace(/,/g, '');
          if (/^\d{0,10}(\.\d{0,4})?$/.test(next)) onChange(next);
        }} />
      <span aria-hidden="true">만원</span>
    </span>
  );
}

export function PlanningStorage({ document, automatic = false }) {
  const { mode, scope, localError, dirty, saving, message, save, conflict, reloadSaved, importDraft, autoPending, autoSaveFailed } = document;
  const shared = scope === 'shared';
  const pending = automatic ? document.automaticDirty : dirty;
  const importPreview = automatic ? document.automaticImportPreview : document.importPreview;
  const canSave = pending && !saving && (!automatic || !autoPending || autoSaveFailed);
  const status = localError ? '브라우저에 저장하지 못했습니다.' : {
    loading: '계정 기록 확인 중', local: '이 브라우저에 자동 저장',
    offline: '계정 연결 실패 · 이 브라우저에 자동 저장',
    cloud: saving && automatic ? '저장 중' : pending
      ? (shared ? '이 브라우저에 임시 저장 · 공유 저장 대기' : '이 브라우저에 임시 저장 · 개인 계정 저장 대기')
      : (shared ? (automatic ? '인웅 · 운정 공유 기록 · 자동 저장' : '인웅 · 운정 공유 기록') : '개인 계정 기록 · 다른 계정과 공유되지 않음'),
  }[mode];

  return (
    <div className="plan-storage">
      <div role="status"><span>{status}</span>{message && <span>{message}</span>}</div>
      {Boolean(importPreview?.additions) && <button type="button" className="secondary-button" onClick={() => importDraft({ automatic })} disabled={saving || conflict}>
        <Plus size={16} /> 기존 임시본 {importPreview.additions}개 가져오기
      </button>}
      {mode === 'cloud' && (conflict
        ? <button type="button" className="secondary-button" onClick={reloadSaved} disabled={saving}>{shared ? '공유 기록 불러오기' : '계정 기록 불러오기'}</button>
        : (!automatic || canSave) && <button type="button" className="secondary-button" onClick={() => save({ automatic })} disabled={!canSave}>
          <Save size={16} /> {saving ? '저장 중' : automatic && autoSaveFailed ? '다시 저장' : shared ? '공유 저장' : '계정에 저장'}
        </button>)}
    </div>
  );
}

export function HomeBudgetPage({ document, userId, assetTotal, assetMonth, assetLoading, onOpenHomeDocuments }) {
  const guestDocument = usePlanningDocument('wedding_guests', userId, emptyGuestList, { readOnly: true });
  const plan = document.data;
  const updateAmount = (key, value) => document.update((current) => ({ ...current, [key]: value }));
  const guestGifts = summarizeGuestGifts(guestDocument.data.guests);
  const budget = calculateHomeBudget(assetTotal ?? 0, plan, guestGifts, assetMonth);
  const unfilled = budgetGroups.flatMap(({ items }) => items).filter(([id]) => !plan[id] || plan[id] === '.').length;
  const sourceAvailable = assetTotal !== null;
  const hasPayments = budget.payments.paidTotal > 0;
  const paidAbovePrice = budget.target > 0 && budget.payments.paidTotal > budget.target;
  const metrics = [
    ['매수 부대비용', budget.groupTotals[0], 'fees'],
    ['남은 결혼 · 신혼여행 비용', budget.weddingRemaining, 'wedding'],
    ['입주 · 신혼 살림', budget.groupTotals[2], 'move'],
    ['비상금', budget.reserve, 'reserve'],
    [hasPayments ? '앞으로 집값에 쓸 자기자금' : '집값에 쓸 자기자금', budget.ownBudget, 'cash'],
  ];
  const barTotal = metrics.reduce((total, [, value]) => total + value, 0);
  const unresolved = Object.keys(document.budgetChoices).filter((key) => key !== 'extraGifts' && !plan[key]).length;

  function field(id, label, note, href) {
    const choices = document.budgetChoices[id];
    const draft = document.legacyDraft?.[id];
    return <div className="plan-field" key={id}>
      <div><label htmlFor={`budget-${id}`}>{label}</label>{note && <small>{note}</small>}
        {href && <a href={href} target="_blank" rel="noreferrer" aria-label={`${label} 공식 안내 (새 탭)`}>공식 안내 <ArrowUpRight size={13} /></a>}
        {choices && !plan[id] && <small>기존 값이 다릅니다 · 인웅 {money(parseManwon(choices[0]))} / 운정 {money(parseManwon(choices[1]))}</small>}
        {draft && draft !== plan[id] && <small>이 브라우저 임시본 · {money(parseManwon(draft))}</small>}
      </div>
      <MoneyInput id={`budget-${id}`} label={label} value={plan[id]} onChange={(value) => updateAmount(id, value)} />
    </div>;
  }

  if (document.mode === 'loading') return <p role="status">예산을 불러오는 중입니다.</p>;

  return (
    <section className="planning-view" aria-label="내 집 예산">
      <div className="plan-layout">
        <div className="plan-editor">
          <section className="plan-section">
            <div className="plan-section-head"><h2><WalletCards size={19} /> 자금 계획</h2><span>단위: 만원</span></div>
            {field('excluded', '당장 쓸 수 없는 자산', '돌려받기 전 보증금, 유지할 연금 등')}
            {(guestGifts.received > 0 || parseManwon(plan.giftsInAssets) > 0) && field('giftsInAssets', '자산 현황에 포함된 축의금', '자산 현황에 이미 합산한 받은 축의금만 집값에 쓸 자금에서 제외')}
            {field('reserve', '따로 남길 비상금')}
            {field('retirementInwoong', '인웅 주택구입용 퇴직금', '현재 자산에 포함하지 않은 사용 예정 금액')}
            {field('retirementWoonjung', '운정 주택구입용 퇴직금', '현재 자산에 포함하지 않은 사용 예정 금액')}
            {field('extraHomeFunds', '추가 주택구입 자금', '현재 자산에 포함하지 않은 추가 자금')}
            {field('loan', '예상 주택담보대출', '이미 실행한 매수대출을 포함한 전체 예상 금액')}
            {field('target', '아파트 매매가', '계약했다면 계약서에 적힌 매매가')}
          </section>
          <Suspense fallback={<p role="status">납부 내역을 불러오는 중입니다.</p>}>
            <HomePurchasePayments document={document} assetMonth={assetMonth} budget={budget} onOpenHomeDocuments={onOpenHomeDocuments} />
          </Suspense>
          {budgetGroups.map((group, index) => (
            <details className="plan-section plan-expenses" key={group.id} open>
              <summary className="plan-section-head"><h2>{group.label}</h2><span>{money(budget.groupTotals[index])} <ChevronDown size={16} /></span></summary>
              {group.items.map(([id, label, note, href]) => field(id, label, note, href))}
              {group.id === 'wedding' && <>
                <div className="plan-field plan-wedding-cash-spent">
                  <div><label htmlFor="budget-wedding-cash-spent">{weddingCashSpentLabel}</label>
                    <small>{assetMonth ? `${assetMonth} 저장 자산 기준 · 누적 지출` : '저장된 자산 기록 없음'}</small>
                    {assetMonth && <small>축의금 지출·자산 미반영 결제 제외</small>}
                  </div>
                  <MoneyInput id="budget-wedding-cash-spent" label={weddingCashSpentLabel} disabled={!assetMonth}
                    value={assetMonth ? plan.weddingCashSpentByMonth?.[assetMonth] : ''}
                    onChange={(value) => document.update((current) => ({ ...current, weddingCashSpentByMonth: { ...current.weddingCashSpentByMonth, [assetMonth]: value } }))} />
                </div>
                <div className="plan-field plan-wedding-remaining"><strong>집값 계산에서 차감할 남은 비용</strong><strong>{money(budget.weddingRemaining)}</strong></div>
              </>}
            </details>
          ))}
          <PlanningStorage document={document} />
        </div>
        <aside className="plan-results" aria-label="예산 결과">
          <section className="plan-result-main">
            <p><House size={18} /> 매매가 예산 상한</p>
            <strong>{sourceAvailable ? money(budget.maxPrice) : '—'}</strong>
            <small>{!sourceAvailable
              ? (assetLoading ? '자산 기록을 불러오는 중입니다.' : '불러온 자산 기록이 없습니다.')
              : budget.outlayGap > 0
                ? '비용과 비상금을 충당할 자기자금이 부족합니다.'
                : hasPayments
                  ? `이미 낸 매매대금 ${money(budget.payments.paidTotal)} + 앞으로 쓸 자금 ${money(budget.ownBudget + budget.loanRemaining)}`
                  : `자기자금 ${money(budget.ownBudget)} + 예상 대출 ${money(budget.loan)}`}</small>
            {unfilled > 0 && <span className="plan-result-tag">비용 {unfilled}개 미입력 · 빈칸은 0원</span>}
            {unresolved > 0 && <span className="plan-result-tag">합의가 필요한 예산 항목 {unresolved}개</span>}
          </section>
          <section className="plan-section plan-breakdown">
            <div className="plan-section-head"><h2>자금 배분</h2>{assetMonth && <span>{assetMonth} 저장 기록</span>}</div>
            <dl className="plan-source">
              <div><dt>합산 자산</dt><dd>{sourceAvailable ? money(assetTotal) : '—'}</dd></div>
              <div><dt>사용 제외 자산</dt><dd>{budget.excluded ? `−${money(budget.excluded)}` : money(0)}</dd></div>
              <div><dt>인웅 주택구입용 퇴직금</dt><dd>+{money(budget.retirementInwoong)}</dd></div>
              <div><dt>운정 주택구입용 퇴직금</dt><dd>+{money(budget.retirementWoonjung)}</dd></div>
              <div><dt>추가 주택구입 자금</dt><dd>+{money(budget.extraHomeFunds)}</dd></div>
              {budget.giftsInAssets > 0 && <div><dt>자산에 포함된 축의금 제외</dt><dd>−{money(budget.giftsInAssets)}</dd></div>}
              {sourceAvailable && budget.payments.cashNotReflected > 0 && <div><dt>자산에 아직 빠지지 않은 납부액</dt><dd>−{money(budget.payments.cashNotReflected)}</dd></div>}
              <div><dt>{hasPayments ? '남아 있는 자기자금' : '쓸 수 있는 자기자금'}</dt><dd>{sourceAvailable ? money(budget.cash) : '—'}</dd></div>
            </dl>
            {sourceAvailable && barTotal > 0 && <div className="plan-allocation" aria-hidden="true">
              {metrics.filter(([, value]) => value > 0).map(([label, value, tone]) => <i key={label} data-tone={tone} style={{ flexGrow: value / barTotal }} />)}
            </div>}
            <dl className="plan-legend">
              {metrics.map(([label, value, tone]) => <div key={label}><dt><i data-tone={tone} />{label}</dt><dd>{tone === 'cash' && !sourceAvailable ? '—' : money(value)}</dd></div>)}
            </dl>
            {sourceAvailable && budget.outlayGap > 0 && <p className="plan-warning">집값을 빼고도 비용·비상금에 쓸 자기자금이 {money(budget.outlayGap)} 부족합니다.</p>}
          </section>
          {sourceAvailable && budget.target > 0 && <section className="plan-section plan-breakdown">
            <div className="plan-section-head"><h2>{hasPayments ? '계약 후 남은 자금' : '목표 매매가 비교'}</h2></div>
            <dl className="plan-source">
              <div><dt>{hasPayments ? '입력한 매매가' : '목표 매매가'}</dt><dd>{money(budget.target)}</dd></div>
              {hasPayments && <>
                <div><dt>이미 낸 매매대금</dt><dd>{money(budget.payments.paidTotal)}</dd></div>
                <div><dt>남은 매매대금</dt><dd>{money(budget.remainingPrice)}</dd></div>
                <div><dt>앞으로 사용할 예상 주담대</dt><dd>{money(Math.min(budget.remainingPrice, budget.loanRemaining))}</dd></div>
              </>}
              {!paidAbovePrice && <div><dt>비용·비상금 포함 필요액</dt><dd>{money(budget.remainingPrice + budget.outlays)}</dd></div>}
              {!paidAbovePrice && <div data-negative={budget.targetBalance < 0}><dt>{budget.targetBalance < 0 ? '부족한 자금' : '납부 후 남는 자금'}</dt><dd>{money(Math.abs(budget.targetBalance))}</dd></div>}
            </dl>
            {paidAbovePrice && <p className="plan-warning">누적 납부액이 입력한 매매가보다 큽니다. 매매가나 중복 납부 기록을 확인해 주세요.</p>}
          </section>}
          <p className="plan-footnote">결혼·신혼여행 비용은 자산에 이미 반영한 현금 지출을 제외한 나머지만 차감합니다. 축의금은 결혼 가계부의 별도 재원이며 집값에 쓸 자금에 포함하지 않습니다.</p>
        </aside>
      </div>
    </section>
  );
}

function GuestDialog({ guest, onClose, onSave }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(guest);
  const companyPaid = isCompanyGift(draft);
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  function submit(event) {
    event.preventDefault();
    const name = draft.name.trim();
    if (name) onSave({ ...draft, name, relation: draft.relation.trim(), memo: draft.memo.trim() });
  }

  return <dialog ref={dialog} className="plan-dialog" aria-labelledby="guest-dialog-title"
    onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
    <form onSubmit={submit}>
      <div className="guest-dialog-head"><h2 id="guest-dialog-title">{guest.id ? '명단 수정' : '명단 추가'}</h2>
        <button type="button" className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={18} /></button>
      </div>
      <div className="guest-form-grid">
        <label>{companyPaid ? '회사명' : '이름'}<input autoFocus required maxLength={60} value={draft.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label>관계 · 소속<input placeholder={companyPaid ? '예: 복지팀, 사내 복지' : '예: 대학 친구, 직장'} maxLength={60} value={draft.relation} onChange={(event) => update('relation', event.target.value)} /></label>
        <label className="guest-company-toggle guest-full"><input type="checkbox" checked={companyPaid} onChange={(event) => update('companyPaid', event.target.checked)} /> 회사 지급</label>
        {!companyPaid && <fieldset className="guest-status-field"><legend>초대 상태</legend><div>
          {Object.entries(statuses).map(([key, label]) => <label key={key}>
            <input type="radio" name="guest-status" value={key} checked={draft.status === key} onChange={() => update('status', key)} /><span>{label}</span>
          </label>)}
        </div></fieldset>}
        <label>예상 축의금<MoneyInput label="예상 축의금 (만원)" value={draft.expected} onChange={(value) => update('expected', value)} /></label>
        <label>받은 축의금<MoneyInput label="받은 축의금 (만원)" value={draft.received} onChange={(value) => update('received', value)} /></label>
        <label className="guest-full">메모<textarea rows={3} maxLength={400} value={draft.memo} onChange={(event) => update('memo', event.target.value)} /></label>
      </div>
      <div className="guest-dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>취소</button>
        <button className="primary-button" disabled={!draft.name.trim()}><Check size={16} /> {guest.id ? '수정 완료' : '추가'}</button>
      </div>
    </form>
  </dialog>;
}

function GuestCount({ count, showUnit = false }) {
  const companyLabel = `회사 지급 ${count.companies}건`;
  return <span>{count.people}{showUnit && '명'}{count.companies > 0 && <>
    <span className="guest-company-count" title={companyLabel} aria-hidden="true">({count.companies})</span>
    <span className="sr-only">, {companyLabel}</span>
  </>}</span>;
}

function ParentGuestDialog({ owner, estimate, onClose, onSave }) {
  const [draft, setDraft] = useState(() => ({ people: '', attending: '', averageGift: '', ...estimate }));
  const summary = summarizeParentGuests(draft);
  const invalidHeadcount = summary.attending > summary.people;
  const invalidAmount = !Number.isSafeInteger(summary.attending * summary.averageGift);
  const set = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  function countField(key, label) {
    return <label>{label}<input inputMode="numeric" maxLength={4} value={draft[key]} placeholder="0"
      onChange={(event) => { if (/^\d{0,4}$/.test(event.target.value)) set(key, event.target.value); }} /></label>;
  }

  function submit(event) {
    event.preventDefault();
    if (!invalidHeadcount && !invalidAmount) onSave(draft);
  }

  return <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="parent-guest-dialog-title">
    <form className="planning-view parent-guest-form" onSubmit={submit}>
      <header className="guest-dialog-head"><h2 id="parent-guest-dialog-title">{owner} 부모님 하객</h2>
        <button type="button" className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="guest-form-grid">
        {countField('people', '전체 인원')}
        {countField('attending', '실제 참석 인원')}
        <label className="guest-full">참석 1인당 평균 축의금<MoneyInput label="참석 1인당 평균 축의금 (만원)" value={draft.averageGift} onChange={(value) => set('averageGift', value)} /></label>
      </div>
      {invalidHeadcount && <p className="plan-warning" role="alert">실제 참석 인원은 전체 인원보다 클 수 없습니다.</p>}
      {invalidAmount && <p className="plan-warning" role="alert">예상 축의금이 너무 큽니다. 입력 금액을 확인해 주세요.</p>}
      <div className="parent-guest-preview"><span>예상 축의금</span><strong>{money(summary.expected)}</strong></div>
      <div className="guest-dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>취소</button>
        <button type="submit" className="primary-button" disabled={invalidHeadcount || invalidAmount}><Check size={16} /> 저장</button>
      </div>
    </form>
  </Dialog>;
}

function ParentGuestSummary({ owner, summary, configured, onEdit }) {
  return <section className="parent-guests" aria-labelledby="parent-guests-title">
    <header className="plan-section-head">
      <h2 id="parent-guests-title"><UsersRound size={18} /> {owner} 부모님 하객</h2>
      <button type="button" className="secondary-button" onClick={onEdit}>{configured ? <Pencil size={15} /> : <Plus size={16} />} {configured ? '수정' : '인원 입력'}</button>
    </header>
    <dl className="parent-guest-stats">
      <div><dt>전체 인원</dt><dd>{summary.people}명</dd></div>
      <div><dt>실제 참석 인원</dt><dd>{summary.attending}명</dd></div>
      <div><dt>1인당 평균 축의금</dt><dd>{money(summary.averageGift)}</dd></div>
      <div><dt>예상 축의금</dt><dd>{money(summary.expected)}</dd></div>
    </dl>
  </section>;
}

export function WeddingGuestsPage({ userId, owners }) {
  const document = usePlanningDocument('wedding_guests', userId, emptyGuestList, { automaticFields: guestFields });
  const [owner, setOwner] = useState(owners[0]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [order, setOrder] = useState('registered');
  const [editing, setEditing] = useState(null);
  const [parentsOpen, setParentsOpen] = useState(false);
  const [removed, setRemoved] = useState(null);
  const guests = Array.isArray(document.data.guests) ? document.data.guests : [];
  const owned = guests.filter((guest) => guest.owner === owner);
  const parentEstimates = document.data.parentGuestEstimates;
  const parentEstimate = parentEstimates?.[owner];
  const parents = summarizeParentGuests(parentEstimate);
  const headcount = summarizeGuestHeadcount(owned, parentEstimate);
  const query = search.trim().toLocaleLowerCase();
  const visible = sortWeddingGuests(owned.filter((guest) => (filter === 'all' || (!isCompanyGift(guest) && guest.status === filter)) &&
    [guest.name, guest.relation, guest.memo].some((value) => String(value || '').toLocaleLowerCase().includes(query))), order);
  const updateGuests = (updater) => document.update((current) => ({ ...current, guests: updater(current.guests || []) }), { automatic: true });

  function saveGuest(guest) {
    if (guest.id) updateGuests((list) => list.map((item) => item.id === guest.id ? guest : item));
    else {
      const entry = { ...guest, id: crypto.randomUUID(), owner };
      updateGuests((list) => [...list, entry]);
      setSearch('');
      setFilter('all');
    }
    setEditing(null);
  }

  function saveParentEstimate(estimate) {
    document.update((current) => ({ ...current, parentGuestEstimates: { ...current.parentGuestEstimates, [owner]: estimate } }), { automatic: true });
    setParentsOpen(false);
  }

  if (document.mode === 'loading') return <p role="status">축의 명단을 불러오는 중입니다.</p>;

  return <section className="planning-view guest-view" aria-label="축의 명단">
    <div className="guest-toolbar">
      <ToggleButtonGroup exclusive size="small" value={owner} aria-label="축의 명단 소유자"
        onChange={(_event, value) => { if (value) { setOwner(value); setSearch(''); setFilter('all'); } }}>
        {owners.map((name) => <ToggleButton value={name} key={name}>{name} <GuestCount count={name === owner ? headcount : summarizeGuestHeadcount(guests.filter((guest) => guest.owner === name), parentEstimates?.[name])} /></ToggleButton>)}
      </ToggleButtonGroup>
      <button className="primary-button" onClick={() => setEditing(blankGuest)}><Plus size={17} /> 명단 추가</button>
    </div>
    <PlanningStorage document={document} automatic />
    <dl className="guest-stats">
      <div><dt>전체 명단</dt><dd><GuestCount count={headcount} showUnit /></dd></div>
      <div><dt>참석 인원</dt><dd>{headcount.attending}명</dd></div>
      <div><dt>예상 축의금</dt><dd>{money(owned.reduce((sum, guest) => sum + parseManwon(guest.expected), parents.expected))}</dd></div>
      <div><dt>받은 축의금</dt><dd>{money(owned.reduce((sum, guest) => sum + parseManwon(guest.received), 0))}</dd></div>
    </dl>
    <ParentGuestSummary owner={owner} summary={parents} configured={Boolean(parentEstimate)} onEdit={() => setParentsOpen(true)} />
    <div className="guest-filters">
      <label className="guest-search"><Search size={17} /><input type="search" aria-label="명단 검색" placeholder="이름, 관계, 메모 검색" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <TextField select size="small" label="초대 상태" value={filter} onChange={(event) => setFilter(event.target.value)}>
        <MenuItem value="all">전체</MenuItem>{Object.entries(statuses).map(([value, label]) => <MenuItem value={value} key={value}>{label}</MenuItem>)}
      </TextField>
      <TextField select size="small" className="guest-sort" label="정렬" value={order} onChange={(event) => setOrder(event.target.value)}>
        {Object.entries(guestOrders).map(([value, label]) => <MenuItem value={value} key={value}>{label}</MenuItem>)}
      </TextField>
    </div>
    {removed && <div className="guest-undo" role="status"><span>{removed.name} 님을 명단에서 삭제했습니다.</span>
      <button className="text-button" onClick={() => { updateGuests((list) => [...list, removed]); setRemoved(null); }}>되돌리기</button></div>}
    {visible.length ? <div className="guest-table-wrap"><table className="guest-table">
      <thead><tr><th scope="col">이름 · 관계</th><th scope="col">초대 상태</th><th scope="col">예상 / 받은 금액</th><th scope="col">메모</th><th scope="col">관리</th></tr></thead>
      <tbody>{visible.map((guest) => <tr key={guest.id}>
        <th scope="row">{guest.name}{guest.relation && <small>{guest.relation}</small>}
          {document.automaticImportPreview?.changedGuests?.has(guest.id) && <small><button type="button" className="text-button guest-draft-button"
            onClick={() => setEditing(document.automaticImportPreview.changedGuests.get(guest.id))}>기존 임시본 확인</button></small>}
        </th>
        <td>{isCompanyGift(guest) ? <span className="guest-status" data-status="company">회사 지급</span> : <span className="guest-status" data-status={guest.status}>{statuses[guest.status]}</span>}</td>
        <td className="guest-amounts"><span><i>예상</i>{guest.expected ? money(parseManwon(guest.expected)) : '—'}</span><small><i>받은 금액</i>{guest.received ? money(parseManwon(guest.received)) : '—'}</small></td>
        <td className="guest-memo" data-empty={!guest.memo}>{guest.memo || '—'}</td>
        <td><div className="guest-row-actions">
          <button className="icon-button" title="수정" aria-label={`${guest.name} 수정`} onClick={() => setEditing(guest)}><Pencil size={16} /></button>
          <button className="icon-button guest-delete" title="삭제" aria-label={`${guest.name} 삭제`} onClick={() => { updateGuests((list) => list.filter((item) => item.id !== guest.id)); setRemoved(guest); }}><Trash2 size={16} /></button>
        </div></td>
      </tr>)}</tbody>
    </table></div> : <div className="guest-empty"><ClipboardList size={30} /><h2>{owned.length ? '검색 결과가 없습니다' : `${owner} 님의 명단이 비어 있어요`}</h2></div>}
    {editing && <GuestDialog guest={editing} onClose={() => setEditing(null)} onSave={saveGuest} />}
    {parentsOpen && <ParentGuestDialog owner={owner} estimate={parentEstimate} onClose={() => setParentsOpen(false)} onSave={saveParentEstimate} />}
  </section>;
}
