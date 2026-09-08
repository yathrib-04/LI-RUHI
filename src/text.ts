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

