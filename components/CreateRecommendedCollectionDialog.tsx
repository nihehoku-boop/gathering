'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { stringifyTags } from '@/lib/tags'
import TagSelector from '@/components/TagSelector'
import { ITEM_TEMPLATES } from '@/lib/item-templates'
import { AVAILABLE_CATEGORIES } from '@/lib/categories'
import { X } from 'lucide-react'
import ImageUpload from './ImageUpload'
import { useToast } from '@/components/Toaster'

interface CreateRecommendedCollectionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export default function CreateRecommendedCollectionDialog({
  open,
  onOpenChange,
  onSuccess,
}: CreateRecommendedCollectionDialogProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [template, setTemplate] = useState<string>('custom')
  const [coverImage, setCoverImage] = useState('')
  const [coverImageFit, setCoverImageFit] = useState<string>('cover')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [isPublic, setIsPublic] = useState(false)
  const [loading, setLoading] = useState(false)
  const toast = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const res = await fetch('/api/recommended-collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name, 
          description: description ? description.trim() : null, 
          category: category ? category.trim() : null,
          template: template || 'custom',
          coverImage: coverImage ? coverImage.trim() : null,
          coverImageFit: coverImageFit || 'cover',
          tags: stringifyTags(selectedTags),
          isPublic,
        }),
      })

      if (res.ok) {
        setName('')
        setDescription('')
        setCategory('')
        setTemplate('custom')
        setCoverImage('')
        setSelectedTags([])
        onOpenChange(false)
        onSuccess()
        // Dispatch event to notify RecommendedCollectionsList to refresh
        window.dispatchEvent(new CustomEvent('recommendedCollectionsUpdated'))
      } else {
        const error = await res.json()
        toast.error(error.error || 'Failed to create collection')
      }
    } catch (error) {
      console.error('Error creating collection:', error)
      toast.error('An error occurred while creating the collection')
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md bg-[var(--bg-secondary)] border-[var(--border-color)] max-h-[90vh] flex flex-col">
        <CardHeader className="flex-shrink-0">
          <CardTitle className="text-[var(--text-primary)]">Create Recommended Collection</CardTitle>
          <CardDescription className="text-[var(--text-secondary)]">
            Add a new recommended collection that users can add to their account
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <CardContent className="space-y-4 overflow-y-auto flex-1">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-[var(--text-primary)]">Collection Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Tintin, Lucky Luke"
                required
                className="bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--info-color)] smooth-transition"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category" className="text-[var(--text-primary)]">Category</Label>
              <select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--bg-tertiary)] border border-[var(--border-hover)] rounded-md text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-color)] smooth-transition"
              >
                <option value="">Select a category</option>
                {AVAILABLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description" className="text-[var(--text-primary)]">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
                rows={3}
                className="bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--info-color)] smooth-transition"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="template" className="text-[var(--text-primary)]">Item Template</Label>
              <select
                id="template"
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--bg-tertiary)] border border-[var(--border-hover)] rounded-md text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-color)]"
              >
                {ITEM_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.icon} {t.name} - {t.description}
                  </option>
                ))}
              </select>
              <p className="text-xs text-[var(--text-muted)]">
                Choose a template to customize the fields available when editing items in this collection.
              </p>
            </div>
            <div className="space-y-2">
              <ImageUpload
                value={coverImage || null}
                onChange={(url) => setCoverImage(url || '')}
                label="Cover Image"
                aspectRatio="2/3"
                maxSize={10}
              />
              <div className="mt-2">
                <Label htmlFor="coverImage-url" className="text-sm text-[var(--text-secondary)]">Or enter URL manually</Label>
                <Input
                  id="coverImage-url"
                  type="url"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  placeholder="https://example.com/image.jpg"
                  className="bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--info-color)] smooth-transition mt-1"
                />
              </div>
              <div className="mt-2">
                <Label htmlFor="coverImageFit" className="text-sm text-[var(--text-primary)]">Image Fit</Label>
                <select
                  id="coverImageFit"
                  value={coverImageFit}
                  onChange={(e) => setCoverImageFit(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--bg-tertiary)] border border-[var(--border-hover)] rounded-md text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-color)] mt-1"
                >
                  <option value="cover">Fill (Cover) - Image fills the entire box, may be cropped</option>
                  <option value="contain">Fit (Contain) - Image fits within box, may have empty space</option>
                </select>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Choose how the cover image should be displayed in collection cards.
                </p>
              </div>
            </div>
            <TagSelector
              selectedTags={selectedTags}
              onChange={setSelectedTags}
              label="Tags"
              allowCustom={true}
            />
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isPublic"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--border-hover)] bg-[var(--bg-tertiary)] text-[var(--accent-text)] focus:ring-[var(--accent-color)]"
              />
              <Label htmlFor="isPublic" className="text-[var(--text-primary)] cursor-pointer">
                Make this collection visible to all users
              </Label>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Leave unchecked to keep it hidden until you're ready to publish
            </p>
          </CardContent>
          <CardFooter className="flex justify-end gap-2 flex-shrink-0 border-t border-[var(--border-color)]">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={loading}
              className="accent-button text-white smooth-transition"
            >
              {loading ? 'Creating...' : 'Create Collection'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}

