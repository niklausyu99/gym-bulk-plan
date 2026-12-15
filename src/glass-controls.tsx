import { useLayoutEffect, useRef, useState, type ReactNode, type HTMLAttributes } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { GlassLens } from './liquid-glass/glass-lens'
import { GlassCard } from './liquid-glass/glass-card'
import { GlassSlideToConfirm } from './liquid-glass/glass-slide-to-confirm'
import { GlassInput } from './liquid-glass/glass-input'
import { GlassLayer, type GlassOptics } from './liquid-glass/glass-layer'
import { Checkbox } from './liquid-glass/controls/Checkbox'
import { Switch } from './liquid-glass/controls/Switch'
import { DateField, SelectField } from './glass-fields'

const accent = '#affa01'
const softLight: GlassOptics = {light:.32,rim:.35,fresnel:0,reflection:.25,caustic:0,mirror:0,cursorLight:false,shadow:0}
const cardLight: GlassOptics = {light:.5,rim:.42,rimWidth:.8,inner:.55,reflection:.3,fresnel:.2,caustic:0,mirror:0,cursorLight:false,shadow:0}
// Buttons: the kit's button glass, its rim and glow eased so dark glass does not read as an outline.
const buttonGlass: GlassOptics = {light:.7,rim:.28,rimWidth:.6,fresnel:.12,caustic:.3,reflection:.6,inner:.8,shadow:0,cursorLight:true}
const chrome: GlassOptics = {...softLight,refraction:.38,dispersion:.015,borderAlpha:0,outlineAlpha:0,tintColor:'#0b0e0a'}
// Search: the kit's clear field glass, near-black like its dark demo.
const searchGlass: GlassOptics = {tintColor:'#0a0b0a',dark:{tintColor:'#0a0b0a',tint:.74}}
const noticeGlass: GlassOptics = {refraction:1,dispersion:.06,borderAlpha:.32,dark:{tintColor:'#121411',tint:.5,borderAlpha:.32}}
// Form fields keep the documented GlassInput material (Search's field glass: rim light, dark
// hairline, Card's shadow) and only take the app's charcoal tint and a faint light edge.
// They are tinted glass (the documented opaque route): clear glass in a sheet refracted a picture
// of the page behind the dialog, so lime shapes from that page showed through empty fields.
const fieldGlass: GlassOptics = {tintColor:'#1a1d19',borderColor:'#b3bfb2',borderAlpha:.16,borderWidth:1}
const searchIds = ['pantry-search', 'food-library-search', 'doc-search']
const grouped = '.pantry-section-tabs,.food-scope,.history-controls,.nutrition-summary-mode,.nutrition-summary-tabs'
const textActions = '.text,.shopping-secondary,.row-link,.stock-settings-trigger,.meal-edit-name'
const buttons = '#main button.btn, #main button[aria-pressed=true], #main a.btn, #main .app-link, dialog button.btn, dialog a.btn, #update-notice button, #update-notice a'
const cards = '#main :is(.panel,.pantry-item,.pantry-overview,.chapter,.food-choice,.receipt-row,.pairing-card,.ingredient-row,.supplement-card,.blend-summary), #sidebar, #details, #confirm-dialog, #quick-menu, #toast'
const formInputs = 'input:is(:not([type]),[type=text],[type=number],[type=email],[type=url],[type=tel],[type=password])'
const nativeFields = '#main :is(select,textarea), dialog :is(select,textarea)'
const mountedControls = '.glass-slider-slot,.glass-flag-slot,.glass-search-slot,.glass-input-slot,.glass-date-slot,.glass-select-slot,[data-glass-popup]'
const searchIcon = <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>

function FieldSearch({input}: {input: HTMLInputElement}) {
  const id = input.dataset.searchId!
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const field = ref.current?.querySelector('input')
    if (!field) return
    const restore = document.activeElement === input
    input.removeAttribute('id')
    input.hidden = true
    if (restore) {
      field.focus({preventScroll:true})
      field.setSelectionRange(input.selectionStart,input.selectionEnd)
    }
  }, [input])
  return <div ref={ref} className="glass-search-control">
    <GlassInput id={id} type="search" defaultValue={input.value} size="lg"
      inputMode="search" autoComplete="off" spellCheck={false} placeholder={input.placeholder}
      aria-label={input.getAttribute('aria-label') || '搜索饮食手册'} start={searchIcon}
      className="bulk-search-host w-full" inputClassName="bulk-search-input"
      clearLabel="清除搜索" material="clear" tint={.74} blur={3.5} optics={searchGlass} shake={false}
      onValueChange={(_, details) => {
        if (details.reason !== 'clear-press') return
        queueMicrotask(() => ref.current?.querySelector('input')?.dispatchEvent(new Event('input',{bubbles:true})))
      }}
    />
  </div>
}

function FormInput({source}: {source: HTMLInputElement}) {
  const ref = useRef<HTMLDivElement>(null)
  const attributes = Object.fromEntries(Array.from(source.attributes)
    .filter(({name})=>(name.startsWith('data-') && name !== 'data-glass-input-claimed') || name.startsWith('aria-'))
    .map(({name,value})=>[name,value]))

  useLayoutEffect(() => {
    const input = ref.current?.querySelector('input')
    if (!input) return
    const focused = document.activeElement === source
    source.remove()
    if (!focused) return
    input.focus({preventScroll:true})
    if (source.selectionStart != null) input.setSelectionRange(source.selectionStart,source.selectionEnd)
  },[source])

  return <div ref={ref} className="glass-form-control">
    <GlassInput {...attributes} id={source.id || undefined} type={source.type}
      name={source.name || undefined} form={source.getAttribute('form') || undefined}
      required={source.required} disabled={source.disabled} readOnly={source.readOnly}
      min={source.min || undefined} max={source.max || undefined} step={source.step || undefined}
      maxLength={source.maxLength >= 0 ? source.maxLength : undefined}
      minLength={source.minLength >= 0 ? source.minLength : undefined}
      pattern={source.pattern || undefined} placeholder={source.placeholder}
      autoComplete={source.autocomplete || undefined} autoCapitalize={source.autocapitalize || undefined}
      spellCheck={source.hasAttribute('spellcheck') ? source.spellcheck : undefined}
      inputMode={(source.inputMode || undefined) as HTMLAttributes<HTMLInputElement>['inputMode']}
      defaultValue={source.value}
      inputClassName={`bulk-form-input ${source.className}`}
      className="glass-input-host w-full" material="tinted" size="lg"
      optics={fieldGlass}
      clearable={false}/>
  </div>
}

function Flag({input,label}: {input: HTMLInputElement; label: string}) {
  const [checked,setChecked] = useState(input.checked)
  const ref = useRef<HTMLSpanElement>(null)
  const toggle = input.getAttribute('role') === 'switch'
  useLayoutEffect(() => {
    const focused = document.activeElement === input
    const part = ref.current?.querySelector<HTMLElement>('[role=switch],[role=checkbox],button')
    part?.setAttribute('aria-label',label)
    const hidden = ref.current?.querySelector<HTMLInputElement>('input[type=checkbox]:not([role])')
    hidden?.setAttribute('aria-hidden','true')
    input.dataset.glassReplaced = ''
    if (focused) part?.focus({preventScroll:true})
    const sync = () => setChecked(input.checked)
    input.addEventListener('change',sync)
    return () => input.removeEventListener('change',sync)
  }, [input,label])
  const onChange = (next: boolean) => {
    input.checked = next
    setChecked(next)
    input.dispatchEvent(new Event('change',{bubbles:true}))
    if (input.checked !== next) setChecked(input.checked)
  }
  const props = {checked,onChange,label:'',disabled:input.disabled,theme:'dark' as const,color:accent,size:'md' as const}
  return <span ref={ref} className="bulk-glass-flag">{toggle ? <Switch {...props}/> : <Checkbox {...props} markColor="#0b0d0a"/>}</span>
}

const modeLens = {
  width:1, height:1,
  // Taller than the track while held or travelling, so the glass lifts out of it.
  travelWidth:.30, travelHeight:.62,
  slide:{omega:14,zeta:.55},
  drag:{omega:42,zeta:.6},
  press:{omega:24,zeta:.4},
  dispersion:.4,
  refractionScale:1.25,
  maxPixelRatio:1.5,
  previewColor:accent,
  settledColor:'#070900',
}

function ModeLens({track}: {track: HTMLElement}) {
  const selected = () => track.querySelector<HTMLElement>('[aria-pressed=true]')?.dataset.param ?? null
  const [value,setValue] = useState(selected)
  useLayoutEffect(() => {
    const update = () => setValue(selected())
    track.addEventListener('bulkplan-mode-change',update)
    update()
    return () => track.removeEventListener('bulkplan-mode-change',update)
  },[track])
  return <GlassLens value={value} tuning={modeLens}/>
}

type Surface = {id:number; source:HTMLElement; target:HTMLElement; child:ReactNode}
const surfaces = new Map<HTMLElement,Surface>()
let portalRoot: ReturnType<typeof createRoot>
let key = 0

function surface(source: HTMLElement, target: HTMLElement, child: ReactNode) {
  surfaces.set(source,{source,target,child,id:++key})
}

function slot(input: HTMLElement, className: string) {
  const host = document.createElement('span')
  host.className = className
  input.insertAdjacentElement('afterend',host)
  return host
}

export function syncGlassControls(webgl: () => boolean) {
  if (!portalRoot) {
    const mount = document.createElement('div')
    mount.className = 'glass-portal-root'
    document.body.append(mount)
    portalRoot = createRoot(mount)
  }
  let changed = false
  for (const [source, value] of surfaces) {
    if (source.isConnected && value.target.isConnected) continue
    surfaces.delete(source)
    changed = true
  }

  for (const id of searchIds) {
    const input = document.getElementById(id)
    if (!(input instanceof HTMLInputElement) || input.classList.contains('bulk-search-input') || surfaces.has(input)) continue
    input.dataset.searchId = id
    input.closest('label')?.classList.add('glass-search-label')
    surface(input,slot(input,'glass-search-slot'),<FieldSearch input={input}/>)
    changed = true
  }

  for (const input of document.querySelectorAll<HTMLInputElement>('#main input[type=date]')) {
    if (surfaces.has(input)) continue
    surface(input,slot(input,'glass-date-slot'),<DateField input={input}/>)
    changed = true
  }
  for (const select of document.querySelectorAll<HTMLSelectElement>('#main select[data-side],#main select[data-pantry-category]')) {
    if (surfaces.has(select)) continue
    surface(select,slot(select,'glass-select-slot'),<SelectField select={select}/>)
    changed = true
  }

  for (const input of document.querySelectorAll<HTMLInputElement>(`#main ${formInputs}, dialog ${formInputs}`)) {
    if (input.closest(mountedControls) || input.dataset.glassInputClaimed != null) continue
    const target = slot(input,'glass-input-slot')
    surface(target,target,<FormInput source={input}/>)
    input.dataset.glassInputClaimed = ''
    changed = true
  }

  for (const field of document.querySelectorAll<HTMLElement>(nativeFields)) {
    if (surfaces.has(field) || field.closest(mountedControls)) continue
    const host = document.createElement('span')
    host.className = 'glass-native-field'
    host.dataset.glassHost = ''
    field.replaceWith(host)
    host.append(field)
    surface(field,host,<GlassLayer material="tinted" swell={false} pull={false}/>)
    changed = true
  }

  if (webgl()) {
    const toggles = document.querySelectorAll<HTMLInputElement>('#main input[type=checkbox], dialog input[type=checkbox]')
    for (const input of toggles) {
      if (surfaces.has(input) || input.closest(mountedControls)) continue
      const label = input.getAttribute('aria-label') || input.labels?.[0]?.textContent?.trim() || '选择'
      surface(input,slot(input,'glass-flag-slot'),<Flag input={input} label={label}/>)
      changed = true
    }
  }

  for (const host of document.querySelectorAll<HTMLElement>(cards)) {
    if (surfaces.has(host) || host.parentElement?.closest('.bulk-glass-card')) continue
    host.classList.add('bulk-glass-card')
    const header = host.id === 'sidebar'
    const notice = host.id === 'toast'
    const mount = document.createElement('div')
    mount.className = 'bulk-glass-card-mount'
    host.prepend(mount)
    surface(host,mount,<GlassCard aria-hidden="true" data-glass-skip className="bulk-glass-card-surface"
      material={header||notice?'clear':'tinted'} tint={header?.4:notice?.5:.80} blur={header?8:notice?1.5:18}
      optics={header?chrome:notice?noticeGlass:cardLight}/>)
    changed = true
  }

  // The selected pill: the kit's tinted button glass (as its Subscribe button), in the pill's lime.
  // The glass sits in a child of the highlight, never on it: once glass is drawn its host's fill
  // turns transparent, and the lens reads the highlight's fill as the colour it lands in. On the
  // highlight itself the lens landed dark, with dark labels, until it left.
  for (const marker of document.querySelectorAll<HTMLElement>('[data-mode-track] .mode-lens-marker')) {
    let glass = marker.querySelector<HTMLElement>(':scope > .mode-pill-glass')
    if (!glass) {
      glass = document.createElement('span')
      glass.className = 'mode-pill-glass'
      glass.dataset.glassHost = ''
      marker.append(glass)
    }
    if (surfaces.has(glass)) continue
    surface(glass,glass,<GlassLayer material="tinted" pull={false} swell={false} optics={{cursorLight:true}}/>)
    changed = true
  }

  for (const track of document.querySelectorAll<HTMLElement>('[data-mode-track]')) {
    if (surfaces.has(track)) continue
    surface(track,track,<ModeLens track={track}/>)
    changed = true
  }

  for (const host of document.querySelectorAll<HTMLElement>(buttons)) {
    if (surfaces.has(host) || host.matches(textActions) || host.closest(mountedControls)) continue
    const isGrouped = !!host.closest(grouped)
    if (isGrouped && !host.matches('[aria-pressed=true],.active')) continue
    if (host.closest('.pantry-filters,[data-mode-track]')) continue
    host.classList.add('bulk-glass-button')
    host.dataset.glassHost = ''
    const emphasized = isGrouped || host.matches('.primary,.shopping-check')
    // Navigation tabs and the filter row hold still: their glass swells but never follows the finger.
    const fixed = !!host.closest('.nutrition-tabs,.food-filter')
    surface(host,host,<GlassLayer material="tinted" optics={emphasized?undefined:buttonGlass} pull={!fixed} disabled={host.matches(':disabled')} />)
    changed = true
  }

  const confirm = document.getElementById('confirm-slide')
  if (confirm && !surfaces.has(confirm)) {
    surface(confirm,confirm,<GlassSlideToConfirm
      className="bulk-confirm-slider"
      fillClassName="bulk-confirm-fill"
      size="md"
      hint={false}
      shimmer={false}
      onConfirm={()=>document.querySelector<HTMLButtonElement>('#confirm-continue')?.click()}
    >向右滑动恢复</GlassSlideToConfirm>)
    changed = true
  }

  // Mount in the same task as the redraw, before the browser paints: otherwise the page shows
  // one frame of its plain controls (native search, select, range) after every redraw.
  if (changed) flushSync(() => portalRoot.render([...surfaces.values()].map(({id,target,child})=>createPortal(child,target,String(id)))))
}
