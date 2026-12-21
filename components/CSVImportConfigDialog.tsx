'use client'

import { useI18n } from '@/lib/i18n/client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { X, Check, AlertCircle } from 'lucide-react'

interface CSVRow {
  [key: string]: string
}

interface CSVImportConfigDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  csvData: CSVRow[]
  onImport: (config: {
    collectionName: string
    description: string
    category: string
    tags: string[]
    coverImage: string
    columnMappings: {
      name: string
      number: string
      image: string
      notes: string
    }
    previewItems: Array<{
      name: string
      number: number | null
      image: string | null
      notes: string | null
    }>
  }) => void
}

export default function CSVImportConfigDialog({
  open,
  onOpenChange,
  csvData,
  onImport,
}: CSVImportConfigDialogProps) {
  const Ti = useI18n().messages.imp
  const [collectionName, setCollectionName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [tags, setTags] = useState('')
  const [coverImage, setCoverImage] = useState('')
  
  // Column mappings
  const [nameColumn, setNameColumn] = useState('')
  const [numberColumn, setNumberColumn] = useState('')
  const [imageColumn, setImageColumn] = useState('')
  const [notesColumn, setNotesColumn] = useState('')

  // Get available columns from CSV (memoize to prevent unnecessary recalculations)
  const availableColumns = csvData.length > 0 ? Object.keys(csvData[0]) : []

  useEffect(() => {
    if (!open) {
      // Reset state when dialog closes
      return
    }

    // Only auto-detect on initial open when dialog first opens with data
    if (csvData.length > 0 && availableColumns.length > 0) {
      // Auto-detect columns with more comprehensive matching
      const cols = availableColumns.map(c => c.toLowerCase().trim())
      
      // Try to find name column (more variations)
      const nameCol = availableColumns.find(c => {
        const lower = c.toLowerCase().trim()
        return [
          'name', 'title', 'item', 'item name', 'name/title', 'item name',
          'product', 'product name', 'book', 'comic', 'series', 'collection',
          'entry', 'item title', 'title/name', 'name_title', 'name-title'
        ].includes(lower)
      }) || availableColumns[0]
      
      // Try to find number column (more variations)
      const numCol = availableColumns.find(c => {
        const lower = c.toLowerCase().trim()
        return [
          'number', 'num', '#', 'no', 'nr', 'issue', 'volume', 'vol',
          'issue number', 'vol number', 'volume number', 'item number',
          'index', 'id', 'item id', 'sequence', 'order', 'position'
        ].includes(lower)
      }) || ''
      
      // Try to find image column (more variations)
      const imgCol = availableColumns.find(c => {
        const lower = c.toLowerCase().trim()
        return [
          'image', 'img', 'cover', 'cover image', 'url', 'picture', 'photo',
          'image url', 'img url', 'cover url', 'picture url', 'thumbnail',
          'thumb', 'cover image url', 'image link', 'img link', 'photo url'
        ].includes(lower)
      }) || ''
      
      // Try to find notes column (more variations)
      const notesCol = availableColumns.find(c => {
        const lower = c.toLowerCase().trim()
        return [
          'notes', 'note', 'description', 'desc', 'comment', 'comments',
          'remarks', 'details', 'info', 'information', 'summary', 'synopsis',
          'item description', 'item notes', 'item comment'
        ].includes(lower)
      }) || ''

      // Set all at once to avoid multiple renders
      setNameColumn(nameCol)
      setNumberColumn(numCol)
      setImageColumn(imgCol)
      setNotesColumn(notesCol)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]) // Only run when dialog opens/closes

  const generatePreview = () => {
    if (!nameColumn || csvData.length === 0) return []

    return csvData.slice(0, 10).map((row, index) => {
      const name = row[nameColumn] || ''
      const numberStr = numberColumn ? (row[numberColumn] || '') : ''
      
      // Try to parse number, handle various formats
      let number: number | null = null
      if (numberStr) {
        // Remove any non-numeric characters except minus sign and decimal point
        const cleaned = numberStr.toString().replace(/[^\d.-]/g, '')
        const parsed = parseFloat(cleaned)
        if (!isNaN(parsed) && isFinite(parsed)) {
          number = Math.floor(parsed) // Use integer part
        }
      }
      
      // If no number found, try to extract from name
      if (number === null && name) {
        const match = name.match(/#?\s*(\d+)/)
        if (match) {
          number = parseInt(match[1])
        }
      }
      
      const image = imageColumn ? (row[imageColumn] || '') : ''
      const notes = notesColumn ? (row[notesColumn] || '') : ''

      return {
        name: name.trim() || Ti.itemN.replace('{n}', String(index + 1)),
        number: number,
        image: image.trim() || null,
        notes: notes.trim() || null,
      }
    }).filter(item => item.name && item.name.trim().length > 0)
  }

  const generateAllItems = () => {
    if (!nameColumn || csvData.length === 0) return []

    return csvData.map((row, index) => {
      const name = row[nameColumn] || ''
      const numberStr = numberColumn ? (row[numberColumn] || '') : ''
      
      // Try to parse number, handle various formats
      let number: number | null = null
      if (numberStr) {
        // Remove any non-numeric characters except minus sign and decimal point
        const cleaned = numberStr.toString().replace(/[^\d.-]/g, '')
        const parsed = parseFloat(cleaned)
        if (!isNaN(parsed) && isFinite(parsed)) {
          number = Math.floor(parsed) // Use integer part
        }
      }
      
      // If no number found, try to extract from name
      if (number === null && name) {
        const match = name.match(/#?\s*(\d+)/)
        if (match) {
          number = parseInt(match[1])
        }
      }
      
      const image = imageColumn ? (row[imageColumn] || '') : ''
      const notes = notesColumn ? (row[notesColumn] || '') : ''

      return {
        name: name.trim() || Ti.itemN.replace('{n}', String(index + 1)),
        number: number,
        image: image.trim() || null,
        notes: notes.trim() || null,
      }
    }).filter(item => item.name && item.name.trim().length > 0)
  }

  const previewItems = generatePreview()
  const allItems = generateAllItems()
  
  // Validation warnings
  const emptyNameCount = allItems.filter(item => !item.name || item.name.trim().length === 0).length
  const duplicateNames = allItems.filter((item, index, self) => 
    item.name && self.findIndex(i => i.name === item.name) !== index
  ).length

  const handleImport = () => {
    if (!collectionName.trim()) {
      alert(Ti.nameRequired)
      return
    }

    if (!nameColumn) {
      alert(Ti.nameColumn)
      return
    }

    if (allItems.length === 0) {
      alert(Ti.noValid)
      return
    }

    if (emptyNameCount > 0) {
      const proceed = confirm(
        `Warning: ${emptyNameCount} item(s) have empty names and will be skipped. Continue?`
      )
      if (!proceed) return
    }

    const tagArray = tags.split(',').map(t => t.trim()).filter(Boolean)

    // Filter out items with empty names
    const validItems = allItems.filter(item => item.name && item.name.trim().length > 0)

    onImport({
      collectionName: collectionName.trim(),
      description: description.trim() || '',
      category: category.trim() || '',
      tags: tagArray,
      coverImage: coverImage.trim() || '',
      columnMappings: {
        name: nameColumn,
        number: numberColumn,
        image: imageColumn,
        notes: notesColumn,
      },
      previewItems: validItems,
    })
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[var(--bg-secondary)] border-[var(--border-color)]">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-[var(--text-primary)]">{Ti.csvTitle}</CardTitle>
              <CardDescription className="text-[var(--text-secondary)]">
                {Ti.csvLead}
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Collection Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">{Ti.collectionInfo}</h3>
            
            <div className="space-y-2">
              <Label htmlFor="csv-collection-name" className="text-[var(--text-primary)]">
                {Ti.collectionName} <span className="text-[var(--danger-color)]">*</span>
              </Label>
              <Input
                id="csv-collection-name"
                value={collectionName}
                onChange={(e) => setCollectionName(e.target.value)}
                placeholder={Ti.collectionNamePlaceholder}
                className="bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] smooth-transition"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="csv-description" className="text-[var(--text-primary)]">{Ti.description}</Label>
              <Input
                id="csv-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={Ti.descriptionPlaceholder}
                className="bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] smooth-transition"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="csv-category" className="text-[var(--text-primary)]">{Ti.category}</Label>
                <Input
                  id="csv-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g., Comics, Books"
                  className="bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] smooth-transition"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="csv-tags" className="text-[var(--text-primary)]">{Ti.tags}</Label>
                <Input
                  id="csv-tags"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="tag1, tag2, tag3"
                  className="bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] smooth-transition"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="csv-cover-image" className="text-[var(--text-primary)]">{Ti.coverUrl}</Label>
              <Input
                id="csv-cover-image"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://example.com/cover.jpg"
                className="bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] smooth-transition"
              />
            </div>
          </div>

          {/* Column Mappings */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">{Ti.mappings}</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Select which CSV columns correspond to each field. Found {csvData.length} rows with {availableColumns.length} columns.
            </p>
            {availableColumns.length > 0 && (
              <div className="text-xs text-[var(--text-muted)] bg-[var(--bg-tertiary)] p-2 rounded border border-[var(--border-hover)]">
                <strong>{Ti.available}</strong> {availableColumns.join(', ')}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name-column" className="text-[var(--text-primary)]">
                  {Ti.itemNameColumn} <span className="text-[var(--danger-color)]">*</span>
                </Label>
                <select
                  id="name-column"
                  value={nameColumn}
                  onChange={(e) => setNameColumn(e.target.value)}
                  className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-hover)] text-[var(--text-primary)] rounded-lg px-3 py-2 text-sm focus:border-[var(--accent-color)] focus:outline-none"
                >
                  <option value="">{Ti.selectColumn}</option>
                  {availableColumns.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="number-column" className="text-[var(--text-primary)]">{Ti.numberColumn}</Label>
                <select
                  id="number-column"
                  value={numberColumn}
                  onChange={(e) => setNumberColumn(e.target.value)}
                  className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-hover)] text-[var(--text-primary)] rounded-lg px-3 py-2 text-sm focus:border-[var(--accent-color)] focus:outline-none"
                >
                  <option value="">{Ti.none}</option>
                  {availableColumns.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="image-column" className="text-[var(--text-primary)]">{Ti.imageColumn}</Label>
                <select
                  id="image-column"
                  value={imageColumn}
                  onChange={(e) => setImageColumn(e.target.value)}
                  className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-hover)] text-[var(--text-primary)] rounded-lg px-3 py-2 text-sm focus:border-[var(--accent-color)] focus:outline-none"
                >
                  <option value="">{Ti.none}</option>
                  {availableColumns.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes-column" className="text-[var(--text-primary)]">{Ti.notesColumn}</Label>
                <select
                  id="notes-column"
                  value={notesColumn}
                  onChange={(e) => setNotesColumn(e.target.value)}
                  className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-hover)] text-[var(--text-primary)] rounded-lg px-3 py-2 text-sm focus:border-[var(--accent-color)] focus:outline-none"
                >
                  <option value="">{Ti.none}</option>
                  {availableColumns.map(col => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Preview */}
          {previewItems.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">{Ti.preview}</h3>
                <span className="text-sm text-[var(--text-secondary)]">
                  {Ti.showingFirst.replace('{n}', String(allItems.length))}
                </span>
              </div>
              <div className="bg-[var(--bg-tertiary)] rounded-lg border border-[var(--border-hover)] p-4 max-h-64 overflow-y-auto">
                <div className="space-y-2">
                  {previewItems.map((item, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-2 bg-[var(--bg-secondary)] rounded border border-[var(--border-hover)]"
                    >
                      {item.number !== null && (
                        <span className="text-xs text-[var(--text-secondary)] min-w-[3rem]">#{item.number}</span>
                      )}
                      <span className="text-sm text-[var(--text-primary)] flex-1">{item.name}</span>
                      {item.image && (
                        <span className="text-xs text-[var(--text-muted)] truncate max-w-[100px]" title={item.image}>
                          📷
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Validation Warnings */}
          <div className="space-y-2">
            {!nameColumn && (
              <div className="flex items-center gap-2 p-3 bg-[#E5484D]/10 border border-[var(--danger-color)] rounded-lg">
                <AlertCircle className="h-4 w-4 text-[var(--danger-color)]" />
                <span className="text-sm text-[var(--danger-color)]">
                  {Ti.nameColumn}
                </span>
              </div>
            )}
            {nameColumn && emptyNameCount > 0 && (
              <div className="flex items-center gap-2 p-3 bg-[#FFA94D]/10 border border-[var(--warning-color)] rounded-lg">
                <AlertCircle className="h-4 w-4 text-[var(--warning-color)]" />
                <span className="text-sm text-[var(--warning-color)]">
                  Warning: {emptyNameCount} item(s) have empty names and will be skipped
                </span>
              </div>
            )}
            {nameColumn && duplicateNames > 0 && (
              <div className="flex items-center gap-2 p-3 bg-[#FFA94D]/10 border border-[var(--warning-color)] rounded-lg">
                <AlertCircle className="h-4 w-4 text-[var(--warning-color)]" />
                <span className="text-sm text-[var(--warning-color)]">
                  Note: {duplicateNames} duplicate item name(s) found (this is allowed)
                </span>
              </div>
            )}
            {nameColumn && allItems.length === 0 && (
              <div className="flex items-center gap-2 p-3 bg-[#E5484D]/10 border border-[var(--danger-color)] rounded-lg">
                <AlertCircle className="h-4 w-4 text-[var(--danger-color)]" />
                <span className="text-sm text-[var(--danger-color)]">
                  {Ti.noValid}
                </span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-color)]">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition rounded-full"
            >
              {Ti.cancel}
            </Button>
            <Button
              onClick={handleImport}
              disabled={!collectionName.trim() || !nameColumn}
              className="accent-button text-white smooth-transition rounded-full"
            >
              <Check className="mr-2 h-4 w-4" />
              {Ti.importN.replace('{n}', String(allItems.length))}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

