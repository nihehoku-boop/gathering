import { z } from 'zod'
import { sanitizeText, sanitizeEmail, sanitizeUrl, sanitizeHtml } from './sanitize'

// Helper functions for Zod transforms
const sanitizeTextTransform = (val: string) => sanitizeText(val)
const sanitizeTextMax = (maxLength: number) => (val: string) => sanitizeText(val, maxLength)
const sanitizeUrlTransform = (val: string | null | undefined) => sanitizeUrl(val)
const sanitizeUrlArrayTransform = (val: string) => sanitizeUrl(val)

// Helper to validate CUID or UUID (Prisma uses CUIDs by default)
const cuidOrUuid = z.string().refine(
  (val) => {
    if (!val || typeof val !== 'string') return false
    // UUID format: 8-4-4-4-12 hex digits with dashes
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89abAB][0-9a-f]{3}-[0-9a-f]{12}$/i
    // CUID format: starts with 'c', followed by 24 alphanumeric characters (lowercase), total 25 characters
    const cuidRegex = /^c[0-9a-z]{24}$/
    return uuidRegex.test(val) || cuidRegex.test(val)
  },
  { message: 'Must be a valid UUID or CUID' }
)

// Collection schemas
export const createCollectionSchema = z.object({
  name: z.string().min(1).max(200).trim(),
  description: z.string().max(2000).trim().nullable().optional(),
  // Colletro only has Disney comics: every collection is in Comics
  category: z.string().max(100).trim().nullable().optional().transform(() => 'Comics'),
  folderId: z.string().uuid().nullable().optional(),
  template: z.string().max(50).optional(),
  customFieldDefinitions: z.union([z.string(), z.array(z.any())]).optional(),
  coverImage: z.string().url().nullable().optional(),
  coverImageAspectRatio: z.string().max(20).nullable().optional(),
  coverImageFit: z.enum(['cover', 'contain']).optional(),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
  items: z.array(z.any()).optional(),
})

export const updateCollectionSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(2000).trim().nullable().optional(),
  category: z.string().max(100).trim().nullable().optional().transform((v) => (v === undefined ? undefined : 'Comics')),
  folderId: z.string().uuid().nullable().optional(),
  template: z.string().max(50).optional(),
  customFieldDefinitions: z.union([z.string(), z.array(z.any())]).optional(),
  coverImage: z.string().url().nullable().optional(),
  coverImageAspectRatio: z.string().max(20).nullable().optional(),
  coverImageFit: z.enum(['cover', 'contain']).optional(),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
})

// Item schemas
export const createItemSchema = z.object({
  collectionId: cuidOrUuid,
  name: z.string().min(1).max(500).trim().transform(sanitizeTextTransform),
  number: z.union([
    z.number().int().positive(),
    z.null(),
    z.undefined(),
  ]).optional().transform((val) => val ?? null),
  image: z.union([
    z.string().url(),
    z.string().startsWith('/'), // Allow local paths like /ltbcover/image.jpg
    z.string().length(0), // Allow empty string
    z.null(),
    z.undefined(),
  ]).optional().transform((val) => val && val.trim() ? sanitizeUrlTransform(val) : null),
  notes: z.string().max(5000).trim().nullable().optional().transform((val) => val ? sanitizeTextMax(5000)(val) : val),
  alternativeImages: z.array(z.string()).optional().transform((arr) => {
    if (!arr || !Array.isArray(arr) || arr.length === 0) return undefined
    // Filter valid URLs and local paths, then sanitize
    const filtered = arr
      .filter(url => url && url.trim() && (url.startsWith('/') || url.startsWith('http')))
      .map(sanitizeUrlArrayTransform)
      .filter((url): url is string => url !== null && url !== '')
    return filtered.length > 0 ? filtered : undefined
  }),
  wear: z.string().max(50).trim().nullable().optional().transform((val) => val ? sanitizeTextMax(50)(val) : val),
  personalRating: z.union([
    z.number().int().min(1).max(10),
    z.null(),
    z.undefined(),
  ]).optional().transform((val) => val ?? null),
  logDate: z.union([
    z.string(),
    z.null(),
    z.undefined(),
  ]).optional().transform((val) => val || null),
  customFields: z.union([
    z.record(z.string(), z.any()),
    z.null(),
    z.undefined(),
  ]).optional().transform((val) => val || null),
})

export const updateItemSchema = z.object({
  isOwned: z.boolean().optional(),
  name: z.string().min(1).max(500).trim().optional().transform((val) => val ? sanitizeTextTransform(val) : val),
  notes: z.string().max(5000).trim().nullable().optional().transform((val) => val ? sanitizeTextMax(5000)(val) : val),
  image: z.union([
    z.string().url(),
    z.string().startsWith('/'), // Allow local paths
    z.null(),
  ]).nullable().optional().transform((val) => val ? sanitizeUrlTransform(val) : null),
  alternativeImages: z.array(
    z.union([
      z.string().url(),
      z.string().startsWith('/'), // Allow local paths
    ])
  ).optional().transform((arr) => {
    if (!arr || !Array.isArray(arr)) return undefined
    // Filter and sanitize, removing invalid URLs
    const filtered = arr
      .map(sanitizeUrlArrayTransform)
      .filter((url): url is string => url !== null && url !== '')
    // Return undefined if array is empty after filtering
    return filtered.length > 0 ? filtered : undefined
  }),
  wear: z.string().max(50).trim().nullable().optional().transform((val) => val ? sanitizeTextMax(50)(val) : val),
  personalRating: z.number().int().min(1).max(10).nullable().optional(),
  logDate: z.string().nullable().optional(),
  customFields: z.record(z.string(), z.any()).optional(),
})

// Alias for backward compatibility
export const itemPatchSchema = updateItemSchema

export const bulkItemsSchema = z.object({
  itemIds: z.array(z.string().uuid()).min(1).max(1000),
  updates: z.object({
    isOwned: z.boolean().optional(),
  }).optional(),
})

export const createBulkItemsSchema = z.object({
  collectionId: z.string().uuid(),
  items: z.array(z.object({
    name: z.string().min(1).max(500).trim().transform(sanitizeTextTransform),
    number: z.number().int().positive().nullable().optional(),
    customFields: z.record(z.string(), z.any()).optional(),
  })).min(1).max(1000),
})

// Wishlist schemas
export const updateWishlistSchema = z.object({
  name: z.string().max(200).trim().optional(),
  description: z.string().max(2000).trim().nullable().optional(),
  isPublic: z.boolean().optional(),
})

export const addWishlistItemsSchema = z.object({
  items: z.array(z.object({
    itemId: z.string().uuid().nullable().optional(),
    collectionId: z.string().uuid().nullable().optional(),
    itemName: z.string().min(1).max(500).trim(),
    itemNumber: z.number().int().positive().nullable().optional(),
    itemImage: z.string().url().nullable().optional(),
    collectionName: z.string().max(200).trim().nullable().optional(),
    notes: z.string().max(5000).trim().nullable().optional(),
  })).min(1).max(100),
})

// Folder schemas
export const createFolderSchema = z.object({
  name: z.string().min(1).max(200).trim(),
  parentId: z.string().uuid().nullable().optional(),
})

export const updateFolderSchema = z.object({
  name: z.string().min(1).max(200).trim(),
})

// Search schema
export const searchQuerySchema = z.object({
  q: z.string().min(2).max(200).trim().transform(sanitizeTextTransform),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  page: z.coerce.number().int().min(1).default(1).optional(),
})

// Auth schemas
export const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(100),
  name: z.string().max(200).trim().optional(),
})

export const forgotPasswordSchema = z.object({
  email: z.string().email().max(255),
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  email: z.string().email().max(255),
  password: z.string().min(8).max(100),
})

// Admin schemas
export const extractFromUrlSchema = z.object({
  url: z.string().url().max(2000),
})

// Collection sync schema
export const syncCollectionSchema = z.object({
  preserveCustomizations: z.boolean().optional(),
})

// Collection share schema
export const updateCollectionShareSchema = z.object({
  isPublic: z.boolean().optional(),
})

// Collection move schema
export const moveCollectionSchema = z.object({
  folderId: z.string().uuid().nullable(),
})

// Helper function to validate request body
export async function validateRequestBody<T>(
  request: Request,
  schema: z.ZodSchema<T>
): Promise<{ success: true; data: T } | { success: false; error: string; status: number }> {
  let body: any = null
  try {
    body = await request.json()
    const data = schema.parse(body)
    return { success: true, data }
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessage = error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')
      // Log validation errors with detailed info
      if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'production') {
        console.error('[Validation Error]', {
          issues: error.issues,
          receivedBody: body ? {
            ...body,
            collectionId: body.collectionId ? {
              value: body.collectionId,
              type: typeof body.collectionId,
              length: body.collectionId.length,
              isValidUUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.collectionId || ''),
            } : 'missing',
          } : 'Failed to parse request body',
        })
      }
      return {
        success: false,
        error: errorMessage,
        status: 400,
      }
    }
    return {
      success: false,
      error: 'Invalid request body',
      status: 400,
    }
  }
}

// Helper function to validate query parameters
export function validateQueryParams<T>(
  searchParams: URLSearchParams,
  schema: z.ZodSchema<T>
): { success: true; data: T } | { success: false; error: string; status: number } {
  try {
    const params = Object.fromEntries(searchParams.entries())
    const data = schema.parse(params)
    return { success: true, data }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join(', '),
        status: 400,
      }
    }
    return {
      success: false,
      error: 'Invalid query parameters',
      status: 400,
    }
  }
}

