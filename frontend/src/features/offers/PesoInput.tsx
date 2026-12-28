import { useLayoutEffect, useRef, useState, type ChangeEvent, type FocusEvent } from 'react';
import { Input, type InputProps } from '@/components/ui';
import { groupPesoDigits, pesoTyping } from '@/lib/money';

type PesoInputProps = Omit<InputProps, 'value' | 'onChange' | 'type'> & {
  value: string;
  onValueChange: (next: string) => void;
};

/**
 * A peso field that groups digits as they are typed.
 *
 * Deliberately `type="text"`: a number input cannot display a separator at all,
 * because its value has to parse as a number, and the browser simply discards
 * the comma. `inputMode="numeric"` keeps the numeric keypad on a phone, which
 * is what the number type was really buying here.
 *
 * Reformatting on every keystroke moves the caret to the end unless it is put
 * back, which makes editing the middle of a number unusable. The caret is
 * tracked by counting what is kept before it, digits and the point — separators
 * shift around, those do not.
 *
 * Prices are whole pesos. Centavos stay on screen while typing and go when the
 * person leaves the box, which then says so.
 */
export function PesoInput({ value, onValueChange, hint, onBlur, ...rest }: PesoInputProps) {
  const [centavosLeftOut, setCentavosLeftOut] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    const caret = caretRef.current;
    caretRef.current = null;
    if (caret == null || !inputRef.current) return;
    inputRef.current.setSelectionRange(caret, caret);
  });

  function caretAfterKept(formatted: string, keptCount: number): number {
    let position = 0;
    let seen = 0;
    while (position < formatted.length && seen < keptCount) {
      if (/[\d.]/.test(formatted[position]!)) seen += 1;
      position += 1;
    }
    return position;
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const element = event.target;
    const typed = element.value;
    const selection = element.selectionStart ?? typed.length;
    const keptBeforeCaret = typed.slice(0, selection).replace(/[^\d.]/g, '').length;

    const formatted = pesoTyping(typed);
    const caret = caretAfterKept(formatted, keptBeforeCaret);
    setCentavosLeftOut(false);

    if (formatted === value) {
      // The keystroke changed nothing we keep — a letter, or a digit past the
      // cap. React will not re-render, so the rejected character would sit in
      // the DOM until the next change. Undo it here.
      element.value = formatted;
      element.setSelectionRange(caret, caret);
      return;
    }

    caretRef.current = caret;
    onValueChange(formatted);
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    if (value.includes('.')) {
      onValueChange(groupPesoDigits(value));
      setCentavosLeftOut(true);
    }
    onBlur?.(event);
  }

  return (
    <Input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value}
      onChange={handleChange}
      onBlur={handleBlur}
      hint={centavosLeftOut ? 'Whole pesos only. Centavos were left out.' : hint}
      {...rest}
    />
  );
}
