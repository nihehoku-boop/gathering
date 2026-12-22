/**
 * Text of the About and Help pages, in both languages. Kept apart from the
 * UI messages because it is long prose rather than labels.
 */

export type HelpTopic = { id: string; title: string; questions: { q: string; a: string }[] }

type InfoContent = {
  about: {
    title: string
    eyebrow: string
    lead: string
    storyTitle: string
    story: string[]
    whatTitle: string
    what: { title: string; body: string }[]
    sourcesTitle: string
    sourcesLead: string
    sources: { name: string; url: string; body: string }[]
    rights: string
    aiTitle: string
    ai: string[]
    supportTitle: string
    supportBody: string
    tip: string
    feedback: string
    helpLink: string
  }
  help: {
    title: string
    eyebrow: string
    lead: string
    topics: HelpTopic[]
    stillTitle: string
    stillBody: string
    feedback: string
  }
}

const de: InfoContent = {
  about: {
    title: 'Über Colletro',
    eyebrow: 'Ein Fanprojekt',
    lead: 'Colletro ist ein kostenloses Zuhause für alle, die deutsche Disney-Comics sammeln. Ohne Werbung, ohne Abo, ohne Haken.',
    storyTitle: 'Warum es Colletro gibt',
    story: [
      'Hi, ich bin Nico. Ich sammle selbst Lustige Taschenbücher und wollte irgendwann wissen, welche Bände mir eigentlich noch fehlen. Die Listen, die ich fand, waren entweder Tabellen ohne Cover oder Apps, die alles können, nur nicht Disney-Comics.',
      'Also habe ich Colletro gebaut: jede deutsche Reihe als fertige Liste, mit Covern, mit allen Geschichten und Zeichnern, und mit neuen Bänden, die von selbst dazukommen. Gemacht von einem Sammler, für Sammler.',
    ],
    whatTitle: 'Was Colletro kann',
    what: [
      { title: 'Über 600 Reihen', body: 'Vom Lustigen Taschenbuch mit allen Nebenreihen über das Micky-Maus-Heft bis zu Donald Duck & Co. Mit einem Klick liegt eine Reihe in deinem Regal.' },
      { title: 'Abhaken und Fortschritt', body: 'Hak ab, was du hast, und sieh sofort, was fehlt. Wähl bei Bänden mit mehreren Covern die Variante, die du wirklich besitzt.' },
      { title: 'Geschichten und Zeichner', body: 'Zu jedem Heft die Geschichten mit Zeichnern, Autoren und Figuren. Folge Carl Barks oder Don Rosa durch deine Sammlung.' },
      { title: 'Neue Bände von selbst', body: 'Erscheint ein neuer Band, landet er in deiner Sammlung, und die Glocke sagt Bescheid.' },
      { title: 'Wunschliste', body: 'Fehlende Hefte von Hand oder automatisch auf die Wunschliste, per Link teilbar.' },
      { title: 'Deine Daten gehören dir', body: 'Jede Sammlung lässt sich als CSV oder JSON herunterladen, und dein Konto kannst du jederzeit selbst löschen.' },
    ],
    sourcesTitle: 'Woher die Daten kommen',
    sourcesLead: 'Colletro steht auf den Schultern von Menschen, die seit Jahrzehnten Disney-Comics katalogisieren. Danke!',
    sources: [
      { name: 'Inducks', url: 'https://inducks.org', body: 'Reihen, Ausgaben, Geschichten, Zeichner und Figuren aller deutschen Disney-Comics. The data presented here is based on information from the freely available Inducks database. Daten, die wir daraus ableiten, dürfen unter der Inducks-Lizenz weiterverwendet werden.' },
      { name: 'lustiges-taschenbuch.de', url: 'https://www.lustiges-taschenbuch.de', body: 'Bände, Cover und Erscheinungstermine der LTB-Reihen, täglich abgeglichen.' },
      { name: 'Comic Vine', url: 'https://comicvine.gamespot.com', body: 'Cover vom Micky-Maus-Heft, Donald Duck & Co, Die tollsten Geschichten, der Entenhausen-Edition und weiteren Reihen. Die Bilder werden direkt von Comic Vine angezeigt.' },
      { name: 'coverbrowser.com', url: 'https://www.coverbrowser.com/covers/micky-maus', body: 'Weitere Cover des Micky-Maus-Hefts und die Cover der LTB-Neuauflagen ab 1997.' },
      { name: 'Egmont Shop', url: 'https://www.egmont-shop.de/magazine/micky-maus/', body: 'Cover der neuesten Micky-Maus-Hefte.' },
    ],
    rights: 'Colletro ist ein privates Fanprojekt und nicht mit Disney oder Egmont Ehapa Media verbunden. Disney-Figuren und -Geschichten © Disney. Cover und deutsche Ausgaben © Egmont Ehapa Media.',
    aiTitle: 'Mit KI programmiert',
    ai: [
      'Ich will da offen sein: Colletro ist mit KI-Unterstützung entstanden. Den Großteil des Codes habe ich zusammen mit einem KI-Assistenten geschrieben, vor allem mit Claude von Anthropic.',
      'Die Ideen, die Entscheidungen und die Texte über die Hefte kommen von mir. Ich lege fest, was Colletro können soll und wie es aussieht, probiere jede Änderung aus und entscheide, was online geht. Die Daten zu Reihen, Geschichten und Zeichnern stammen aus den Quellen weiter unten, nicht von der KI.',
    ],
    supportTitle: 'Mithelfen',
    supportBody: 'Colletro kostet nichts und bleibt so. Wenn es dir gefällt, freue ich mich über einen Blubberlutsch, und noch mehr über Rückmeldungen: Was fehlt, was nervt, was ist kaputt?',
    tip: 'Spendier mir einen Blubberlutsch',
    feedback: 'Fehler oder Idee melden',
    helpLink: 'Fragen? Zur Hilfe',
  },
  help: {
    title: 'Hilfe',
    eyebrow: 'Fragen und Antworten',
    lead: 'Alles Wichtige zu Sammlungen, Reihen, Wunschliste und deinem Konto.',
    topics: [
      {
        id: 'start',
        title: 'Loslegen',
        questions: [
          { q: 'Wie lege ich meine erste Sammlung an?', a: 'Am schnellsten über „Reihen“: Such dir eine Reihe aus, etwa das Lustige Taschenbuch, und leg sie mit einem Klick in dein Regal. Alle Bände sind dann schon da, mit Cover. Eine eigene, leere Sammlung legst du mit dem „+“ neben „Deine Sammlungen“ an.' },
          { q: 'Wie hake ich ab, was ich habe?', a: 'Klick in einer Sammlung auf das Häkchen an einem Heft. Mehrere auf einmal: Halte Shift gedrückt oder nutze die Auswahl, dann „Als vorhanden markieren“. Der Balken oben zeigt deinen Fortschritt.' },
          { q: 'Welche Reihen gibt es?', a: 'Alle deutschen Disney-Reihen aus Inducks, über 600. Unter „Reihen“ kannst du suchen und filtern. Ein paar Listen ohne eigene Reihe, etwa LTB Lesespaß und die LTB-Themenbände, findest du über den Link unten auf der Reihen-Seite.' },
        ],
      },
      {
        id: 'collections',
        title: 'Sammlungen',
        questions: [
          { q: 'Wie halte ich fest, welche Cover-Variante ich habe?', a: 'Öffne das Heft in deiner Sammlung. Bei Bänden mit mehreren Covern siehst du alle Varianten als Bild und wählst deine aus. Danach zeigt dein Regal genau dieses Cover.' },
          { q: 'Woher weiß ich, welche Geschichten in einem Heft sind?', a: 'Öffne ein Heft: Unter „Geschichten“ stehen alle Geschichten mit Zeichnern, Autoren und Seitenzahl. Ein Klick auf einen Namen führt zu allen Geschichten dieser Person.' },
          { q: 'Was passiert, wenn ein neuer Band erscheint?', a: 'Er kommt von selbst in deine Sammlung, und die Glocke oben sagt Bescheid. Deine Häkchen und Notizen bleiben unverändert. Mit „Alles aktualisieren“ in deinen Sammlungen holst du Änderungen auch sofort.' },
          { q: 'Kann ich eigene Hefte oder Felder hinzufügen?', a: 'Ja. In jeder Sammlung kannst du Einträge von Hand ergänzen, und eine eigene Sammlung mit der Vorlage „Custom“ bekommt die Felder, die du festlegst.' },
          { q: 'Kann ich meine Sammlung teilen?', a: 'Ja. Über „Teilen“ in einer Sammlung bekommst du einen Link, den jeder öffnen kann. Du kannst eine Sammlung auch in der Community veröffentlichen.' },
        ],
      },
      {
        id: 'wishlist',
        title: 'Wunschliste',
        questions: [
          { q: 'Wie kommen Hefte auf die Wunschliste?', a: 'Von Hand über das Herz an einem Heft, oder automatisch: Wähl im Menü einer Sammlung „Fehlende auf die Wunschliste“. Dann steht alles darauf, was dir in dieser Sammlung fehlt, auch künftige neue Bände.' },
          { q: 'Was bedeutet „Auto“ auf der Wunschliste?', a: 'Diese Einträge kommen aus einer Sammlung mit automatischem Abgleich. Sie verschwinden, sobald du das Heft abhakst. Willst du sie nicht mehr sehen, schalte den Abgleich im Menü der Sammlung aus.' },
          { q: 'Kann ich die Wunschliste teilen?', a: 'Ja, über „Teilen“ auf der Wunschliste. Wer den Link hat, sieht die Liste, ohne sich anzumelden.' },
        ],
      },
      {
        id: 'account',
        title: 'Konto und Daten',
        questions: [
          { q: 'Wie ändere ich mein Passwort?', a: 'In den Einstellungen. Hast du es vergessen, nutze „Passwort vergessen“ auf der Anmeldeseite. Der Link in der E-Mail gilt eine Stunde.' },
          { q: 'Wie lade ich meine Daten herunter?', a: 'Im Menü jeder Sammlung unter „Exportieren“, als CSV oder JSON.' },
          { q: 'Wie lösche ich mein Konto?', a: 'In den Einstellungen ganz unten. Dein Konto und alle Sammlungen werden dann vollständig gelöscht.' },
          { q: 'Wer sieht meine Sammlungen?', a: 'Nur du, solange du sie nicht teilst oder in der Community veröffentlichst. Dein Profil kannst du unter „Profil bearbeiten“ privat stellen.' },
          { q: 'Kostet Colletro etwas?', a: 'Nein. Colletro ist ein kostenloses Fanprojekt ohne Werbung und ohne bezahlte Funktionen.' },
        ],
      },
    ],
    stillTitle: 'Nicht gefunden, was du suchst?',
    stillBody: 'Schreib mir direkt. Ich lese jede Nachricht.',
    feedback: 'Fehler oder Idee melden',
  },
}

const en: InfoContent = {
  about: {
    title: 'About Colletro',
    eyebrow: 'A fan project',
    lead: 'Colletro is a free home for everyone who collects German Disney comics. No ads, no subscription, no catch.',
    storyTitle: 'Why Colletro exists',
    story: [
      'Hi, I am Nico. I collect Lustiges Taschenbuch myself, and one day I wanted to know which volumes I was still missing. The lists I found were either spreadsheets without covers or apps that do everything except Disney comics.',
      'So I built Colletro: every German series as a ready list, with covers, with all stories and artists, and with new volumes that arrive by themselves. Made by a collector, for collectors.',
    ],
    whatTitle: 'What Colletro does',
    what: [
      { title: 'More than 600 series', body: 'From Lustiges Taschenbuch with all its spin-offs to the Micky Maus magazine and Donald Duck & Co. One click puts a series on your shelf.' },
      { title: 'Tick off and see progress', body: 'Tick off what you own and see at once what is missing. For volumes with several covers, pick the variant you actually own.' },
      { title: 'Stories and artists', body: 'For every issue the stories with artists, writers and characters. Follow Carl Barks or Don Rosa through your collection.' },
      { title: 'New volumes by themselves', body: 'When a new volume comes out, it lands in your collection and the bell lets you know.' },
      { title: 'Wishlist', body: 'Missing issues on your wishlist, by hand or automatically, shareable with a link.' },
      { title: 'Your data is yours', body: 'Every collection can be downloaded as CSV or JSON, and you can delete your account yourself at any time.' },
    ],
    sourcesTitle: 'Where the data comes from',
    sourcesLead: 'Colletro stands on the shoulders of people who have catalogued Disney comics for decades. Thank you!',
    sources: [
      { name: 'Inducks', url: 'https://inducks.org', body: 'Series, issues, stories, artists and characters of all German Disney comics. The data presented here is based on information from the freely available Inducks database. Data we derive from it may be reused under the Inducks licence.' },
      { name: 'lustiges-taschenbuch.de', url: 'https://www.lustiges-taschenbuch.de', body: 'Volumes, covers and release dates of the LTB series, checked every day.' },
      { name: 'Comic Vine', url: 'https://comicvine.gamespot.com', body: 'Covers of the Micky Maus magazine, Donald Duck & Co, Die tollsten Geschichten, the Entenhausen-Edition and more. The pictures are shown directly from Comic Vine.' },
      { name: 'coverbrowser.com', url: 'https://www.coverbrowser.com/covers/micky-maus', body: 'More covers of the Micky Maus magazine and the covers of the LTB reissues from 1997.' },
      { name: 'Egmont Shop', url: 'https://www.egmont-shop.de/magazine/micky-maus/', body: 'Covers of the newest Micky Maus issues.' },
    ],
    rights: 'Colletro is a private fan project and is not affiliated with Disney or Egmont Ehapa Media. Disney characters and stories © Disney. Covers and German editions © Egmont Ehapa Media.',
    aiTitle: 'Built with AI',
    ai: [
      'I want to be upfront about this: Colletro was built with the help of AI. I wrote most of the code together with an AI assistant, mainly Claude by Anthropic.',
      'The ideas, the decisions and the writing about the comics are mine. I decide what Colletro should do and how it looks, try every change and decide what goes online. The data on series, stories and artists comes from the sources below, not from the AI.',
    ],
    supportTitle: 'Help out',
    supportBody: 'Colletro costs nothing and will stay that way. If you like it, a soda makes my day, and feedback even more: what is missing, what is annoying, what is broken?',
    tip: 'Buy me a soda',
    feedback: 'Report a bug or idea',
    helpLink: 'Questions? See help',
  },
  help: {
    title: 'Help',
    eyebrow: 'Questions and answers',
    lead: 'Everything about collections, series, the wishlist and your account.',
    topics: [
      {
        id: 'start',
        title: 'Getting started',
        questions: [
          { q: 'How do I create my first collection?', a: 'Fastest through “Series”: pick a series, such as Lustiges Taschenbuch, and put it on your shelf with one click. Every volume is already there, with its cover. For your own empty collection, use the “+” next to “Your collections”.' },
          { q: 'How do I tick off what I own?', a: 'In a collection, click the tick on an issue. Several at once: hold Shift or use the selection, then “Mark as owned”. The bar at the top shows your progress.' },
          { q: 'Which series are there?', a: 'Every German Disney series listed in Inducks, more than 600. Search and filter them under “Series”. A few lists without a series of their own, such as LTB Lesespaß and the LTB Themenbände, are linked at the bottom of the series page.' },
        ],
      },
      {
        id: 'collections',
        title: 'Collections',
        questions: [
          { q: 'How do I record which cover variant I own?', a: 'Open the issue in your collection. For volumes with several covers you see every variant as a picture and pick yours. Your shelf then shows exactly that cover.' },
          { q: 'How do I see which stories are in an issue?', a: 'Open an issue: under “Stories” you find every story with its artists, writers and page count. Click a name to see all stories by that person.' },
          { q: 'What happens when a new volume comes out?', a: 'It lands in your collection by itself, and the bell at the top lets you know. Your ticks and notes stay as they are. “Update all” in your collections fetches changes right away.' },
          { q: 'Can I add my own issues or fields?', a: 'Yes. You can add entries by hand to any collection, and your own collection with the “Custom” template gets the fields you define.' },
          { q: 'Can I share my collection?', a: 'Yes. “Share” in a collection gives you a link anyone can open. You can also publish a collection to the community.' },
        ],
      },
      {
        id: 'wishlist',
        title: 'Wishlist',
        questions: [
          { q: 'How do issues get on the wishlist?', a: 'By hand with the heart on an issue, or automatically: choose “Missing items to wishlist” in a collection’s menu. Everything missing from that collection is then on it, including new volumes to come.' },
          { q: 'What does “Auto” on the wishlist mean?', a: 'These entries come from a collection with automatic sync. They leave as soon as you tick the issue off. To hide them, turn the sync off in the collection’s menu.' },
          { q: 'Can I share my wishlist?', a: 'Yes, with “Share” on the wishlist. Anyone with the link sees the list without signing in.' },
        ],
      },
      {
        id: 'account',
        title: 'Account and data',
        questions: [
          { q: 'How do I change my password?', a: 'In the settings. If you forgot it, use “Forgot password” on the sign-in page. The link in the email is valid for one hour.' },
          { q: 'How do I download my data?', a: 'In each collection’s menu under “Export”, as CSV or JSON.' },
          { q: 'How do I delete my account?', a: 'At the bottom of the settings. Your account and all collections are then deleted completely.' },
          { q: 'Who can see my collections?', a: 'Only you, as long as you do not share them or publish them to the community. You can make your profile private under “Edit profile”.' },
          { q: 'Does Colletro cost anything?', a: 'No. Colletro is a free fan project without ads or paid features.' },
        ],
      },
    ],
    stillTitle: 'Didn’t find what you need?',
    stillBody: 'Write to me directly. I read every message.',
    feedback: 'Report a bug or idea',
  },
}

export function infoContent(locale: string): InfoContent {
  return locale === 'de' ? de : en
}
