import { createElement, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { Button, Stack } from '@mui/material'
import { MathfieldElement } from 'mathlive'
import 'mathlive/fonts.css'

MathfieldElement.fontsDirectory = null
MathfieldElement.soundsDirectory = null

interface MathInputProps {
  disabled: boolean
  onSubmit: (value: string) => Promise<boolean>
}

const symbols = [
  { label: 'plus', latex: '+' },
  { label: 'minus', latex: '-' },
  { label: 'equals', latex: '=' },
  { label: 'fraction', latex: '\\frac{#?}{#?}' },
  { label: 'less than or equal', latex: '\\le' },
  { label: 'greater than or equal', latex: '\\ge' },
]

export default function MathInput({ disabled, onSubmit }: MathInputProps) {
  const field = useRef<MathfieldElement>(null)

  const submit = async () => {
    if (!field.current || disabled) return
    const accepted = await onSubmit(field.current.getValue('ascii-math'))
    if (accepted && field.current) {
      field.current.value = ''
      field.current.focus()
    }
  }

  const handleKeyDown = (event: KeyboardEvent<MathfieldElement>) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.stopPropagation()
      void submit()
    }
  }

  return (
    <div className="math-workbook__input">
      <label id="math-workbook-input-label">Your next line</label>
      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.5} aria-label="Math symbols">
        {symbols.map((symbol) => (
          <Button
            key={symbol.label}
            size="small"
            variant="outlined"
            disabled={disabled}
            aria-label={`Insert ${symbol.label}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              field.current?.focus()
              field.current?.insert(symbol.latex)
            }}
          >
            {symbol.label}
          </Button>
        ))}
      </Stack>
      {createElement('math-field', {
        ref: field,
        className: 'math-workbook__math-field',
        'aria-labelledby': 'math-workbook-input-label',
        'aria-disabled': disabled,
        'read-only': disabled,
        'math-virtual-keyboard-policy': 'auto',
        onKeyDownCapture: handleKeyDown,
      })}
      <Button variant="contained" disabled={disabled} onClick={() => void submit()}>
        Submit line
      </Button>
    </div>
  )
}
