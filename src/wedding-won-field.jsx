import React from 'react';
import { InputAdornment, TextField } from '@mui/material';
import { NumericFormat } from 'react-number-format';

export function WeddingWonField({ value, onValueChange, ...props }) {
  return <NumericFormat {...props} customInput={TextField} size="small" value={value} valueIsNumericString
    thousandSeparator="," allowNegative={false} decimalScale={0} isAllowed={({ value }) => value.length <= 12}
    onValueChange={({ value }) => onValueChange(value)}
    slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'numeric' }, input: { endAdornment: <InputAdornment position="end">원</InputAdornment> } }} />;
}
