/*
 * lib/arabic-key.ts
 * Arabic name matching and phone normalisation, shared by the admin JSON
 * import (lib/point-json.ts) and scripts/seed-car-washes.ts. No imports, so
 * it runs in the browser, on the server, and under tsx.
 */

/**
 * Arabic name key: drop diacritics and tatweel, unify أ/إ/آ/ٱ → ا, ة → ه, ى → ي,
 * ئ → ي and ؤ → و, drop a bare ء (so شاطئ = شاطىء),
 * drop the article ال from each word, collapse spaces, and drop a leading
 * place word (حي / مدينة / محافظة / منطقة).
 */
export function arabicKey(value: string): string {
  const words = value
    .normalize('NFKC')
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/ـ/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ئ/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ء/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.startsWith('ال') && w.length > 3 ? w.slice(2) : w))
  if (words.length > 1 && ['حي', 'مدينه', 'محافظه', 'منطقه'].includes(words[0])) words.shift()
  return words.join(' ')
}

/** Saudi numbers to E.164 (+9665XXXXXXXX); other inputs keep their digits with a +. */
export function toE164(value: string): string | null {
  let digits = (value || '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('05') && digits.length === 10) digits = '966' + digits.slice(1)
  else if (digits.startsWith('5') && digits.length === 9) digits = '966' + digits
  return digits.length >= 8 ? `+${digits}` : null
}
