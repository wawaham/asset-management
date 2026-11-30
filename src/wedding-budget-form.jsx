import React, { useState } from 'react';
import { Dialog } from '@mui/material';
import { X } from 'lucide-react';
import { money } from './planning-pages';
import { summarizeWeddingGiftAllocations, weddingLedgerGroups, weddingLedgerItems } from './planning-model';
import { WeddingWonField } from './wedding-won-field';

const fieldKeys = weddingLedgerItems.map(([key]) => key);

export default function WeddingBudgetForm({ allocations, legacyBudget, summary, gifts, guestsOffline, onSave, onClose }) {
  const [draft, setDraft] = useState(() => Object.fromEntries(fieldKeys.map((key) => [key, String(allocations?.[key] ?? '')])));
  const set = (key) => (value) => setDraft((current) => ({ ...current, [key]: value }));
  const next = Object.fromEntries(fieldKeys.filter((key) => Number(draft[key]) > 0).map((key) => [key, Number(draft[key])]));
  const funding = summarizeWeddingGiftAllocations(next, gifts);
  const overBudget = funding.unallocated < 0;
  const cashByCategory = new Map(summary.categories.map(({ id, cash }) => [id, cash]));
  const olderAmounts = weddingLedgerItems.filter(([key]) => Number.isSafeInteger(legacyBudget?.[key]));

  function submit(event) {
    event.preventDefault();
    if (!overBudget) onSave(next);
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="ledger-budget-title"
      slotProps={{ paper: { className: 'ledger-budget-dialog' } }}>
      <form className="ledger-budget-form" onSubmit={submit}>
        <header className="guest-dialog-head ledger-budget-header">
          <h2 id="ledger-budget-title">축의금 배정</h2>
          <button type="button" className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={17} /></button>
        </header>
        <div className="ledger-budget-body">
          <dl className="ledger-budget-sources" aria-label="결혼 예산 재원">
            <div><dt>현금 계획 · 내 집 예산</dt><dd>{money(summary.cashPlan)}</dd></div>
            <div><dt>축의금 재원 · 축의명단</dt><dd>{money(funding.pool)}</dd><small>받은 {money(gifts.received)} · 예상 {money(gifts.expected)}</small></div>
          </dl>
          {guestsOffline && <p className="ledger-budget-offline">축의명단 연결 실패 · 이 기기 기록 기준</p>}
          {weddingLedgerGroups.map(({ label, items }) => <fieldset className="ledger-budget-fields" key={label}>
            <legend>{label}</legend>
            {items.map(([key, name]) => <div className="ledger-allocation-field" key={key}>
              <WeddingWonField fullWidth label={name} value={draft[key]} onValueChange={set(key)} />
              {cashByCategory.get(key) != null && <small>현금 계획 <strong>{money(cashByCategory.get(key))}</strong></small>}
            </div>)}
          </fieldset>)}
          {olderAmounts.length > 0 && <details className="ledger-previous-plan">
            <summary>이전 가계부 계획 · 참고용</summary>
            <dl>{olderAmounts.map(([key, name]) => <div key={key}><dt>{name}</dt><dd>{money(legacyBudget[key])}</dd></div>)}</dl>
          </details>}
        </div>
        <footer className="ledger-budget-footer">
          <div className="ledger-budget-preview">
            <div className="ledger-budget-total"><span>계획 예산 합계</span><strong>{money(summary.cashPlan + funding.allocated)}</strong></div>
            <dl>
              <div className="ledger-budget-funding-result"><dt>축의금 배정액</dt><dd>{money(funding.allocated)}</dd></div>
              <div className="ledger-budget-funding-result"><dt>{overBudget ? '축의금 한도 초과' : '남은 축의금 재원'}</dt>
                <dd data-short={overBudget}>{money(Math.abs(funding.unallocated))}</dd></div>
              {!overBudget && funding.expectedUsed > 0 && <div className="ledger-budget-funding-result"><dt>배정액 중 예상 축의금</dt><dd>{money(funding.expectedUsed)}</dd></div>}
            </dl>
          </div>
          <div className="guest-dialog-actions">
            <button type="button" className="secondary-button" onClick={onClose}>취소</button>
            <button type="submit" className="primary-button" disabled={overBudget}>배정 저장</button>
          </div>
        </footer>
      </form>
    </Dialog>
  );
}
