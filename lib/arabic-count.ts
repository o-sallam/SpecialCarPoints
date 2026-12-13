/*
 * lib/arabic-count.ts
 * Picks the right Arabic noun form for a count: 1 نقطة, 2 نقطتان,
 * 3–10 نقاط, 11+ نقطة (Intl plural categories one/two/few/many/other).
 */

export interface NounForms {
  /** 1, 0 and 11+ (one / zero / many / other) */
  singular: string
  /** 2 */
  dual: string
  /** 3–10 */
  plural: string
}

const rules = typeof Intl !== 'undefined' ? new Intl.PluralRules('ar') : null

export function arabicNoun(count: number, forms: NounForms): string {
  const category = rules ? rules.select(count) : count === 2 ? 'two' : count >= 3 && count <= 10 ? 'few' : 'other'
  if (category === 'two') return forms.dual
  if (category === 'few') return forms.plural
  return forms.singular
}

export const NOUNS = {
  point: { singular: 'نقطة', dual: 'نقطتان', plural: 'نقاط' },
  /** after a noun or preposition the dual is genitive: «إضافة نقطتين» */
  pointGenitive: { singular: 'نقطة', dual: 'نقطتين', plural: 'نقاط' },
  salePoint: { singular: 'نقطة بيع', dual: 'نقطتا بيع', plural: 'نقاط بيع' },
  carWash: { singular: 'مغسلة', dual: 'مغسلتان', plural: 'مغاسل' },
  region: { singular: 'منطقة', dual: 'منطقتان', plural: 'مناطق' },
  /** after «في» the dual is genitive: «في منطقتين» */
  regionAfterFi: { singular: 'منطقة', dual: 'منطقتين', plural: 'مناطق' },
} satisfies Record<string, NounForms>
