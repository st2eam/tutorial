const controls = [
  'a[href]', 'button', 'summary', 'input:not([type="hidden"])', 'select', 'textarea',
  '[data-slot="switch-label"]', '.score-font-import', '.interactive-score-canvas', '.score-player-notation',
].join(',')

export function observeTouchFeedback() {
  let pressing: { element: Element; pointerId: number } | undefined

  function release() {
    pressing?.element.removeAttribute('data-control-pressed')
    pressing = undefined
  }

  function press(event: PointerEvent) {
    if (event.pointerType !== 'touch' || !event.isPrimary || !(event.target instanceof Element)) return
    const target = event.target.closest(controls)
    if (!target || target.closest('[aria-disabled="true"]') || target.matches(':disabled')
      || (target instanceof HTMLLabelElement && target.control?.matches(':disabled'))) return
    release()
    const element = target.matches('input, textarea')
      ? target.closest('.topic-composer, .beui-field, [data-slot="input-field"]') ?? target
      : target
    pressing = { element, pointerId: event.pointerId }
    element.setAttribute('data-control-pressed', '')
  }

  function finish(event: PointerEvent) {
    if (event.pointerId === pressing?.pointerId) release()
  }

  const options = { capture: true, passive: true }
  window.addEventListener('pointerdown', press, options)
  window.addEventListener('pointerup', finish, options)
  window.addEventListener('pointercancel', finish, options)
  window.addEventListener('blur', release)
  return () => {
    release()
    window.removeEventListener('pointerdown', press, options)
    window.removeEventListener('pointerup', finish, options)
    window.removeEventListener('pointercancel', finish, options)
    window.removeEventListener('blur', release)
  }
}
