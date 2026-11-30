import React, { useState } from 'react';
import { Dialog, InputAdornment, MenuItem, TextField } from '@mui/material';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { koKR } from '@mui/x-date-pickers/locales';
import dayjs from 'dayjs';
import 'dayjs/locale/ko';
import { CalendarDays, X } from 'lucide-react';
import { NumericFormat } from 'react-number-format';
import { weddingLedgerItems } from './planning-model';

const calendarPaper = { className: 'ledger-calendar-paper' };
const calendarText = koKR.components.MuiLocalizationProvider.defaultProps.localeText;
const dateFormat = 'YYYY-MM-DD';

export default function ExpenseForm({ entry, onCommit, onClose }) {
  const [draft, setDraft] = useState(entry);
  const [date, setDate] = useState(() => dayjs(entry.date));
  const [dateError, setDateError] = useState(null);
  const [error, setError] = useState('');
  const isEditing = Boolean(entry.id);
  const set = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const input = (key) => (event) => set(key, event.target.value);

  function submit(event) {
    event.preventDefault();
    if (!date?.isValid() || dateError) {
      setError('결제일을 선택해 주세요.');
      return;
    }
    const amount = Number(draft.amount);
    if (!draft.title.trim() || !Number.isSafeInteger(amount) || amount < 1) {
      setError('결제 내역과 1원 이상의 금액을 입력해 주세요.');
      return;
    }
    onCommit({ ...draft, id: draft.id || crypto.randomUUID(), title: draft.title.trim(), date: date.format(dateFormat), amount, note: draft.note.trim() });
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="ledger-form-title">
      <form className="ledger-form" onSubmit={submit}>
        <header className="guest-dialog-head">
          <h2 id="ledger-form-title">{isEditing ? '지출 수정' : '지출 기록'}</h2>
          <button type="button" className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={17} /></button>
        </header>
        <div className="ledger-form-grid">
          <TextField className="ledger-wide" size="small" autoFocus required label="결제 내역" value={draft.title} onChange={input('title')}
            placeholder="예: 예식장 계약금" slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField select size="small" label="예산 항목" value={draft.category} onChange={input('category')}>
            {weddingLedgerItems.map(([id, label]) => <MenuItem value={id} key={id}>{label}</MenuItem>)}
          </TextField>
          <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="ko" localeText={calendarText}>
            <DatePicker label="결제일" value={date} onChange={setDate} onError={setDateError} format={dateFormat}
              desktopModeMediaQuery="@media (min-width: 700px) and (pointer: fine)" showDaysOutsideCurrentMonth fixedWeekNumber={6}
              slots={{ openPickerIcon: CalendarDays }} slotProps={{
                textField: { size: 'small', required: true, className: 'ledger-date-field' },
                openPickerIcon: { size: 17 }, desktopPaper: calendarPaper, mobilePaper: calendarPaper,
                calendarHeader: { format: 'YYYY[년] M[월]' }, toolbar: { toolbarFormat: 'M[월] D[일] (ddd)' },
              }} />
          </LocalizationProvider>
          <TextField select size="small" label="구분" value={draft.kind} onChange={input('kind')}>
            <MenuItem value="charge">결제</MenuItem><MenuItem value="refund">환불</MenuItem>
          </TextField>
          <NumericFormat customInput={TextField} size="small" required label="금액" value={draft.amount} valueIsNumericString
            thousandSeparator="," allowNegative={false} decimalScale={0} isAllowed={({ value }) => value.length <= 12}
            onValueChange={({ value }) => set('amount', value)}
            slotProps={{ htmlInput: { inputMode: 'numeric' }, input: { endAdornment: <InputAdornment position="end">원</InputAdornment> } }} />
          <TextField className="ledger-wide" size="small" multiline minRows={2} maxRows={5} label="메모 (선택)" value={draft.note} onChange={input('note')}
            placeholder="예: 잔금 납부일, 결제한 사람" slotProps={{ htmlInput: { maxLength: 400 } }} />
        </div>
        {error && <p className="ledger-error" role="alert">{error}</p>}
        <div className="guest-dialog-actions">
          <button type="button" className="secondary-button" onClick={onClose}>취소</button>
          <button type="submit" className="primary-button">{isEditing ? '저장' : '기록 추가'}</button>
        </div>
      </form>
    </Dialog>
  );
}
