import { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { Calendar, User, Tag } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Sidebar from '@/components/Sidebar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getLocale } from '@/lib/i18n/server'
import { UPDATES_CATEGORY } from '@/lib/blog-categories'
import { getMessages } from '@/lib/i18n/messages'

export async function generateMetadata(): Promise<Metadata> {
  const B = getMessages(await getLocale()).blog
  return {
    title: B.name,
    description: B.lead,
    openGraph: { title: `${B.name} | Colletro`, description: B.lead, type: 'website' },
  }
}

export default async function BlogPage() {
  const locale = await getLocale()
  const B = getMessages(locale).blog
  const posts = await prisma.blogPost.findMany({
    where: {
      published: true,
      // Colletro's news are shown under Neuheiten
      OR: [{ category: null }, { category: { not: UPDATES_CATEGORY } }],
      publishedAt: { not: null },
    },
    include: {
      author: {
        select: {
          name: true,
          image: true,
        },
      },
    },
    orderBy: {
      publishedAt: 'desc',
    },
  })

  const categories = Array.from(new Set(posts.map((p: { category: string | null }) => p.category).filter(Boolean)))

  return (
    <>
      <Sidebar />
      <Navbar />
      <main className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
        <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-7 sm:px-8 lg:px-10">
          <div className="mb-8">
            <div className="mb-2 text-sm text-[var(--text-secondary)]">{B.eyebrow}</div>
            <h1 className="text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[46px] mb-3">
              {B.name}
            </h1>
            <p className="max-w-2xl text-[var(--text-secondary)] text-lg">{B.lead}</p>
          </div>

          {posts.length === 0 ? (
            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardContent className="pt-6">
                <p className="text-[var(--text-secondary)] text-center">
                  {B.empty}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map((post: { id: string; slug: string; title: string; excerpt: string | null; featuredImage: string | null; category: string | null; publishedAt: Date | null; tags: string[]; author: { name: string | null } }) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="block hover:opacity-90 smooth-transition"
                >
                  <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)] h-full hover:border-[var(--accent-color)] smooth-transition">
                    {post.featuredImage && (
                      <div className="aspect-video w-full overflow-hidden rounded-t-lg">
                        <img
                          src={post.featuredImage}
                          alt={post.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <CardHeader>
                      <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mb-2">
                        {post.category && (
                          <span className="px-2 py-1 bg-[var(--bg-tertiary)] rounded text-[var(--accent-text)]">
                            {post.category}
                          </span>
                        )}
                      </div>
                      <CardTitle className="text-[var(--text-primary)] line-clamp-2">
                        {post.title}
                      </CardTitle>
                      {post.excerpt && (
                        <CardDescription className="text-[var(--text-secondary)] line-clamp-3">
                          {post.excerpt}
                        </CardDescription>
                      )}
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                        {post.publishedAt && (
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            <time dateTime={post.publishedAt.toISOString()}>
                              {new Date(post.publishedAt).toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-US', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                              })}
                            </time>
                          </div>
                        )}
                        {post.author.name && (
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            <span>{post.author.name}</span>
                          </div>
                        )}
                      </div>
                      {post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-3">
                          {post.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="text-xs px-2 py-0.5 bg-[var(--bg-tertiary)] text-[var(--text-secondary)] rounded"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  )
}

