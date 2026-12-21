export interface TemplateField {
  id: string
  label: string
  type: 'text' | 'number' | 'date' | 'select' | 'textarea'
  placeholder?: string
  options?: string[] // For select fields
  required?: boolean
  min?: number // For number fields
  max?: number // For number fields
}

export interface ItemTemplate {
  id: string
  name: string
  description: string
  icon?: string
  fields: TemplateField[]
}

export const ITEM_TEMPLATES: ItemTemplate[] = [
  {
    id: 'comic-book',
    name: 'Disney comic',
    description: 'Taschenbücher, magazines, albums and specials',
    icon: '📚',
    fields: [
      { id: 'publisher', label: 'Publisher', type: 'text', placeholder: 'e.g., Egmont Ehapa' },
      { id: 'releaseDate', label: 'Release date', type: 'date' },
      { id: 'printing', label: 'Printing', type: 'select', options: ['1st printing', '2nd printing', '3rd printing', 'Later printing', 'Reprint edition'] },
      { id: 'artist', label: 'Artist', type: 'text', placeholder: 'e.g., Carl Barks, Don Rosa' },
      { id: 'writer', label: 'Writer', type: 'text', placeholder: 'Writer name' },
      { id: 'variant', label: 'Cover', type: 'select', options: ['Standard', 'Variant', 'Special edition', 'Other'] },
      { id: 'condition', label: 'Condition', type: 'select', options: ['Mint', 'Near Mint', 'Very Fine', 'Fine', 'Very Good', 'Good', 'Fair', 'Poor'] },
    ],
  },
  {
    id: 'custom',
    name: 'Custom',
    description: 'Only the standard fields, plus any you add yourself',
    icon: '📝',
    fields: [],
  },
]

/** German names, labels and placeholders; values stored on items stay as they are */
const DE: Record<string, string> = {
  'Disney comic': 'Disney-Comic',
  'Taschenbücher, magazines, albums and specials': 'Taschenbücher, Hefte, Alben und Sonderausgaben',
  Custom: 'Eigene',
  'Only the standard fields, plus any you add yourself': 'Nur die Standardfelder und die, die du selbst anlegst',
  Publisher: 'Verlag',
  'e.g., Egmont Ehapa': 'z. B. Egmont Ehapa',
  'Release date': 'Erscheinungsdatum',
  Printing: 'Auflage',
  Artist: 'Zeichner',
  'e.g., Carl Barks, Don Rosa': 'z. B. Carl Barks, Don Rosa',
  Writer: 'Autor',
  'Writer name': 'Name des Autors',
  Cover: 'Cover',
  Condition: 'Zustand',
}
const tr = (text: string | undefined, locale?: string) => (text && locale === 'de' ? DE[text] ?? text : text)

function localize(template: ItemTemplate, locale?: string): ItemTemplate {
  if (locale !== 'de') return template
  return {
    ...template,
    name: tr(template.name, locale)!,
    description: tr(template.description, locale)!,
    fields: template.fields.map((f) => ({ ...f, label: tr(f.label, locale)!, placeholder: tr(f.placeholder, locale) })),
  }
}

/** All templates with names and labels in the reader's language */
export function templatesFor(locale?: string): ItemTemplate[] {
  return ITEM_TEMPLATES.map((t) => localize(t, locale))
}

export function getTemplateById(id: string | null | undefined, locale?: string): ItemTemplate | null {
  if (!id) return null
  const template = ITEM_TEMPLATES.find(t => t.id === id)
  return template ? localize(template, locale) : null
}

export function getTemplateFields(templateId: string | null | undefined, locale?: string): TemplateField[] {
  const template = getTemplateById(templateId, locale)
  return template?.fields || []
}



