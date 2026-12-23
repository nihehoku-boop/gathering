import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { invalidateCollectionCaches } from '@/lib/server-cache'
import { isReissueCode } from '@/lib/ltb-reissues'
import { variantTitle } from '@/lib/item-stories'
import { reissueCover } from '@/lib/reissue-covers'

/** Remember which cover variant of a comic the user owns: { code: "de/LTB 598B" } or { code: null } */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const body = (await request.json().catch(() => ({}))) as { code?: unknown }
  const code = typeof body.code === 'string' && body.code.length <= 40 ? body.code : null

  const item = await prisma.item.findUnique({ where: { id }, select: { customFields: true, collectionId: true, collection: { select: { userId: true } } } })
  if (!item || item.collection.userId !== session.user.id) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  let fields: Record<string, unknown> = {}
  try {
    fields = JSON.parse(item.customFields || '{}')
  } catch {
    // replace unreadable fields
  }
  if (code) fields.coverVariant = code
  else delete fields.coverVariant
  // Reissue covers live in the database, not in the static map, so the picture travels with the item
  const image = code && isReissueCode(code) ? await reissueCover(code.slice(-4).trim()) : null
  if (image) fields.coverVariantImage = image
  else delete fields.coverVariantImage
  // Original and reissue have different titles, so the title follows the cover
  const title = code ? await variantTitle(code) : null
  if (title) fields.coverVariantTitle = title
  else delete fields.coverVariantTitle
  await prisma.item.update({ where: { id }, data: { customFields: JSON.stringify(fields) } })
  invalidateCollectionCaches(item.collectionId, session.user.id)
  return NextResponse.json({ coverVariant: code, customFields: JSON.stringify(fields) })
}
