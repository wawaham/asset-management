import React, { useState } from 'react';
import { Dialog } from '@mui/material';
import { X } from 'lucide-react';
import { money } from './planning-pages';
import { weddingLedgerItems } from './planning-model';
import { WeddingWonField } from './wedding-won-field';

const fieldKeys = [...weddingLedgerItems.map(([key]) => key), 'giftAllocation'];

export default function WeddingBudgetForm({ settings, gifts, guestsOffline, onSave, onClose }) {
  const [draft, setDraft] = useState(() => Object.fromEntries(fieldKeys.map((key) => [key, String(settings?.[key] ?? '')])));
  const set = (key) => (value) => setDraft((current) => ({ ...current, [key]: value }));
  const total = fieldKeys.reduce((sum, key) => sum + Number(draft[key]), 0);

  function submit(event) {
    event.preventDefault();
    onSave(Object.fromEntries(fieldKeys.filter((key) => draft[key] !== '').map((key) => [key, Number(draft[key])])));
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="ledger-budget-title">
      <form className="ledger-form" onSubmit={submit}>
        <header className="guest-dialog-head">
          <h2 id="ledger-budget-title">결혼 예산 설정</h2>
          <button type="button" className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={17} /></button>
        </header>
        <fieldset className="ledger-budget-fields">
          <legend>항목별 계획 예산</legend>
          {weddingLedgerItems.map(([key, label]) => <WeddingWonField fullWidth key={key} label={label} value={draft[key]} onValueChange={set(key)} />)}
        </fieldset>
        <fieldset className="ledger-budget-fields ledger-budget-gifts">
          <legend>축의금</legend>
          <WeddingWonField fullWidth label="예산에 사용할 축의금" value={draft.giftAllocation} onValueChange={set('giftAllocation')} />
          <div className="ledger-gift-reference"><span>축의명단 합계</span><strong>{money(gifts.received + gifts.expected)}</strong></div>
          <small>{guestsOffline ? '축의명단 연결 실패 · 이 기기 기록 기준' : `받은 ${money(gifts.received)} · 예상 ${money(gifts.expected)}`}</small>
        </fieldset>
        <div className="ledger-budget-preview"><span>총 사용 가능 예산</span><strong>{money(total)}</strong></div>
        <div className="guest-dialog-actions">
          <button type="button" className="secondary-button" onClick={onClose}>취소</button>
          <button type="submit" className="primary-button">예산 저장</button>
        </div>
      </form>
    </Dialog>
  );
}
