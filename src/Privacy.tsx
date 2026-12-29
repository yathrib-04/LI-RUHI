import { useSettings } from './settings'
import { LANGUAGES, type Language } from './text'

// Everything here must stay true. When the app keeps something new, say it here first.
const WORDS: Record<Language, { intro: string; parts: [string, string][]; changed: string }> = {
  en: {
    intro: 'Li Ruhi is a private planner. This is how your pages are kept.',
    parts: [
      ['Where your pages are',
        'What you write is saved on your device first, and then in your account on Cloudflare’s servers. That is why it opens on any device you sign in to.'],
      ['What is kept',
        'Your email address, so you can sign in, with your Google account number or a scrambled form of your password. The password itself never leaves your device. Your pages, your list of azkar, tasks, duas and books. If you turn on the reminder, also your time, your time zone and the address your device gives for notifications. These are not linked to your email.'],
      ['Your location',
        'If you set your location on the Prayer page, it stays on this device. The prayer times are worked out here, so your location is never sent to Li Ruhi or put in your account or a backup. To find it, your phone or browser may ask its own maker, such as Google or Apple. If you refuse, you can choose a city instead. Signing out removes it.'],
      ['Who can read it',
        'Nobody else who uses Li Ruhi can open your pages. They are encrypted on the way and where they are stored, but not with a key that only you have. So the person who runs Li Ruhi could technically open them. Your pages are never read, sold or shared.'],
      ['No ads, no tracking',
        'If you sign in with Google, it knows that you do, but never sees what you write. A reminder carries no words from your pages. Technical logs at Cloudflare can hold your internet address for up to 7 days.'],
      ['Taking it with you',
        'In Settings you can download everything in one file.'],
      ['Deleting it',
        'In Settings you can delete your account. Your pages are removed at once. Your other devices clear the next time they open with internet, and safety copies at Cloudflare are gone within 30 days. Backup files you saved yourself stay where you put them.'],
    ],
    changed: 'Last changed on 29 December 2026.',
  },
  am: {
    intro: 'Li Ruhi የግል ማስታወሻ ነው። ገጾችዎ የሚቀመጡት እንዲህ ነው።',
    parts: [
      ['ገጾችዎ የት ናቸው',
        'የሚጽፉት መጀመሪያ በመሣሪያዎ ላይ፣ ከዚያም በCloudflare ሰርቨሮች ላይ ባለው መለያዎ ውስጥ ይቀመጣል። ስለዚህ በገቡበት መሣሪያ ሁሉ ይከፈታል።'],
      ['ምን ይቀመጣል',
        'ለመግባት የኢሜይል አድራሻዎ፣ ከGoogle መለያ ቁጥርዎ ወይም ከተመሰጠረ የይለፍ ቃልዎ ጋር። የይለፍ ቃሉ ራሱ ከመሣሪያዎ አይወጣም። ገጾችዎ፣ የአዝካር ዝርዝርዎ፣ ሥራዎችዎ፣ ዱዓዎችዎና መጻሕፍትዎ። ማስታወሻውን ካበሩ ሰዓትዎ፣ የሰዓት ክልልዎ እና መሣሪያዎ ለማሳወቂያ የሚሰጠው አድራሻም ይቀመጣሉ። እነዚህ ከኢሜይልዎ ጋር አይያያዙም።'],
      ['አካባቢዎ',
        'በሶላት ገጽ ላይ አካባቢዎን ካስገቡ በዚህ መሣሪያ ላይ ብቻ ይቀመጣል። የሶላት ሰዓቶቹ የሚሰሉት እዚሁ ነው፣ ስለዚህ አካባቢዎ ወደ Li Ruhi በፍጹም አይላክም፣ በመለያዎም ሆነ በመጠባበቂያ ውስጥ አይገባም። አካባቢዎን ለማግኘት ስልክዎ ወይም ብራውዘርዎ እንደ Google ወይም Apple ያለ አምራቹን ሊጠይቅ ይችላል። ከከለከሉ በምትኩ ከተማ መምረጥ ይችላሉ። ሲወጡ ይሰረዛል።'],
      ['ማን ማንበብ ይችላል',
        'ሌላ የLi Ruhi ተጠቃሚ ገጾችዎን መክፈት አይችልም። በመንገድ ላይም ሆነ በተቀመጡበት ቦታ የተመሰጠሩ ናቸው፣ ግን እርስዎ ብቻ ባለዎት ቁልፍ አይደለም። ስለዚህ Li Ruhiን የሚያስተዳድረው ሰው በቴክኒክ ሊከፍታቸው ይችላል። ገጾችዎ በፍጹም አይነበቡም፣ አይሸጡም፣ ለሌላም አይሰጡም።'],
      ['ማስታወቂያም ክትትልም የለም',
        'በGoogle ከገቡ Google እዚህ እንደሚገቡ ያውቃል፣ የሚጽፉትን ግን በፍጹም አያይም። ማስታወሻው ከገጾችዎ ምንም ቃል አይዝም። የCloudflare ቴክኒካዊ መዝገቦች የኢንተርኔት አድራሻዎን እስከ 7 ቀን ሊይዙ ይችላሉ።'],
      ['ይዘው መሄድ',
        'በቅንብሮች ውስጥ ሁሉንም በአንድ ፋይል ማውረድ ይችላሉ።'],
      ['መሰረዝ',
        'በቅንብሮች ውስጥ መለያዎን መሰረዝ ይችላሉ። ገጾችዎ ወዲያውኑ ይጠፋሉ። ሌሎች መሣሪያዎችዎ በኢንተርኔት ሲከፈቱ ይጸዳሉ፣ በCloudflare ያሉ የጥንቃቄ ቅጂዎችም በ30 ቀን ውስጥ ይጠፋሉ። እርስዎ ያስቀመጧቸው የመጠባበቂያ ፋይሎች ባስቀመጡበት ይቆያሉ።'],
    ],
    changed: 'መጨረሻ የተቀየረው ዲሴምበር 29፣ 2026።',
  },
}

/** At /privacy, so anyone can read it before signing in. */
export function Privacy() {
  const { language, setLanguage } = useSettings()
  const t = LANGUAGES[language], words = WORDS[language]
  const back = () => (document.referrer.startsWith(location.origin) ? history.back() : location.assign('/'))
  return (
    <div className="page">
      <header>
        <h1>Li Ruhi</h1>
        <span className="arabic" lang="ar" dir="rtl">لروحي</span>
      </header>
      <main className="paper privacy">
        <button className="button" onClick={back}>← {t.back}</button>
        <h2>{t.privacy}</h2>
        <p>{words.intro}</p>
        {words.parts.map(([title, text]) => (
          <section key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </section>
        ))}
        <p className="hint left">{words.changed}</p>
      </main>
      <footer className="one">
        <button className="button" lang={language === 'am' ? 'en' : 'am'}
          onClick={() => setLanguage(language === 'am' ? 'en' : 'am')}>{language === 'am' ? 'English' : 'አማርኛ'}</button>
      </footer>
    </div>
  )
}
