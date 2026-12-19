'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ArrowLeft, User, Lock, Trophy, CheckCircle2 } from 'lucide-react'
import Sidebar from '@/components/Sidebar'
import Navbar from '@/components/Navbar'
import { parseTags, getTagColor } from '@/lib/tags'
import { getBadgeEmoji } from '@/lib/badges'

interface Collection {
  id: string
  name: string
  description: string | null
  category: string | null
  coverImage: string | null
  tags: string
  ownedItems: number
  totalItems: number
  progress: number
}

interface PublicProfile {
  id: string
  name: string
  email: string
  image: string | null
  isVerified: boolean
  badge: string | null
  bio: string | null
  bannerImage: string | null
  profileTheme: string | null
  topCollections: Collection[]
  totalCollections: number
  totalItems: number
  totalOwnedItems: number
  isPrivate?: boolean
}

export default function PublicProfilePage() {
  const params = useParams()
  const router = useRouter()
  const { data: session } = useSession()
  const userId = params.userId as string
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (userId) {
      fetchProfile()
    }
  }, [userId])

  const fetchProfile = async () => {
    try {
      const res = await fetch(`/api/profile/${userId}`)
      if (res.ok) {
        const data = await res.json()
        setProfile(data)
      } else if (res.status === 404) {
        setProfile(null)
      }
    } catch (error) {
      console.error('Error fetching profile:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <>
        <Sidebar />
        <Navbar />
        <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
          <div className="container mx-auto px-6 py-8">
            <div className="text-center text-[var(--text-secondary)]">Loading profile...</div>
          </div>
        </div>
      </>
    )
  }

  if (!profile) {
    return (
      <>
        <Sidebar />
        <Navbar />
        <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
          <div className="container mx-auto px-6 py-8">
            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardContent className="py-16 text-center">
                <User className="mx-auto h-16 w-16 text-[var(--bg-hover)] mb-6" />
                <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
                  Profile not found
                </h3>
                <p className="text-[var(--text-secondary)]">
                  This profile doesn't exist or is private.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </>
    )
  }

  if (profile.isPrivate) {
    return (
      <>
        <Sidebar />
        <Navbar />
        <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
          <div className="container mx-auto px-6 py-8">
            <div className="mb-10">
              <div className="flex items-center gap-4 mb-6">
                <Button
                  variant="ghost"
                  onClick={() => router.push('/')}
                  className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
              </div>
            </div>
            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardContent className="py-16 text-center">
                <Lock className="mx-auto h-16 w-16 text-[var(--bg-hover)] mb-6" />
                <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
                  Private Profile
                </h3>
                <p className="text-[var(--text-secondary)]">
                  This profile is set to private.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </>
    )
  }

  // Parse profile theme
  let themeStyles: React.CSSProperties = {}
  let cardClassName = 'bg-[var(--bg-secondary)] border-[var(--border-color)]'
  let fontSizeClass = ''
  
  try {
    const theme = profile.profileTheme ? (typeof profile.profileTheme === 'string' ? JSON.parse(profile.profileTheme) : profile.profileTheme) : {}
    
    // Background style
    if (theme.backgroundGradient) {
      themeStyles.background = theme.backgroundGradient
    } else if (theme.backgroundColor) {
      themeStyles.backgroundColor = theme.backgroundColor
    }
    
    // Card style
    if (theme.cardStyle === 'minimal') {
      cardClassName = 'bg-transparent border-none'
    } else if (theme.cardStyle === 'bordered') {
      cardClassName = 'bg-[var(--bg-secondary)] border-2 border-[var(--accent-color)]'
    }
    
    // Font size
    if (theme.fontSize === 'small') {
      fontSizeClass = 'text-sm'
    } else if (theme.fontSize === 'large') {
      fontSizeClass = 'text-lg'
    }
  } catch (e) {
    // Invalid theme, use defaults
  }

  return (
    <>
      <Sidebar />
      <Navbar />
      <div className="min-h-screen lg:ml-64" style={themeStyles}>
        <div className="container mx-auto px-6 py-8">
          <div className="mb-10">
            <div className="flex items-center gap-4 mb-6">
              <Button
                variant="ghost"
                onClick={() => router.push('/')}
                className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            </div>
          </div>

          <div className="max-w-4xl">
            {/* Profile Header with Banner */}
            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)] mb-6 overflow-hidden">
              {profile.bannerImage && (
                <div 
                  className="w-full h-48 bg-cover bg-center"
                  style={{ backgroundImage: `url(${profile.bannerImage})` }}
                />
              )}
              <CardContent className="p-6">
                <div className="flex items-start gap-6">
                  {profile.image ? (
                    <img
                      src={profile.image}
                      alt={profile.name}
                      className={`w-24 h-24 rounded-full border-2 border-[var(--border-hover)] ${profile.bannerImage ? '-mt-12 bg-[var(--bg-secondary)] p-1' : ''}`}
                    />
                  ) : (
                    <div className={`w-24 h-24 rounded-full bg-[var(--bg-tertiary)] border-2 border-[var(--border-hover)] flex items-center justify-center ${profile.bannerImage ? '-mt-12 bg-[var(--bg-secondary)]' : ''}`}>
                      <span className="text-3xl font-semibold text-[var(--text-primary)]">
                        {profile.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h1 className="text-3xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        {profile.badge && (
                          <span className="text-2xl">{getBadgeEmoji(profile.badge) || profile.badge}</span>
                        )}
                        {profile.name}
                        {profile.isVerified && (
                          <span title="Verified account">
                            <CheckCircle2 className="h-6 w-6 text-[var(--info-color)] flex-shrink-0" />
                          </span>
                        )}
                      </h1>
                    </div>
                    {profile.bio && (
                      <p className="text-[var(--text-secondary)] mb-4 leading-relaxed">
                        {profile.bio}
                      </p>
                    )}
                    <div className="grid grid-cols-3 gap-4 mt-4">
                      <div>
                        <div className="text-sm text-[var(--text-secondary)]">Collections</div>
                        <div className="text-2xl font-semibold text-[var(--text-primary)]">
                          {profile.totalCollections}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm text-[var(--text-secondary)]">Total Items</div>
                        <div className="text-2xl font-semibold text-[var(--text-primary)]">
                          {profile.totalItems}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm text-[var(--text-secondary)]">Owned</div>
                        <div className="text-2xl font-semibold text-[var(--text-primary)]">
                          {profile.totalOwnedItems}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Top Collections */}
            {profile.topCollections.length > 0 ? (
              <Card className={cardClassName}>
                <CardHeader>
                  <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-[var(--accent-text)]" />
                    Top Collections
                  </CardTitle>
                  <CardDescription className="text-[var(--text-secondary)]">
                    Showcasing the top 3 collections by owned items
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {profile.topCollections.map((collection) => (
                      <div
                        key={collection.id}
                        className="bg-[var(--bg-tertiary)] rounded-lg overflow-hidden hover:border-[var(--accent-color)]/50 border border-[var(--border-hover)] smooth-transition cursor-pointer"
                        onClick={() => router.push(`/collections/${collection.id}`)}
                      >
                        {collection.coverImage && (
                          <div className="w-full h-48 overflow-hidden bg-[var(--bg-secondary)]">
                            <img
                              src={collection.coverImage}
                              alt={collection.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="p-4">
                          <h3 className="font-semibold text-[var(--text-primary)] mb-2">
                            {collection.name}
                          </h3>
                          {collection.category && (
                            <span className="text-xs text-[var(--text-secondary)] bg-[var(--bg-secondary)] px-2 py-1 rounded-md mb-2 inline-block">
                              {collection.category}
                            </span>
                          )}
                          {(() => {
                            const tags = parseTags(collection.tags || '[]')
                            return tags.length > 0 && (
                              <div className="flex flex-wrap gap-1 mb-3">
                                {tags.slice(0, 2).map((tag) => {
                                  const colors = getTagColor(tag)
                                  return (
                                    <span
                                      key={tag}
                                      className="inline-flex items-center px-2 py-0.5 text-xs rounded-full border"
                                      style={{
                                        backgroundColor: colors.bg,
                                        color: colors.text,
                                        borderColor: colors.border,
                                      }}
                                    >
                                      {tag}
                                    </span>
                                  )
                                })}
                              </div>
                            )
                          })()}
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-[var(--text-secondary)]">Progress</span>
                              <span className="font-semibold text-[var(--text-primary)]">
                                {collection.progress}%
                              </span>
                            </div>
                            <Progress value={collection.progress} className="h-2 bg-[var(--bg-secondary)]" />
                            <div className="text-xs text-[var(--text-secondary)] text-center">
                              {collection.ownedItems} / {collection.totalItems} items
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
                <CardContent className="py-16 text-center">
                  <Trophy className="mx-auto h-16 w-16 text-[var(--bg-hover)] mb-6" />
                  <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
                    No collections yet
                  </h3>
                  <p className="text-[var(--text-secondary)]">
                    This user hasn't created any collections.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

