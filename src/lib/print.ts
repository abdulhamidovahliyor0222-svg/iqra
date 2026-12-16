/**
 * Print one certificate card, not the whole app. The class on <body> tells the print stylesheet in
 * index.css to show only `.cert-card`, so a phone or laptop produces a clean A4 page.
 */
export function printCertificate(): void {
  document.body.classList.add('cert-print')
  const cleanup = () => {
    document.body.classList.remove('cert-print')
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)
  window.setTimeout(() => window.print(), 80)
  window.setTimeout(cleanup, 10_000)
}
