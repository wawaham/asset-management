import React, { useState } from 'react';
import { Dialog, MenuItem, TextField } from '@mui/material';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { koKR } from '@mui/x-date-pickers/locales';
import dayjs from 'dayjs';
import 'dayjs/locale/ko';
import { CalendarDays, FolderOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { homePurchasePayments, homePurchaseStages } from './planning-model';
import { money, PlanningStorage } from './planning-pages';
import { WeddingWonField } from './wedding-won-field';
import './home-purchase-payments.css';

const dateFormat = 'YYYY-MM-DD';
const monthFormat = 'YYYY-MM';
const calendarText = koKR.components.MuiLocalizationProvider.defaultProps.localeText;
const sourceLabels = { cash: '자기자금', loan: '매수대출' };
const calendarSlots = { openPickerIcon: CalendarDays };
const calendarProps = { textField: { size: 'small' }, openPickerIcon: { size: 17 } };

function PaymentEditor({ entry, assetMonth, onSave, onClose }) {
  const [draft, setDraft] = useState(entry);
  const [date, setDate] = useState(() => dayjs(entry.date));
  const [reflected, setReflected] = useState(Boolean(entry.reflectedMonth));
  const [month, setMonth] = useState(() => dayjs(`${entry.reflectedMonth || assetMonth || dayjs().format(monthFormat)}-01`));
  const [error, setError] = useState('');
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const paymentMonth = date?.isValid() ? date.format(monthFormat) : '';
  const dateToday = dayjs().endOf('day');

  function submit(event) {
    event.preventDefault();
    const amount = Number(draft.amount);
    if (!date?.isValid() || date.isAfter(dateToday) || !Number.isSafeInteger(amount) || amount <= 0) {
      setError('오늘까지의 실제 납부일과 1원 이상의 금액을 입력해 주세요.');
      return;
    }
    const include = draft.source === 'cash' && reflected;
    const reflectedMonth = include && month?.isValid() ? month.format(monthFormat) : '';
    if (include && (!reflectedMonth || reflectedMonth < paymentMonth || reflectedMonth > dateToday.format(monthFormat))) {
      setError('납부 후 자산이 처음 줄어든 월을 선택해 주세요.');
      return;
    }
    onSave({ ...draft, id: draft.id || crypto.randomUUID(), date: date.format(dateFormat), amount, reflectedMonth, note: draft.note.trim() });
  }

  return <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="home-payment-title">
    <form className="ledger-form" onSubmit={submit}>
      <header className="guest-dialog-head"><h2 id="home-payment-title">{entry.id ? '매매대금 납부 수정' : '매매대금 납부 기록'}</h2>
        <button type="button" className="icon-button" aria-label="닫기" onClick={onClose}><X size={17} /></button>
      </header>
      <div className="ledger-form-grid">
        <TextField select size="small" label="납부 단계" value={draft.stage} onChange={(event) => update('stage', event.target.value)}>
          {Object.entries(homePurchaseStages).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="납부 재원" value={draft.source} onChange={(event) => update('source', event.target.value)}>
          {Object.entries(sourceLabels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </TextField>
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="ko" localeText={calendarText}>
          <DatePicker label="실제 납부일" value={date} onChange={setDate} maxDate={dateToday} format={dateFormat}
            slots={calendarSlots} slotProps={calendarProps} />
          <WeddingWonField required label="실제로 납부한 금액" value={draft.amount} onValueChange={(value) => update('amount', value)} />
          {draft.source === 'cash' && <>
            <TextField select size="small" className="ledger-wide" label="월별 자산 반영" value={reflected ? 'yes' : 'no'}
              onChange={(event) => setReflected(event.target.value === 'yes')}>
              <MenuItem value="no">아직 반영하지 않음</MenuItem>
              <MenuItem value="yes">차감한 월별 자산을 저장함</MenuItem>
            </TextField>
            {reflected && <DatePicker className="ledger-wide" label="처음 반영한 자산 월" views={['year', 'month']}
              value={month} onChange={setMonth} minDate={date?.isValid() ? date.startOf('month') : undefined} maxDate={dateToday}
              format="YYYY년 M월" slots={calendarSlots} slotProps={calendarProps} />}
          </>}
        </LocalizationProvider>
        <TextField className="ledger-wide" size="small" label="메모 (선택)" value={draft.note}
          onChange={(event) => update('note', event.target.value)} slotProps={{ htmlInput: { maxLength: 180 } }} />
      </div>
      {error && <p className="ledger-error" role="alert">{error}</p>}
      <div className="guest-dialog-actions">
        <button type="button" className="secondary-button" onClick={onClose}>취소</button>
        <button type="submit" className="primary-button">저장</button>
      </div>
    </form>
  </Dialog>;
}

export default function HomePurchasePayments({ document, assetMonth, budget, onOpenHomeDocuments }) {
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const records = homePurchasePayments(document.data).sort((a, b) => b.date.localeCompare(a.date));
  const sharedIds = new Set(document.scope === 'shared' ? homePurchasePayments(document.savedData).map(({ id }) => id) : []);
  const update = (updater) => document.update((current) => ({ ...current, homePurchasePayments: updater(homePurchasePayments(current)) }), { automatic: true });
  const sectionTitle = '매매대금 납부';
  return <section className="plan-section home-payment-panel" aria-label={sectionTitle}>
    <header className="plan-section-head home-payment-header">
      <div><h2>{sectionTitle}</h2><small>이미 낸 금액만 기록하세요. 약정금이 계약금에 포함되면 계약금은 추가로 낸 금액만 적으세요.</small></div>
      <button type="button" className="primary-button" onClick={() => setEditor({ stage: 'agreement', source: 'cash', date: dayjs().format(dateFormat), amount: '', note: '' })}>
        <Plus size={16} /> 납부 기록
      </button>
    </header>
    <dl className="home-payment-summary">
      <div><dt>누적 납부액</dt><dd>{money(budget.payments.paidTotal)}</dd></div>
      <div><dt>남은 매매대금</dt><dd>{budget.target > 0 ? money(budget.remainingPrice) : '매매가 미입력'}</dd></div>
    </dl>
    {records.length ? <ul className="home-payment-list">
      {records.map((entry) => {
        const label = homePurchaseStages[entry.stage];
        return <li key={entry.id}>
          <div className="home-payment-text"><strong>{label}</strong><small>{entry.date} · {sourceLabels[entry.source]}</small>
            {entry.source === 'cash' && <small>{entry.reflectedMonth ? `${entry.reflectedMonth} 자산부터 반영` : '자산에 아직 미반영'}</small>}
            {entry.note && <p>{entry.note}</p>}
          </div>
          <strong className="home-payment-value">{money(entry.amount)}</strong>
          <div className="guest-row-actions">
            <button type="button" className="icon-button" title={sharedIds.has(entry.id) ? '연결 서류' : '공유 저장 후 서류 연결'} aria-label={`${label} 연결 서류`}
              disabled={!sharedIds.has(entry.id)} onClick={() => onOpenHomeDocuments(entry.id)}><FolderOpen size={17} /></button>
            <button type="button" className="icon-button" title="수정" aria-label={`${label} 수정`} onClick={() => setEditor(entry)}><Pencil size={16} /></button>
            <button type="button" className="icon-button guest-delete" title="삭제" aria-label={`${label} 삭제`} onClick={() => setDeleting(entry)}><Trash2 size={16} /></button>
          </div>
        </li>;
      })}
    </ul> : <p className="home-payment-empty">아직 기록한 납부 내역이 없습니다.</p>}
    {(records.length > 0 || document.automaticDirty || document.automaticImportPreview?.additions) && <PlanningStorage document={document} automatic />}
    {editor && <PaymentEditor entry={editor} assetMonth={assetMonth} onClose={() => setEditor(null)} onSave={(entry) => {
      update((list) => editor.id ? list.map((payment) => payment.id === entry.id ? entry : payment) : [...list, entry]);
      setEditor(null);
    }} />}
    {deleting && <Dialog open onClose={() => setDeleting(null)} fullWidth maxWidth="xs" aria-labelledby="home-payment-delete-title">
      <div className="ledger-form">
        <header className="guest-dialog-head"><h2 id="home-payment-delete-title">납부 기록 삭제</h2></header>
        <p>{homePurchaseStages[deleting.stage]} {money(deleting.amount)} 기록을 삭제할까요? 연결된 파일은 주택 서류함에 남습니다.</p>
        <div className="guest-dialog-actions">
          <button type="button" className="secondary-button" autoFocus onClick={() => setDeleting(null)}>취소</button>
          <button type="button" className="primary-button" onClick={() => {
            update((list) => list.filter((payment) => payment.id !== deleting.id));
            setDeleting(null);
          }}>삭제</button>
        </div>
      </div>
    </Dialog>}
  </section>;
}
