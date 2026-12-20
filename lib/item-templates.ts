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

export function getTemplateById(id: string | null | undefined): ItemTemplate | null {
  if (!id) return null
  return ITEM_TEMPLATES.find(t => t.id === id) || null
}

export function getTemplateFields(templateId: string | null | undefined): TemplateField[] {
  const template = getTemplateById(templateId)
  return template?.fields || []
}



