'use client'

import { useEffect, useState } from 'react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { List, Users, BarChart3, Flag, FileText, MessageSquare } from 'lucide-react'
import AdminLists from './admin/AdminLists'
import UserManagement from './UserManagement'
import ContentReportsViewer from './ContentReportsViewer'
import AnalyticsViewer from './AnalyticsViewer'
import BlogManagement from './BlogManagement'
import AdminComments from './admin/AdminComments'

const TRIGGER =
  'shrink-0 text-[var(--text-secondary)] data-[state=active]:bg-[var(--accent-color)] data-[state=active]:text-[var(--accent-ink)]'

/** Admin area: ready-made lists, accounts, reports, comments, numbers and the blog */
const TABS = ['lists', 'users', 'reports', 'comments', 'analytics', 'blog']

export default function AdminDashboard() {
  // Notifications link to a tab with ?tab=comments
  const [tab, setTab] = useState('lists')
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('tab')
    if (wanted && TABS.includes(wanted)) setTab(wanted)
  }, [])
  return (
    <Tabs value={tab} onValueChange={setTab} className="w-full">
      <div className="-mx-1 mb-6 overflow-x-auto px-1">
        <TabsList className="w-max bg-[var(--bg-secondary)] border border-[var(--border-color)]">
          <TabsTrigger value="lists" className={TRIGGER}>
            <List className="mr-2 h-4 w-4" />
            Fertige Listen
          </TabsTrigger>
          <TabsTrigger value="users" className={TRIGGER}>
            <Users className="mr-2 h-4 w-4" />
            Nutzer
          </TabsTrigger>
          <TabsTrigger value="reports" className={TRIGGER}>
            <Flag className="mr-2 h-4 w-4" />
            Meldungen
          </TabsTrigger>
          <TabsTrigger value="comments" className={TRIGGER}>
            <MessageSquare className="mr-2 h-4 w-4" />
            Kommentare
          </TabsTrigger>
          <TabsTrigger value="analytics" className={TRIGGER}>
            <BarChart3 className="mr-2 h-4 w-4" />
            Zahlen
          </TabsTrigger>
          <TabsTrigger value="blog" className={TRIGGER}>
            <FileText className="mr-2 h-4 w-4" />
            Gedankenblasen
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="lists">
        <AdminLists />
      </TabsContent>
      <TabsContent value="users">
        <UserManagement />
      </TabsContent>
      <TabsContent value="reports">
        <ContentReportsViewer />
      </TabsContent>
      <TabsContent value="comments">
        <AdminComments />
      </TabsContent>
      <TabsContent value="analytics">
        <AnalyticsViewer />
      </TabsContent>
      <TabsContent value="blog">
        <BlogManagement />
      </TabsContent>
    </Tabs>
  )
}
