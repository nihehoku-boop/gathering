import type { Locale } from './config'

const en = {
  language: {
    label: 'Language',
    de: 'Deutsch',
    en: 'English',
  },
  nav: {
    library: 'Library',
    yourCollections: 'Your collections',
    allCollections: 'All collections',
    explore: 'Explore',
    readyMade: 'Ready-made lists',
    community: 'Community',
    wishlist: 'Wishlist',
    you: 'You',
    statistics: 'Statistics',
    achievements: 'Achievements',
    leaderboard: 'Leaderboard',
    search: 'Search your collections and items',
    clearSearch: 'Clear search',
    accountMenu: 'Account menu',
    viewProfile: 'View my profile',
    editProfile: 'Edit profile',
    settings: 'Settings',
    help: 'Help',
    about: 'About Colletro',
    admin: 'Admin',
    signOut: 'Sign out',
    signIn: 'Sign in',
    getStarted: 'Get started',
    myCollections: 'My collections',
  },
  landing: {
    heroLead: 'Every Disney comic you own. And every one you’re',
    heroHighlight: 'missing.',
    heroBody:
      'Lustiges Taschenbuch, Enten-Edition, Spezial and more than 40 other series, every cover included. Tick off what you own and take the gaps with you to the next comic fair.',
    ctaStart: 'Start your shelf',
    ctaGo: 'Go to your collections',
    scroll: 'Scroll to explore',
    previewCategory: 'Lustiges Taschenbuch',
    previewTitle: 'The main series',
    missing: 'Missing',
    features: [
      {
        title: 'Every series, every volume',
        description: 'More than 40 LTB series are ready to go, each with its covers and release dates. One click and the series is on your shelf.',
        details: ['The main series from No. 1 to today', 'Enten-Edition, Spezial, Premium and more', 'Your own collections for everything else', 'Works on your phone'],
      },
      {
        title: 'New volumes arrive by themselves',
        description: 'When a new volume comes out it lands in your collection on its own, and the bell lets you know.',
        details: ['Checked against the publisher every day', 'A note in the app, or an email if you like', 'Your ticks and notes stay as they are', 'Covers come along too'],
      },
      {
        title: 'See at a glance what’s missing',
        description: 'A percentage and a tally strip for every series, and a Missing filter that shows only the gaps.',
        details: ['Progress per series and overall', 'Filter by owned or missing', 'Search by title or number', 'Statistics and achievements'],
      },
      {
        title: 'Take the wishlist to the fair',
        description: 'Put missing volumes on your wishlist, grouped by series. Share the link before a birthday or open it at the next flea market.',
        details: ['One tap from missing to wishlist', 'Share it with a private link', 'Tick it off when you find it', 'What you own stays private'],
      },
    ],
    faqTitle: 'Questions?',
    faqSubtitle: 'Here are the answers',
    faq: [
      { q: 'Is Colletro free?', a: 'Yes. Collections, volumes, wishlists and notifications cost nothing.' },
      {
        q: 'Which comics can I collect?',
        a: 'Colletro is made for Disney comics. Every Lustiges Taschenbuch series is ready as a list with covers. For anything we don’t have yet, such as magazines or albums, you can make your own collection.',
      },
      { q: 'Where does the data come from?', a: 'Volumes, covers and release dates come from the publisher’s website and are checked every day. Your own entries stay yours.' },
      { q: 'Can I share my collection?', a: 'Yes. Any collection can get a public link, and you decide what is public. What you own stays private unless you share it.' },
      { q: 'Can I take my data with me?', a: 'Any time. Every collection can be downloaded as CSV or JSON.' },
      { q: 'Is there an app?', a: 'Colletro works in the browser on your phone, tablet and computer. You can add it to your home screen like an app.' },
    ],
    ctaTitle: 'Ready for your shelf?',
    ctaBody: 'Add your first series in a minute and see what you’re missing.',
    ctaFree: 'Start for free',
    more: 'More to explore',
    footer: {
      blog: 'Blog',
      about: 'About',
      help: 'Help',
      imprint: 'Impressum',
      terms: 'Terms',
      privacy: 'Privacy',
      cookies: 'Cookies',
      cookieSettings: 'Cookie settings',
      community: 'Community',
      readyMade: 'Ready-made lists',
    },
  },
}

export type Messages = typeof en

const de: Messages = {
  language: {
    label: 'Sprache',
    de: 'Deutsch',
    en: 'English',
  },
  nav: {
    library: 'Bibliothek',
    yourCollections: 'Deine Sammlungen',
    allCollections: 'Alle Sammlungen',
    explore: 'Entdecken',
    readyMade: 'Fertige Listen',
    community: 'Community',
    wishlist: 'Wunschliste',
    you: 'Du',
    statistics: 'Statistiken',
    achievements: 'Erfolge',
    leaderboard: 'Bestenliste',
    search: 'Sammlungen und Bände durchsuchen',
    clearSearch: 'Suche leeren',
    accountMenu: 'Konto-Menü',
    viewProfile: 'Mein Profil ansehen',
    editProfile: 'Profil bearbeiten',
    settings: 'Einstellungen',
    help: 'Hilfe',
    about: 'Über Colletro',
    admin: 'Admin',
    signOut: 'Abmelden',
    signIn: 'Anmelden',
    getStarted: 'Loslegen',
    myCollections: 'Meine Sammlungen',
  },
  landing: {
    heroLead: 'Jedes Disney-Comic im Regal. Und jedes, das dir noch',
    heroHighlight: 'fehlt.',
    heroBody:
      'Lustiges Taschenbuch, Enten-Edition, Spezial und über 40 weitere Reihen, alle mit Cover. Hake ab, was du hast, und nimm die Lücken mit zur nächsten Comicbörse.',
    ctaStart: 'Regal anlegen',
    ctaGo: 'Zu deinen Sammlungen',
    scroll: 'Weiter unten mehr',
    previewCategory: 'Lustiges Taschenbuch',
    previewTitle: 'Die Hauptreihe',
    missing: 'Fehlt',
    features: [
      {
        title: 'Jede Reihe, jeder Band',
        description: 'Über 40 LTB-Reihen sind fertig angelegt, mit Covern und Erscheinungsdaten. Ein Klick, und die Reihe steht in deinem Regal.',
        details: ['Die Hauptreihe von Band 1 bis heute', 'Enten-Edition, Spezial, Premium und mehr', 'Eigene Sammlungen für alles andere', 'Klappt auch auf dem Handy'],
      },
      {
        title: 'Neue Bände kommen von selbst',
        description: 'Erscheint ein neuer Band, landet er von allein in deiner Sammlung, und die Glocke sagt dir Bescheid.',
        details: ['Täglicher Abgleich mit dem Verlag', 'Hinweis in der App, auf Wunsch per Mail', 'Deine Häkchen und Notizen bleiben', 'Das Cover kommt gleich mit'],
      },
      {
        title: 'Auf einen Blick, was fehlt',
        description: 'Für jede Reihe eine Prozentzahl und eine Strichliste, dazu ein Filter, der nur die Lücken zeigt.',
        details: ['Fortschritt je Reihe und insgesamt', 'Filter nach vorhanden oder fehlend', 'Suche nach Titel oder Nummer', 'Statistiken und Erfolge'],
      },
      {
        title: 'Die Wunschliste geht mit auf die Börse',
        description: 'Fehlende Bände kommen auf die Wunschliste, sortiert nach Reihe. Teil den Link vor dem Geburtstag oder öffne ihn auf dem nächsten Flohmarkt.',
        details: ['Ein Tipp von fehlend zur Wunschliste', 'Teilen per privatem Link', 'Abhaken, sobald du ihn gefunden hast', 'Was du besitzt, bleibt privat'],
      },
    ],
    faqTitle: 'Fragen?',
    faqSubtitle: 'Hier die Antworten',
    faq: [
      { q: 'Ist Colletro kostenlos?', a: 'Ja. Sammlungen, Bände, Wunschlisten und Benachrichtigungen kosten nichts.' },
      {
        q: 'Welche Comics kann ich sammeln?',
        a: 'Colletro ist für Disney-Comics gemacht. Alle Reihen des Lustigen Taschenbuchs gibt es als fertige Liste mit Covern. Für alles, was wir noch nicht haben, etwa Hefte oder Alben, legst du eine eigene Sammlung an.',
      },
      { q: 'Woher kommen die Daten?', a: 'Bände, Cover und Erscheinungsdaten stammen von der Website des Verlags und werden täglich abgeglichen. Deine eigenen Einträge gehören dir.' },
      { q: 'Kann ich meine Sammlung teilen?', a: 'Ja. Jede Sammlung bekommt auf Wunsch einen öffentlichen Link, und du entscheidest, was sichtbar ist. Was du besitzt, bleibt privat, bis du es teilst.' },
      { q: 'Kann ich meine Daten mitnehmen?', a: 'Jederzeit. Jede Sammlung lässt sich als CSV oder JSON herunterladen.' },
      { q: 'Gibt es eine App?', a: 'Colletro läuft im Browser auf Handy, Tablet und Computer. Du kannst es wie eine App auf den Startbildschirm legen.' },
    ],
    ctaTitle: 'Bereit fürs Regal?',
    ctaBody: 'Leg in einer Minute deine erste Reihe an und sieh, was dir fehlt.',
    ctaFree: 'Kostenlos starten',
    more: 'Mehr entdecken',
    footer: {
      blog: 'Blog',
      about: 'Über uns',
      help: 'Hilfe',
      imprint: 'Impressum',
      terms: 'AGB',
      privacy: 'Datenschutz',
      cookies: 'Cookies',
      cookieSettings: 'Cookie-Einstellungen',
      community: 'Community',
      readyMade: 'Fertige Listen',
    },
  },
}

const ALL: Record<Locale, Messages> = { de, en }

export function getMessages(locale: Locale): Messages {
  return ALL[locale]
}

/** Looks up a dotted key ("nav.wishlist") and fills {placeholders} */
export function translate(messages: Messages, key: string, vars?: Record<string, string | number>): string {
  let value: unknown = messages
  for (const part of key.split('.')) value = (value as Record<string, unknown> | undefined)?.[part]
  if (typeof value !== 'string') return key
  return vars ? value.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? `{${name}}`)) : value
}
