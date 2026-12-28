import { createContext, useContext } from 'react'

const num = (n: number) => n.toLocaleString('en', { maximumFractionDigits: 2 })
const some = (n: number, what: string) => `${num(n)} ${what}${n === 1 ? '' : 's'}`

const en = {
  months: ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'],
  weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  shortDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],

  cards: {
    prayer: 'Prayer', quran: 'Qur’an', azkar: 'Azkar', habits: 'Sunnah Habits',
    book: 'Book', grateful: 'Grateful Heart', todo: 'To Do', dua: 'Dua',
  },
  outOf: (n: number, total: number) => `${num(n)} of ${num(total)}`,
  readAndReflect: 'Read and reflect',
  tenPages: '10 pages',
  writeALittle: 'Write a little',
  addATask: 'Add a task',
  myWishes: 'My wishes',

  back: 'Back', allCards: 'All cards', previous: 'Previous', next: 'Next', add: 'Add',
  remove: (what: string) => `Remove ${what}`,
  welcomeBack: 'Welcome back',
  notSaved: 'This could not be saved on your device.',
  quietDay: 'A quiet day. You can still write on this page if you like.',

  prayers: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' },
  columns: { qabliya: 'Qabliya', badiya: 'Ba’diya', khushoo: 'Khushoo', ontime: 'On time' },

  from: 'From', to: 'To', juz: 'Juz', surah: 'Surah', verse: 'Verse',
  ayah: 'Do not despair of the mercy of Allah',
  ayahSource: 'From Qur’an 39:53',
  myReflection: 'My reflection',

  todayAzkar: (n: number) => `Today: ${num(n)} of 1,000`,
  thatDayAzkar: (n: number) => `This day: ${num(n)} of 1,000`,
  tapAfter: 'Tap after each 100',
  azkar: {
    subhanallah: 'SubhanAllah', alhamdulillah: 'Alhamdulillah', allahuakbar: 'Allahu Akbar',
    lailaha: 'La ilaha illallah', astaghfirullah: 'Astaghfirullah', salawat: 'Salawat',
    bihamdihi: 'SubhanAllahi wa bihamdihi', lahawla: 'La hawla wa la quwwata illa billah',
  },
  circleLabel: (month: string, n: number) => `${month}: ${num(n)} azkar`,

  habits: {
    tahajjud: 'Tahajjud', morning: 'Morning azkar', evening: 'Evening azkar',
    quran: 'Qur’an', dua: 'Dua', sadaqah: 'Sadaqah',
  },
  kinds: { birr: 'Birr', melkam: 'Melkam neger', helping: 'Helping someone', own: 'My own' },
  whatKindToday: 'What kind today?', whatKindThatDay: 'What kind that day?',
  howManyBirr: 'How many birr?',
  whatDidYouDo: 'What did you do?',
  thisMonthBirr: (n: number) => `This month: ${num(n)} birr`,

  iRead: 'I read 10 pages', stoppedAt: 'I stopped at page',
  thankful: 'Today I thank Allah for',
  newTask: 'New task', askAllah: 'What I want to ask Allah',

  calendar: 'Calendar', sevenDays: '7 days', totals: 'Totals', backup: 'Backup', settings: 'Settings',
  calendarHint: 'Tap a day to open its page. Quiet days are part of the path too.',
  weekHint: 'Tap a day to open its page. Every new day is a clean page.',
  month: 'Month', year: 'Year',
  nothingYet: 'Nothing here yet, and that is fine.',
  totalRows: {
    days: 'Days I wrote', prayers: 'Prayer ticks', azkar: 'Azkar', habits: 'Sunnah habits',
    quran: 'Days with Qur’an', book: 'Days I read 10 pages', grateful: 'Days I gave thanks',
    birr: 'Sadaqah in birr',
  },

  dailyReminder: 'Daily reminder', reminder: 'Reminder',
  remindMe: 'Remind me every day', atWhatTime: 'At what time?',
  reminderWords: 'Time to tick your day',
  reminderHint: 'On your own clock, wherever you are. It also comes when the app is closed.',
  timeSaved: (time: string) => `Your reminder comes at ${time}.`,
  sendTest: 'Send me a test',
  testComing: 'It comes in 10 seconds. You can close the app now.',
  oneMoment: 'One moment',
  noInternet: 'That did not work. Please check your internet and try again.',
  blocked: 'Notifications are not allowed for Li Ruhi yet. You can allow them in your phone’s settings.',
  noReminder: 'Reminders do not work in this browser.',

  darkMode: 'Dark mode',

  signIn: 'Sign in',
  signInWords: 'A quiet page for every day.',
  withGoogle: 'Continue with Google',
  signInHint: 'Google only tells Li Ruhi your email address.',
  signInFailed: 'That did not work. Please try again.',
  needInternet: 'You need internet to sign in.',
  openInBrowser: (site: string) => `Google sign-in does not work inside this app. Please open ${site} in Chrome or Safari.`,
  account: 'Account',
  signOut: 'Sign out',
  signOutHint: 'Signing out takes your pages off this device and stops its reminder. They stay in your account.',
  deleteAccount: 'Delete my account',
  deleteHint: 'This removes your account and every page in it, on all your devices.',
  deleteAsk: 'Delete your account and everything you wrote? This cannot be undone. If you want to keep your pages, download your data first.',
  deleteYes: 'Delete everything',
  allSaved: 'Everything is saved in your account. Sign in on any phone or computer to open it.',
  notAllSaved: 'Something is not in your account yet. It is saved when there is internet.',
  pagesComing: 'Bringing your pages…',
  pagesLater: 'Your pages come when there is internet.',

  saveBackup: 'Save backup',
  myFile: 'My backup file',
  fileHint: 'Everything you wrote, in one file. It is not locked, so keep it somewhere private.',
  export: 'Save a file', import: 'Open a file',
  found: (days: number, todos: number, duas: number) =>
    `This backup has ${some(days, 'day')}, ${some(todos, 'task')} and ${some(duas, 'dua')}.`,
  mergeHint: 'If a day is in both, the page from the backup is kept. Nothing else is removed.',
  bringIn: 'Bring it in', cancel: 'Cancel',
  broughtIn: 'Done. Your pages are back.',
  notOurs: 'This is not a Li Ruhi backup file.',
  newer: 'This file is from a newer Li Ruhi. Please update the app first.',
  failed: 'That did not work. Nothing was changed.',
  folder: 'Save by itself',
  folderHint: 'Choose a folder on this phone. Li Ruhi keeps a fresh file there each time you write.',
  chooseFolder: 'Choose a folder', otherFolder: 'Choose another folder',
  folderSaved: (when: string) => `Last saved ${when}`,
  folderAsks: 'Your phone asks for permission again before it can save.',
  allowSaving: 'Allow saving',
  copies: 'Copies in the app',
  copiesHint: 'A copy is kept each day you open the app. They help after a mistake, but not if the phone is lost.',
  noCopies: 'The first copy comes tomorrow.',
  open: 'Open',
}

export type Text = typeof en

const am: Text = {
  months: ['ጃንዋሪ', 'ፌብሩዋሪ', 'ማርች', 'ኤፕሪል', 'ሜይ', 'ጁን',
    'ጁላይ', 'ኦገስት', 'ሴፕቴምበር', 'ኦክቶበር', 'ኖቬምበር', 'ዲሴምበር'],
  weekdays: ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'],
  shortDays: ['እሑድ', 'ሰኞ', 'ማክሰ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'],

  cards: {
    prayer: 'ሶላት', quran: 'ቁርኣን', azkar: 'አዝካር', habits: 'የሱና ልማዶች',
    book: 'መጽሐፍ', grateful: 'አመስጋኝ ልብ', todo: 'የሚሠሩ', dua: 'ዱዓ',
  },
  outOf: (n, total) => `ከ${num(total)} ውስጥ ${num(n)}`,
  readAndReflect: 'ንባብና ማስተንተን',
  tenPages: '10 ገጽ',
  writeALittle: 'ትንሽ መጻፍ',
  addATask: 'ሥራ መጨመር',
  myWishes: 'ምኞቶቼ',

  back: 'ተመለስ', allCards: 'ሁሉም ካርዶች', previous: 'ያለፈው', next: 'ቀጣይ', add: 'ጨምር',
  remove: (what) => `አስወግድ፦ ${what}`,
  welcomeBack: 'እንኳን ደህና ተመለሱ',
  notSaved: 'ይህ በስልክዎ ላይ ሊቀመጥ አልቻለም።',
  quietDay: 'ጸጥ ያለ ቀን። ከፈለጉ አሁንም በዚህ ገጽ ላይ መጻፍ ይችላሉ።',

  prayers: { fajr: 'ፈጅር', dhuhr: 'ዙህር', asr: 'ዐስር', maghrib: 'መግሪብ', isha: 'ዒሻ' },
  columns: { qabliya: 'ቀብሊያ', badiya: 'በዕዲያ', khushoo: 'ኹሹዕ', ontime: 'በሰዓቱ' },

  from: 'ከ', to: 'እስከ', juz: 'ጁዝ', surah: 'ሱራ', verse: 'አንቀጽ',
  ayah: 'ከአላህ እዝነት ተስፋ አትቁረጡ',
  ayahSource: 'ከቁርኣን 39:53',
  myReflection: 'የእኔ ማስተንተን',

  todayAzkar: (n) => `ዛሬ፦ ከ1,000 ውስጥ ${num(n)}`,
  thatDayAzkar: (n) => `በዚህ ቀን፦ ከ1,000 ውስጥ ${num(n)}`,
  tapAfter: 'በየ100 ካሉ በኋላ ይንኩ',
  azkar: {
    subhanallah: 'ሱብሓነላህ', alhamdulillah: 'አልሐምዱሊላህ', allahuakbar: 'አላሁ አክበር',
    lailaha: 'ላ ኢላሃ ኢለላህ', astaghfirullah: 'አስተግፊሩላህ', salawat: 'ሶለዋት',
    bihamdihi: 'ሱብሓነላሂ ወቢሐምዲሂ', lahawla: 'ላ ሐውለ ወላ ቁወተ ኢላ ቢላህ',
  },
  circleLabel: (month, n) => `${month}፦ ${num(n)} አዝካር`,

  habits: {
    tahajjud: 'ተሀጁድ', morning: 'የጠዋት አዝካር', evening: 'የማታ አዝካር',
    quran: 'ቁርኣን', dua: 'ዱዓ', sadaqah: 'ሶደቃ',
  },
  kinds: { birr: 'ብር', melkam: 'መልካም ነገር', helping: 'ሰው መርዳት', own: 'የራሴ' },
  whatKindToday: 'ዛሬ ምን ዓይነት?', whatKindThatDay: 'በዚያ ቀን ምን ዓይነት?',
  howManyBirr: 'ስንት ብር?',
  whatDidYouDo: 'ምን አደረጉ?',
  thisMonthBirr: (n) => `በዚህ ወር፦ ${num(n)} ብር`,

  iRead: '10 ገጽ አንብቤያለሁ', stoppedAt: 'ያቆምኩበት ገጽ',
  thankful: 'ዛሬ አላህን የማመሰግንበት',
  newTask: 'አዲስ ሥራ', askAllah: 'አላህን የምጠይቀው',

  calendar: 'ቀን መቁጠሪያ', sevenDays: '7 ቀናት', totals: 'ድምር', backup: 'መጠባበቂያ', settings: 'ቅንብሮች',
  calendarHint: 'ገጹን ለመክፈት ቀኑን ይንኩ። ጸጥ ያሉ ቀናትም የጉዞው አካል ናቸው።',
  weekHint: 'ገጹን ለመክፈት ቀኑን ይንኩ። እያንዳንዱ ቀን አዲስ ገጽ ነው።',
  month: 'ወር', year: 'ዓመት',
  nothingYet: 'እስካሁን ምንም የለም፣ ችግር የለውም።',
  totalRows: {
    days: 'የጻፍኩባቸው ቀናት', prayers: 'የሶላት ምልክቶች', azkar: 'አዝካር', habits: 'የሱና ልማዶች',
    quran: 'ቁርኣን ያነበብኩባቸው ቀናት', book: '10 ገጽ ያነበብኩባቸው ቀናት', grateful: 'ያመሰገንኩባቸው ቀናት',
    birr: 'ሶደቃ በብር',
  },

  dailyReminder: 'ዕለታዊ ማስታወሻ', reminder: 'ማስታወሻ',
  remindMe: 'በየቀኑ አስታውሰኝ', atWhatTime: 'በስንት ሰዓት?',
  reminderWords: 'ቀንዎን ምልክት የሚያደርጉበት ሰዓት ደርሷል',
  reminderHint: 'ባሉበት ቦታ ሁሉ በስልክዎ ሰዓት። መተግበሪያው ተዘግቶም ይመጣል።',
  timeSaved: (time) => `ማስታወሻዎ ${time} ላይ ይመጣል።`,
  sendTest: 'ሙከራ ላክልኝ',
  testComing: 'በ10 ሰከንድ ውስጥ ይመጣል። አሁን መተግበሪያውን መዝጋት ይችላሉ።',
  oneMoment: 'አንድ አፍታ',
  noInternet: 'አልተሳካም። እባክዎ ኢንተርኔትዎን አይተው እንደገና ይሞክሩ።',
  blocked: 'ለLi Ruhi ማሳወቂያ ገና አልተፈቀደም። በስልክዎ ቅንብሮች ውስጥ መፍቀድ ይችላሉ።',
  noReminder: 'በዚህ አሳሽ ላይ ማስታወሻ አይሠራም።',

  darkMode: 'ጨለማ ገጽታ',

  signIn: 'መግቢያ',
  signInWords: 'ለእያንዳንዱ ቀን ጸጥ ያለ ገጽ።',
  withGoogle: 'በGoogle ይቀጥሉ',
  signInHint: 'Google ለLi Ruhi የሚነግረው የኢሜይል አድራሻዎን ብቻ ነው።',
  signInFailed: 'አልተሳካም። እባክዎ እንደገና ይሞክሩ።',
  needInternet: 'ለመግባት ኢንተርኔት ያስፈልጋል።',
  openInBrowser: (site) => `በዚህ መተግበሪያ ውስጥ በGoogle መግባት አይቻልም። እባክዎ ${site} በChrome ወይም በSafari ይክፈቱ።`,
  account: 'መለያ',
  signOut: 'ውጣ',
  signOutHint: 'ሲወጡ ገጾችዎ ከዚህ መሣሪያ ላይ ይነሳሉ፣ ማስታወሻውም ይቆማል። በመለያዎ ውስጥ ግን ይቆያሉ።',
  deleteAccount: 'መለያዬን ሰርዝ',
  deleteHint: 'መለያዎንና በውስጡ ያለውን ገጽ ሁሉ ከሁሉም መሣሪያዎችዎ ያጠፋል።',
  deleteAsk: 'መለያዎና የጻፉት ሁሉ ይሰረዝ? ከዚህ በኋላ መመለስ አይቻልም። ገጾችዎን ማስቀረት ከፈለጉ መጀመሪያ መረጃዎን ያውርዱ።',
  deleteYes: 'ሁሉንም ሰርዝ',
  allSaved: 'ሁሉም በመለያዎ ውስጥ ተቀምጧል። ለመክፈት ከማንኛውም ስልክ ወይም ኮምፒውተር ይግቡ።',
  notAllSaved: 'ገና ወደ መለያዎ ያልገባ ነገር አለ። ኢንተርኔት ሲኖር ይቀመጣል።',
  pagesComing: 'ገጾችዎ እየመጡ ነው…',
  pagesLater: 'ኢንተርኔት ሲኖር ገጾችዎ ይመጣሉ።',

  saveBackup: 'መጠባበቂያ አስቀምጥ',
  myFile: 'የመጠባበቂያ ፋይሌ',
  fileHint: 'የጻፉት ሁሉ በአንድ ፋይል። ፋይሉ አልተቆለፈም፣ ስለዚህ በግል ቦታ ያስቀምጡት።',
  export: 'ፋይል አስቀምጥ', import: 'ፋይል ክፈት',
  found: (days, todos, duas) =>
    `ይህ መጠባበቂያ ${num(days)} ቀናት፣ ${num(todos)} ሥራዎች እና ${num(duas)} ዱዓዎች አሉት።`,
  mergeHint: 'አንድ ቀን በሁለቱም ካለ፣ የመጠባበቂያው ገጽ ይቀመጣል። ሌላ ምንም አይጠፋም።',
  bringIn: 'አስገባ', cancel: 'ይቅር',
  broughtIn: 'ተጠናቋል። ገጾችዎ ተመልሰዋል።',
  notOurs: 'ይህ የLi Ruhi መጠባበቂያ ፋይል አይደለም።',
  newer: 'ይህ ፋይል ከአዲስ Li Ruhi የመጣ ነው። እባክዎ መጀመሪያ መተግበሪያውን ያድሱ።',
  failed: 'አልተሳካም። ምንም አልተቀየረም።',
  folder: 'በራሱ ማስቀመጥ',
  folderHint: 'በዚህ ስልክ ላይ አቃፊ ይምረጡ። በጻፉ ቁጥር Li Ruhi አዲስ ፋይል እዚያ ያስቀምጣል።',
  chooseFolder: 'አቃፊ ምረጥ', otherFolder: 'ሌላ አቃፊ ምረጥ',
  folderSaved: (when) => `መጨረሻ የተቀመጠው ${when}`,
  folderAsks: 'ስልክዎ ከማስቀመጡ በፊት እንደገና ፈቃድ ይጠይቃል።',
  allowSaving: 'ማስቀመጥ ፍቀድ',
  copies: 'በመተግበሪያው ውስጥ ያሉ ቅጂዎች',
  copiesHint: 'መተግበሪያውን በከፈቱበት ቀን ሁሉ ቅጂ ይቀመጣል። ለስህተት ይረዳሉ፣ ስልኩ ከጠፋ ግን አይረዱም።',
  noCopies: 'የመጀመሪያው ቅጂ ነገ ይመጣል።',
  open: 'ክፈት',
}

export const LANGUAGES = { en, am }
export type Language = keyof typeof LANGUAGES

export const TextContext = createContext<Text>(en)
export const useText = () => useContext(TextContext)
