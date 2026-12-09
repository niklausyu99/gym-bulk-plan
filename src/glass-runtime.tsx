import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { GlassLens } from './liquid-glass/glass-lens'
import { syncGlassControls } from './glass-controls'
import { RangeSlider } from './liquid-glass/controls/RangeSlider'

type Destination = { page: string; label: string; icon: string }

const dockLens = {
  // The settled pill fills the tab; held or travelling, the glass grows past the dock.
  width:1, height:1,
  travelWidth:.45, travelHeight:.60,
  slide:{omega:20,zeta:.83},
  drag:{omega:65,zeta:.94},
  dispersion:.32,
  maxPixelRatio:1.5,
  previewColor:'#affa01',
  settledColor:'#affa01',
}

function DockView({ destinations, page }: { destinations: Destination[]; page: string }) {
  // Keep native navigation and let the upstream lens handle its own pointer gestures.
  const value = destinations.some(item => item.page === page) ? page : ''
  return <>
    {/* Invisible: what the clear lens sees through itself, matching the dock's lit glass. */}
    <span className="dock-lens-ground" aria-hidden="true" />
    <span className="dock-lens-ring" aria-hidden="true" />
    <GlassLens value={value} disabled={!value} tuning={dockLens} />
    {destinations.map(({page, label, icon}, index) => (
      <a key={page} href={page} draggable={false}
        role="tab" aria-controls="main" aria-label={label}
        aria-selected={value === page} aria-current={value === page ? 'page' : undefined}
        tabIndex={value ? (value === page ? 0 : -1) : (index === 0 ? 0 : -1)}
        onKeyDown={event => {
          const last = destinations.length - 1
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
            : event.key === 'ArrowLeft' ? (index + last) % destinations.length
            : event.key === 'ArrowRight' ? (index + 1) % destinations.length : -1
          if (next < 0) return
          event.preventDefault()
          const target = event.currentTarget.parentElement?.querySelectorAll<HTMLAnchorElement>('a[role=tab]')[next]
          target?.focus({preventScroll:true})
          target?.click()
        }}
        onClick={event => {
          if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) renderDock(page)
        }}>
        {value === page && <span className="glass-dock-highlight" data-glass-highlight aria-hidden="true" />}
        <span className="glass-dock-icon" aria-hidden="true" dangerouslySetInnerHTML={{__html:icon}} />
      </a>
    ))}
  </>
}

let dockRoot: Root | undefined
let dockOptions: Destination[] = []
let currentPage = ''
function renderDock(page: string) {
  if (currentPage === page) return
  currentPage = page
  dockRoot?.render(<DockView destinations={dockOptions} page={page} />)
}

function updateDock(dock: HTMLElement, id?: string) {
  const fallback = [...dock.querySelectorAll<HTMLAnchorElement>('a[href]')]
  const page = id ? '#' + id : fallback.find(link => link.hasAttribute('aria-current'))?.getAttribute('href') ?? ''
  if (!dockRoot) {
    if (!fallback.length) return
    dockOptions = fallback.map(link => ({
      page: link.getAttribute('href')!,
      label: link.getAttribute('aria-label')!,
      icon: link.innerHTML,
    }))
    dock.dataset.glassComponent = 'lens'
    dock.setAttribute('role', 'tablist')
    dockRoot = createRoot(dock)
    dockRoot.render(<DockView destinations={dockOptions} page={page} />)
    currentPage = page
    return
  }
  renderDock(page)
}

type SliderMount = {
  root: Root
  pointer: number | null
  start: string
  released: number
  timer?: ReturnType<typeof setTimeout>
}
const sliders = new Map<HTMLInputElement, SliderMount>()
let canDraw: boolean | undefined

function supportsGlassSlider() {
  if (canDraw !== undefined) return canDraw
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    canDraw = !!context
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    canDraw = false
  }
  return canDraw
}

function emit(input: HTMLInputElement, event: 'input' | 'change') {
  input.dispatchEvent(new Event(event, {bubbles: true}))
}

function StockSlider({input, slider, label}: {input: HTMLInputElement; slider: SliderMount; label: string}) {
  const [value, setValue] = useState(Number(input.value))
  const control = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { input.hidden = true }, [input])
  useLayoutEffect(() => {
    if (input.hasAttribute('data-relative-range')) {
      const text = input.getAttribute('aria-valuetext')
      const thumb = control.current?.querySelector('input[type=range]')
      if (text) thumb?.setAttribute('aria-valuetext',text)
    }
  },[input,value])

  const finish = (event: PointerEvent, cancelled: boolean) => {
    if (slider.pointer !== event.pointerId) return
    slider.pointer = null
    if (cancelled) {
      if (input.value !== slider.start) {
        input.value = slider.start
        setValue(Number(slider.start))
        emit(input, 'input')
      }
      return
    }
    slider.released = performance.now()
    if (input.value !== slider.start) emit(input, 'change')
  }

  return <div ref={control} onPointerDownCapture={event => {
    if (slider.pointer !== null || event.button !== 0) return
    slider.pointer = event.pointerId
    slider.start = input.value
  }}
  onPointerUp={event => finish(event,false)}
  onPointerCancel={event => finish(event,true)}
  onLostPointerCapture={event => finish(event,true)}>
    <RangeSlider
      value={value}
      min={Number(input.min)}
      max={Number(input.max)}
      step={Number(input.step)}
      label={label}
      showValue={false}
      size="md"
      theme="dark"
      color="#affa01"
      rimIntensity={.25}
      dispersion={.04}
      restFrost={.9}
      onChange={next => {
        if (Number(input.value) === next) return
        setValue(next)
        input.value = String(next)
        emit(input, 'input')
        if (slider.pointer === null) emit(input, 'change')
      }}
    />
  </div>
}

function mountSliders() {
  for (const [input, slider] of sliders) {
    if (input.isConnected) continue
    clearTimeout(slider.timer)
    slider.root.unmount()
    sliders.delete(input)
  }
  const inputs = document.querySelectorAll<HTMLInputElement>('input.glass-range')
  if (!inputs.length || !supportsGlassSlider()) return

  for (const input of inputs) {
    if (sliders.has(input)) continue
    const host = document.createElement('div')
    host.className = 'glass-slider-slot'
    const label = input.closest('label.field')
    const anchor = label || input
    anchor.insertAdjacentElement('afterend', host)
    const slider: SliderMount = {root:createRoot(host), pointer:null, start:input.value, released:0}
    sliders.set(input, slider)
    slider.root.render(
      <StockSlider input={input} slider={slider} label={input.getAttribute('aria-label') || label?.textContent?.trim() || '数量'} />
    )
  }
}

function refreshAfterRelease(input: HTMLInputElement, refresh: () => void) {
  const slider = sliders.get(input)
  if (!slider) {
    refresh()
    return
  }
  clearTimeout(slider.timer)
  const finish = () => {
    if (!input.isConnected) return
    // Storage commits on pointerup. Preserve the mounted lens long enough to settle.
    const mounts = [...sliders.values()]
    const previousRelease = Math.max(...mounts.map(mount => mount.released))
    const remaining = previousRelease ? 460 - (performance.now() - previousRelease) : 0
    if (mounts.some(mount => mount.pointer !== null) || remaining > 0) {
      slider.timer = setTimeout(finish, Math.max(40,remaining))
      return
    }
    refresh()
  }
  finish()
}

let toggleTimer: ReturnType<typeof setTimeout>
function refreshAfterToggle(input: HTMLInputElement, refresh: () => void) {
  if (input.dataset.glassReplaced == null || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    refresh()
    return
  }
  clearTimeout(toggleTimer)
  // Let the checked mark or switch knob finish before replacing its canvas.
  const settle = input.getAttribute('role') === 'switch' ? 520 : 420
  toggleTimer = setTimeout(() => {if (input.isConnected) refresh()},settle)
}

const app = Object.assign(window, {BulkGlass: {updateDock, refreshAfterRelease, refreshAfterToggle}})
const dock = document.querySelector<HTMLElement>('#mobile-nav')
if (dock) app.BulkGlass.updateDock(dock)
function syncControls(){mountSliders();syncGlassControls(supportsGlassSlider)}
window.addEventListener('bulkplan-render', syncControls)
const observer = new MutationObserver(syncControls)
for (const target of document.querySelectorAll('#dialog-content,#confirm-dialog,#toast,#update-notice')) {
  observer.observe(target, {childList:true, subtree:true})
}
syncControls()
