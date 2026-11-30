import React, { useState } from 'react';
import { Dialog } from '@mui/material';
import { X } from 'lucide-react';
import { money } from './planning-pages';
import { summarizeWeddingFunding, weddingLedgerGroups, weddingLedgerItems } from './planning-model';
import { WeddingWonField } from './wedding-won-field';

const fieldKeys = weddingLedgerItems.map(([key]) => key);

function FundingBalance({ label, balance }) {
  return <div className="ledger-budget-funding-result"><dt>{label}</dt>
    <dd data-short={balance < 0}>{balance === 0 ? '잔액 0원' : `${balance < 0 ? '부족' : '미배정'} ${money(Math.abs(balance))}`}</dd>
  </div>;
}

export default function WeddingBudgetForm({ settings, gifts, guestsOffline, onSave, onClose }) {
  const [draft, setDraft] = useState(() => Object.fromEntries(fieldKeys.map((key) => [key, String(settings?.[key] ?? '')])));
  const set = (key) => (value) => setDraft((current) => ({ ...current, [key]: value }));
  const total = fieldKeys.reduce((sum, key) => sum + Number(draft[key]), 0);
  const funding = summarizeWeddingFunding(total, gifts);

  function submit(event) {
    event.preventDefault();
    const next = { ...settings };
    for (const key of fieldKeys) {
      if (draft[key] === '') delete next[key];
      else next[key] = Number(draft[key]);
    }
    onSave(next);
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="ledger-budget-title"
      slotProps={{ paper: { className: 'ledger-budget-dialog' } }}>
      <form className="ledger-budget-form" onSubmit={submit}>
        <header className="guest-dialog-head ledger-budget-header">
          <h2 id="ledger-budget-title">결혼 예산 설정</h2>
          <button type="button" className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={17} /></button>
        </header>
        <div className="ledger-budget-body">
          <dl className="ledger-budget-sources" aria-label="축의금 재원">
            <div><dt>받은 축의금</dt><dd>{money(gifts.received)}</dd></div>
            <div><dt>예상 축의금</dt><dd>{money(gifts.expected)}</dd></div>
          </dl>
          {guestsOffline && <p className="ledger-budget-offline">축의명단 연결 실패 · 이 기기 기록 기준</p>}
          {weddingLedgerGroups.map(({ label, items }) => <fieldset className="ledger-budget-fields" key={label}>
            <legend>{label}</legend>
            {items.map(([key, name]) => <WeddingWonField fullWidth key={key} label={name} value={draft[key]} onValueChange={set(key)} />)}
          </fieldset>)}
        </div>
        <footer className="ledger-budget-footer">
          <div className="ledger-budget-preview">
            <div className="ledger-budget-total"><span>계획 예산</span><strong>{money(total)}</strong></div>
            <dl>
              <FundingBalance label="받은 축의금 기준" balance={funding.receivedBalance} />
              {gifts.expected > 0 && <FundingBalance label="예상 축의금까지 포함" balance={funding.projectedBalance} />}
            </dl>
          </div>
          <div className="guest-dialog-actions">
            <button type="button" className="secondary-button" onClick={onClose}>취소</button>
            <button type="submit" className="primary-button">예산 저장</button>
          </div>
        </footer>
      </form>
    </Dialog>
  );
}
