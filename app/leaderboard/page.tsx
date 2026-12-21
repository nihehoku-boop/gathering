'use client'

import { useI18n } from '@/lib/i18n/client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Trophy, Medal, Award, ArrowLeft, Crown, CheckCircle2 } from 'lucide-react'
import Sidebar from '@/components/Sidebar'
import Navbar from '@/components/Navbar'
import { getBadgeEmoji } from '@/lib/badges'

interface LeaderboardEntry {
  id: string
  name: string
  image: string | null
  isVerified: boolean
  badge: string | null
  totalItems: number
  ownedItems: number
}

export default function LeaderboardPage() {
  const Tm = useI18n().messages.misc
  const router = useRouter()
  const { data: session } = useSession()
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchLeaderboard()
  }, [])

  const fetchLeaderboard = async () => {
    try {
      const res = await fetch('/api/leaderboard')
      if (res.ok) {
        const data = await res.json()
        setLeaderboard(data)
      }
    } catch (error) {
      console.error('Error fetching leaderboard:', error)
    } finally {
      setLoading(false)
    }
  }

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="h-6 w-6 text-[#FFD700]" />
      case 2:
        return <Medal className="h-6 w-6 text-[#C0C0C0]" />
      case 3:
        return <Medal className="h-6 w-6 text-[#B87333]" />
      default:
        return <span className="text-lg font-semibold text-[var(--text-secondary)] w-6 text-center">{rank}</span>
    }
  }

  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-[color-mix(in_srgb,var(--accent-color)_14%,var(--bg-secondary))] border-[var(--accent-color)]'
      case 2:
        return 'bg-[var(--bg-secondary)] border-[#C0C0C0]'
      case 3:
        return 'bg-[var(--bg-secondary)] border-[#B87333]'
      default:
        return 'bg-[var(--bg-secondary)] border-[var(--border-color)]'
    }
  }

  const currentUserRank = leaderboard.findIndex(
    (entry) => entry.id === session?.user?.id
  ) + 1

  return (
    <>
      <Sidebar />
      <Navbar />
      <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
        <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-7 sm:px-8 lg:px-10">
          <div className="mb-6 sm:mb-10">
            <div className="flex items-center gap-2 sm:gap-4 mb-4 sm:mb-6">
              <Button
                variant="ghost"
                onClick={() => router.push('/')}
                className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition min-h-[44px] min-w-[44px]"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">{Tm.back}</span>
              </Button>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
              <h1 className="text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[46px]">{Tm.leaderboard}</h1>
            </div>
            <p className="text-sm sm:text-base lg:text-lg text-[var(--text-secondary)] mb-6 sm:mb-10">
              {Tm.leaderLead}
            </p>
          </div>

          {loading ? (
            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardContent className="py-16 text-center">
                <div className="text-[var(--text-secondary)]">{Tm.leaderLoading}</div>
              </CardContent>
            </Card>
          ) : leaderboard.length === 0 ? (
            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardContent className="py-16 text-center">
                <Trophy className="mx-auto mb-6 h-14 w-14 text-[var(--text-muted)]" />
                <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
                  {Tm.noRankings}
                </h3>
                <p className="text-[var(--text-secondary)]">
                  {Tm.noRankingsBody}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="max-w-4xl space-y-4">
              {session && currentUserRank > 0 && (
                <Card className={`bg-[var(--bg-secondary)] border-2 ${getRankColor(currentUserRank)}`}>
                  <CardHeader>
                    <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
                      <Award className="h-5 w-5 text-[var(--accent-text)]" />
                      {Tm.yourRank}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center w-12 h-12">
                        {getRankIcon(currentUserRank)}
                      </div>
                      <div className="flex-1">
                        <div className="font-semibold text-[var(--text-primary)] text-lg flex items-center gap-2">
                          {leaderboard[currentUserRank - 1].name}
                          {leaderboard[currentUserRank - 1].isVerified && (
                            <span title={Tm.verified}>
                              <CheckCircle2 className="h-5 w-5 text-[var(--info-color)] flex-shrink-0" />
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]">
                          {Tm.itemsOwned.replace('{owned}', String(leaderboard[currentUserRank - 1].ownedItems)).replace('{total}', String(leaderboard[currentUserRank - 1].totalItems))}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-[var(--accent-text)]">
                          #{currentUserRank}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
                <CardHeader>
                  <CardTitle className="text-[var(--text-primary)]">{Tm.topCollectors}</CardTitle>
                  <CardDescription className="text-[var(--text-secondary)]">
                    {Tm.rankedBy}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {leaderboard.map((entry, index) => {
                      const rank = index + 1
                      const isCurrentUser = entry.id === session?.user?.id
                      const progress = entry.totalItems > 0 
                        ? Math.round((entry.ownedItems / entry.totalItems) * 100) 
                        : 0

                      return (
                        <div
                          key={entry.id}
                          className={`flex items-center gap-4 p-4 rounded-lg border transition-colors ${
                            isCurrentUser
                              ? 'bg-[var(--accent-color)]/10 border-[var(--accent-color)]/50'
                              : getRankColor(rank)
                          }`}
                        >
                          <div className="flex items-center justify-center w-10 h-10 flex-shrink-0">
                            {getRankIcon(rank)}
                          </div>
                          {entry.image ? (
                            <img
                              src={entry.image}
                              alt={entry.name}
                              className="w-10 h-10 rounded-full border-2 border-[var(--border-hover)] flex-shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[var(--bg-tertiary)] border-2 border-[var(--border-hover)] flex items-center justify-center flex-shrink-0">
                              <span className="text-sm font-semibold text-[var(--text-primary)]">
                                {entry.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className={`font-semibold truncate flex items-center gap-1.5 ${
                                isCurrentUser ? 'text-[var(--accent-text)]' : 'text-[var(--text-primary)]'
                              }`}>
                                {entry.badge && (
                                  <span className="text-base flex-shrink-0">{getBadgeEmoji(entry.badge) || entry.badge}</span>
                                )}
                                <button
                                  onClick={() => router.push(`/profile/${entry.id}`)}
                                  className="hover:underline"
                                >
                                  {entry.name}
                                </button>
                                {entry.isVerified && (
                                  <span title={Tm.verified}>
                                    <CheckCircle2 className="h-4 w-4 text-[var(--info-color)] flex-shrink-0" />
                                  </span>
                                )}
                                {isCurrentUser && (
                                  <span className="ml-2 text-xs text-[var(--text-secondary)]">{Tm.you}</span>
                                )}
                              </div>
                            </div>
                            <div className="text-sm text-[var(--text-secondary)]">
                              {Tm.itemsOwned.replace('{owned}', String(entry.ownedItems)).replace('{total}', String(entry.totalItems))}
                            </div>
                            <div className="mt-1 w-full bg-[var(--bg-tertiary)] rounded-full h-1.5 overflow-hidden">
                              <div
                                className="h-full bg-[var(--accent-color)] smooth-transition"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className="text-xl font-bold text-[var(--text-primary)]">
                              {entry.ownedItems}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)]">
                              items
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

