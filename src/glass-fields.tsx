import { useId, useLayoutEffect, useRef, useState } from 'react'
import { GlassDateReel } from './liquid-glass/glass-date-reel'
import { GlassSelect } from './liquid-glass/glass-select'

function fieldLabel(field: HTMLInputElement | HTMLSelectElement) {
  return field.getAttribute('aria-label') || field.labels?.[0]?.textContent?.trim() || '选择'
}

function setFieldValue(field: HTMLInputElement | HTMLSelectElement, value: string) {
  field.value = value
  field.dispatchEvent(new Event('change', {bubbles:true}))
}

function displayDate(date: string) {
  if (!date) return '全部日期'
  const [year, month, day] = date.split('-').map(Number)
  return `${year}年${month}月${day}日`
}

export function DateField({input}: {input: HTMLInputElement}) {
  const [value, setValue] = useState(input.value)
  const [draft, setDraft] = useState(input.value)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [label] = useState(() => fieldLabel(input))

  useLayoutEffect(() => {
    const focused = document.activeElement === input
    input.hidden = true
    if (focused) trigger.current?.focus({preventScroll:true})
  }, [input])

  const show = () => {
    setDraft(input.value || input.max)
    setOpen(true)
    dialog.current?.showModal()
  }
  const commit = (next: string) => {
    dialog.current?.close()
    setValue(next)
    if (next !== input.value) setFieldValue(input, next)
  }

  return <>
    <button ref={trigger} type="button" className="bulk-date-trigger" data-focus-key={input.id||'diet-date-trigger'}
      aria-label={`${label}，${displayDate(value)}`} aria-haspopup="dialog" onClick={show}>
      <span>{displayDate(value)}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/>
      </svg>
    </button>
    <dialog ref={dialog} className="bulk-date-sheet" aria-labelledby={titleId} onClose={() => {
      setOpen(false)
      trigger.current?.focus({preventScroll:true})
    }}>
      <header className="bulk-date-sheet-head">
        <h2 id={titleId}>{label}</h2>
        <button type="button" className="btn text" onClick={() => dialog.current?.close()}>取消</button>
      </header>
      {open && <GlassDateReel mode="date" locale="zh-CN" value={draft} intro={false}
        max={input.max || undefined} min={input.min || undefined}
        aria-label={label} className="bulk-date-reel" onValueChange={next => { if (next) setDraft(next) }} />}
      <div className="bulk-date-actions">
        <button type="button" className="btn text" onClick={() => input.id === 'history-date' ? commit('') : setDraft(input.max)}>
          {input.id === 'history-date' ? '全部日期' : '今天'}
        </button>
        <button type="button" className="btn primary" disabled={!draft} onClick={() => commit(draft)}>完成</button>
      </div>
    </dialog>
  </>
}

export function SelectField({select}: {select: HTMLSelectElement}) {
  const [value, setValue] = useState(select.value)
  const root = useRef<HTMLDivElement>(null)
  const label = fieldLabel(select)
  useLayoutEffect(() => {
    const focused = document.activeElement === select
    select.hidden = true
    if (focused) root.current?.querySelector('button')?.focus({preventScroll:true})
  }, [select])

  const options = Array.from(select.options, item => ({value:item.value,label:item.label,disabled:item.disabled}))
  return <div ref={root} className="bulk-select-host">
    <GlassSelect label={label} className="bulk-select" options={options} value={value} disabled={select.disabled}
      tempo="quick" onValueChange={next => {
        if (next === null || next === select.value) return
        setValue(next)
        setFieldValue(select, next)
      }} />
  </div>
}
