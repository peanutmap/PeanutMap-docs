// Scalar generates Markdown asynchronously. Keep the modern ClipboardItem promise
// path inside the click gesture; use legacy selection only when the browser lacks
// or rejects that API (for example a local HTTP LAN preview).
export async function writeMarkdown(getMarkdown) {
  const markdown = Promise.resolve(getMarkdown())
  markdown.catch(() => {})
  const clipboard = navigator.clipboard
  if (clipboard) {
    try {
      if (typeof ClipboardItem !== 'undefined' && clipboard.write) {
        const blob = markdown.then(text => new Blob([text], { type: 'text/plain' }))
        blob.catch(() => {})
        await clipboard.write([new ClipboardItem({ 'text/plain': blob })])
      } else {
        await clipboard.writeText(await markdown)
      }
      return
    } catch { /* The same generated text can still use the selection path. */ }
  }
  copyWithSelection(await markdown)
}

export function copyWithSelection(text) {
  const focused = document.activeElement
  const selection = document.getSelection()
  const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index).cloneRange()) : []
  const inputSelection = focused && typeof focused.selectionStart === 'number'
    ? [focused.selectionStart, focused.selectionEnd, focused.selectionDirection] : null
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.readOnly = true
  textarea.tabIndex = -1
  textarea.setAttribute('aria-hidden', 'true')
  textarea.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;'
  document.body.append(textarea)
  try {
    textarea.focus({ preventScroll: true })
    textarea.select()
    textarea.setSelectionRange(0, textarea.value.length)
    if (!document.execCommand('copy')) throw new Error('Clipboard copy was rejected')
  } finally {
    textarea.remove()
    if (selection) {
      selection.removeAllRanges()
      for (const range of ranges) selection.addRange(range)
    }
    // Restoring document ranges can reset an input's own selection in Chromium.
    // Restore the focused control last so the two selection models do not clash.
    if (focused?.isConnected) {
      focused.focus({ preventScroll: true })
      if (inputSelection) focused.setSelectionRange(...inputSelection)
    }
  }
}
