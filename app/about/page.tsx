'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Info, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import Sidebar from '@/components/Sidebar'
import Navbar from '@/components/Navbar'

export default function AboutPage() {
  const router = useRouter()
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null)

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index)
  }

  const faqItems = [
    {
      question: "How do I create a collection?",
      answer: "Click the \"Create Collection\" button on the main page. Give your collection a name and optionally add a description, cover image and tags. The Disney comic template comes with fields for publisher, release date, printing and condition. Faster still: add a ready-made list and every volume is already there."
    },
    {
      question: "How do I add items to my collection?",
      answer: "You can add items individually by clicking the \"Add Item\" button, or use the \"Bulk Import\" feature to add multiple items at once. Bulk Import supports numbered series (e.g., \"LTB #1\" to \"LTB #550\"), CSV files, or manual list pasting."
    },
    {
      question: "What are recommended collections?",
      answer: "Recommended collections are curated collections created by admins, such as \"Academy Award Best Picture Winners\" or \"Studio Ghibli Collection\". You can browse them and add them to your account with one click. If the collection is updated by admins, you can sync those updates to your copy."
    },
    {
      question: "What are community collections?",
      answer: "Community collections are collections created by other users that they've made public. You can browse, search, and filter through thousands of community collections. If you find one you like, you can add it to your account."
    },
    {
      question: "How do I mark items as owned?",
      answer: "Click the checkbox next to an item to mark it as owned. You can also select multiple items and use the bulk actions menu to mark them all at once. The progress bar at the top of each collection shows how many items you own."
    },
    {
      question: "Can I customize the appearance?",
      answer: "Yes! You can change your accent color in the settings, which affects buttons, links, and other UI elements. You can also customize your profile with a bio, banner image, and theme settings."
    },
    {
      question: "What templates are available?",
      answer: "There is a template for Disney comics with fields for publisher, release date, printing, artist, writer and condition. With the \"Custom\" template you define your own fields."
    },
    {
      question: "How do I share my collections?",
      answer: "You can make your collections public and share them with others. Use the share button on a collection to get a shareable link. You can also publish collections to the community for others to discover."
    },
    {
      question: "Is my data secure?",
      answer: "Yes, your data is stored securely in our database. By default, your collections are private and only visible to you. You control what you share publicly. We use industry-standard security practices to protect your information."
    },
    {
      question: "Can I export my collections?",
      answer: "Yes! You can export your collections as CSV files. Use the export button on the collections page to download your data. This is useful for backups or importing into other systems."
    },
    {
      question: "How do I organize my collections?",
      answer: "You can organize collections using folders. Create folders to group related collections together. You can also use tags to categorize and filter your collections. Drag and drop collections in the sidebar to reorder them."
    },
    {
      question: "How do I reset my password?",
      answer: "Click \"Forgot Password\" on the sign-in page. Enter your email address and you'll receive a password reset link. Click the link in the email to set a new password."
    }
  ]

  return (
    <>
      <Sidebar />
      <Navbar />
      <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
        <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-7 sm:px-8 lg:px-10">
          <div className="mb-10">
            <div className="flex items-center gap-3 mb-3">
              <h1 className="text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[46px]">About Colletro</h1>
            </div>
            <p className="text-[var(--text-secondary)] text-lg mb-10">
              Learn more about this collection management platform
            </p>
          </div>

          <div className="max-w-4xl space-y-6">
            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardHeader>
                <CardTitle className="text-[var(--text-primary)]">What is Colletro?</CardTitle>
                <CardDescription className="text-[var(--text-secondary)]">
                  A modern platform for managing your collections
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-[var(--text-secondary)]">
                <p>
                  Colletro is a home for collectors of Disney comics. Every Lustiges Taschenbuch series is ready as a list with covers, new volumes arrive by themselves, and you always see what is still missing from your shelf.
                </p>
                <p>
                  With features like progress tracking, tagging, recommended collections, and more, Colletro makes it easy to keep track of what you have and what you're still looking for.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardHeader>
                <CardTitle className="text-[var(--text-primary)]">Features</CardTitle>
                <CardDescription className="text-[var(--text-secondary)]">
                  What you can do with Colletro
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-[var(--text-secondary)]">
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--accent-text)] mt-1">•</span>
                    <span><strong className="text-[var(--text-primary)]">Create Collections:</strong> Organize your items into custom collections with tags, descriptions, and cover images</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--accent-text)] mt-1">•</span>
                    <span><strong className="text-[var(--text-primary)]">Track Progress:</strong> Mark items as owned and see your collection progress with visual progress bars</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--accent-text)] mt-1">•</span>
                    <span><strong className="text-[var(--text-primary)]">Recommended Collections:</strong> Discover curated collections recommended by admins and add them to your account</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--accent-text)] mt-1">•</span>
                    <span><strong className="text-[var(--text-primary)]">Auto-Updates:</strong> Get notified when recommended collections are updated and sync changes to your collections</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--accent-text)] mt-1">•</span>
                    <span><strong className="text-[var(--text-primary)]">Customizable:</strong> Personalize your experience with accent colors and display preferences</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--accent-text)] mt-1">•</span>
                    <span><strong className="text-[var(--text-primary)]">Bulk Import:</strong> Quickly add multiple items using numbered series, CSV, or manual lists</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-[var(--accent-text)]" />
                  <CardTitle className="text-[var(--text-primary)]">Frequently Asked Questions</CardTitle>
                </div>
                <CardDescription className="text-[var(--text-secondary)]">
                  Common questions about Colletro
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="space-y-2">
                  {faqItems.map((faq, index) => {
                    const isOpen = openFaqIndex === index
                    return (
                      <div
                        key={index}
                        className="border border-[var(--border-color)] rounded-lg overflow-hidden bg-[var(--bg-primary)] hover:border-[var(--border-hover)] transition-colors"
                      >
                        <button
                          onClick={() => toggleFaq(index)}
                          className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-[var(--bg-secondary)] transition-colors"
                        >
                          <h3 className="text-[var(--text-primary)] font-semibold pr-6 text-base">{faq.question}</h3>
                          {isOpen ? (
                            <ChevronUp className="h-5 w-5 text-[var(--accent-text)] flex-shrink-0 transition-transform duration-200" />
                          ) : (
                            <ChevronDown className="h-5 w-5 text-[var(--text-secondary)] flex-shrink-0 transition-transform duration-200" />
                          )}
                        </button>
                        <div
                          className={`overflow-hidden transition-all duration-300 ease-in-out ${
                            isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
                          }`}
                        >
                          <div className="px-5 pb-5 pt-2">
                            <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
                              {faq.answer}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardHeader>
                <CardTitle className="text-[var(--text-primary)]">About the Developer</CardTitle>
                <CardDescription className="text-[var(--text-secondary)]">
                  The story behind Colletro
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-[var(--text-secondary)]">
                <p>
                  Hi! I'm <strong className="text-[var(--text-primary)]">Nico "Henske"</strong>, the creator of Colletro. As a comic book collector myself, I found it challenging to track my collection progress effectively. Existing solutions either lacked the features I needed or had clunky interfaces that made managing large collections a chore.
                </p>
                <p>
                  That's why I built Colletro - a modern, intuitive platform designed by a collector, for collectors. Colletro is now built for one thing: Disney comics, from Lustiges Taschenbuch to its many special series, with your progress at a glance.
                </p>
                <p className="text-sm italic border-t border-[var(--border-color)] pt-4">
                  <strong className="text-[var(--text-primary)]">Development Note:</strong> This platform was developed with the assistance of AI tools for certain coding tasks, including code generation, debugging, and optimization. All design decisions, feature planning, and final implementation were made by the developer.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardHeader>
                <CardTitle className="text-[var(--text-primary)]">Technology</CardTitle>
                <CardDescription className="text-[var(--text-secondary)]">
                  Built with modern web technologies
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-[var(--text-secondary)]">
                <p>
                  Colletro is built using Next.js 14, React, TypeScript, Prisma, and PostgreSQL. The platform features a modern, responsive design with a dark theme optimized for extended use.
                </p>
                <p>
                  Your data is stored securely and locally, giving you full control over your collections and privacy.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
              <CardHeader>
                <CardTitle className="text-[var(--text-primary)]">Data Sources & Attribution</CardTitle>
                <CardDescription className="text-[var(--text-secondary)]">
                  APIs and services we use
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-[var(--bg-primary)] rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] text-sm">
                  <p>
                    <strong className="text-[var(--text-primary)]">Lustiges Taschenbuch</strong> - Volumes, covers and release dates of the LTB series come from{' '}
                    <a href="https://www.lustiges-taschenbuch.de" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">lustiges-taschenbuch.de</a>{' '}
                    by Egmont Ehapa Media. Colletro is a fan project and is not affiliated with Egmont or Disney.
                  </p>
                  <p className="mt-3">
                    <strong className="text-[var(--text-primary)]">Micky Maus</strong> - Covers of the Micky Maus magazine come from{' '}
                    <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">Comic Vine</a>
                    {' '}(shown from their server),{' '}
                    <a href="https://www.coverbrowser.com/covers/micky-maus" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">coverbrowser.com</a>{' '}
                    and the{' '}
                    <a href="https://www.egmont-shop.de/magazine/micky-maus/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">Egmont Shop</a>.
                    Covers of Donald Duck &amp; Co, Die tollsten Geschichten von Donald Duck, the Entenhausen-Edition and several smaller series are also shown from Comic Vine.
                    All covers are © Egmont Ehapa Media.
                  </p>
                  <p className="mt-3">
                    <strong className="text-[var(--text-primary)]">Inducks</strong> - Series, issues and release dates of all German Disney comics come from{' '}
                    <a href="https://inducks.org" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">inducks.org</a>.
                    The data presented here is based on information from the freely available Inducks database. Data we derive from it may be reused under the{' '}
                    <a href="https://inducks.org/inducks/COPYING" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">Inducks licence</a>.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  )
}



