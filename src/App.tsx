import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BotWelcomeArt,
  EmptyArt,
  LorryIcon,
  PaPaddyEmblem,
  PaddyBagIcon,
  PaddyFieldStrip,
  PeopleIcon,
  QaIcon,
  SuccessCheck,
} from './art';
import {
  DEFAULT_SEASONS, HealthSection, InvoiceSection, PinLockScreen, SeasonReportSection,
  SettingsSection, TamilCalendarSection, festivalBriefing, healthBriefing, tamilDate,
  type Appointment, type Invoice, type Medicine, type SeasonDef,
} from './features';
import { VoiceEntryPanel, VoiceMic, VoiceNotes, parseVoiceEntry, type ParsedVoiceEntry } from './voice';

type Lang = 'ta' | 'en';
type Page = 'home' | 'add' | 'people' | 'report' | 'house' | 'contacts' | 'documents';
type ContactType = 'customer' | 'supplier' | 'driver' | 'family' | 'other';
type DocCategory = 'bill' | 'receipt' | 'agreement' | 'id' | 'other';
type BillType = 'phone' | 'jio' | 'electricity' | 'water' | 'rent' | 'dth' | 'groceries' | 'medicine' | 'other';
type EntryType = 'in' | 'out';
type Mode = 'cash' | 'upi' | 'bank';
type OutCategory = 'paddy' | 'transport' | 'labour' | 'mill' | 'other';
type DailyCategory = 'food' | 'tea' | 'travel' | 'petrol' | 'medicine' | 'home' | 'mobile' | 'other';
type InCategory = 'sale' | 'advance' | 'opening' | 'other';
type AddTab = 'in' | 'out' | 'stock' | 'daily' | 'old';
type OldKind = 'in' | 'out' | 'daily' | 'stockIn' | 'stockOut' | 'opening';

interface LorryInfo {
  number: string;
  driver: string;
  phone: string;
  from: string;
  to: string;
  charge: number;
}

interface LorryTrip {
  id: string;
  date: string;
  lorry: LorryInfo;
  bags?: number;
  kg?: number;
  dir?: 'in' | 'out';
  paddyType?: string;
  person?: string;
}

interface Entry {
  id: string;
  type: EntryType;
  person: string;
  amount: number;
  date: string;
  category: string;
  note: string;
  mode: Mode;
  paddyType?: string;
  lorry?: LorryInfo;
  photo?: string;
}

interface DailyExpense {
  id: string;
  category: DailyCategory;
  amount: number;
  date: string;
  note: string;
  photo?: string;
}

interface BillPayment {
  id: string;
  date: string;
  amount: number;
}

interface HouseBill {
  id: string;
  type: BillType;
  name: string;
  amount: number;
  dueDate: string;
  repeatMonthly: boolean;
  note: string;
  account: string;
  paid: boolean;
  payments: BillPayment[];
  contactId?: string;
}

interface Reminder {
  id: string;
  text: string;
  date: string;
  done: boolean;
  contactId?: string;
  sentAt?: string;
}

interface Contact {
  id: string;
  name: string;
  phone: string;
  type: ContactType;
  note: string;
}

interface DocItem {
  id: string;
  title: string;
  category: DocCategory;
  date: string;
  note: string;
  photo: string;
}

interface StockEntry {
  id: string;
  dir: 'in' | 'out';
  bags: number;
  kg: number;
  date: string;
  person: string;
  note: string;
  paddyType?: string;
  lorry?: LorryInfo;
}

const PADDY_TYPES: { id: string; ta: string; en: string }[] = [
  { id: 'adt37', ta: 'ADT 37', en: 'ADT 37' },
  { id: 'adt43', ta: 'ADT 43', en: 'ADT 43' },
  { id: 'bpt5204', ta: 'BPT 5204', en: 'BPT 5204' },
  { id: 'ponni', ta: 'பொன்னி', en: 'Ponni' },
  { id: 'ir20', ta: 'IR 20', en: 'IR 20' },
  { id: 'co51', ta: 'CO 51', en: 'CO 51' },
  { id: 'try3', ta: 'TRY 3', en: 'TRY 3' },
  { id: 'whiteponni', ta: 'வெள்ளை பொன்னி', en: 'White Ponni' },
  { id: 'redrice', ta: 'சிவப்பு அரிசி', en: 'Red Rice' },
];

function paddyTypeLabel(value: string | undefined, lang: Lang): string {
  if (!value) return '';
  const known = PADDY_TYPES.find((p) => p.id === value);
  return known ? known[lang] : value;
}

function hasLorry(lorry?: LorryInfo): lorry is LorryInfo {
  return !!lorry && !!(lorry.number || lorry.driver || lorry.phone || lorry.from || lorry.to || lorry.charge);
}

interface Store {
  entries: Entry[];
  stock: StockEntry[];
  dailyExpenses: DailyExpense[];
  lang: Lang;
  reminders: Reminder[];
  peoplePhones: Record<string, string>;
  rates: Record<string, { rate: number; date: string }>;
  houseBills: HouseBill[];
  contacts: Contact[];
  documents: DocItem[];
  reminderSent: Record<string, string>;
  pinHash?: string;
  lastBackupAt?: string;
  invoices: Invoice[];
  seasons: SeasonDef[];
  medicines: Medicine[];
  appointments: Appointment[];
}

const STORAGE_KEY = 'nel-kanakku-v1';

const t = {
  ta: {
    appName: 'S.P.S',
    subtitle: 'நெல் கணக்கு · Nel Kanakku',
    headerLeadership: 'நிறுவனர்: சக்கரை நாடார் · MD: அழகேந்திரன்',
    aboutTitle: '👑 S.P.S பற்றி',
    founderRole: 'நிறுவனர்',
    founderName: 'திரு. சக்கரை நாடார்',
    founderLine: 'S.P.S-இன் அடித்தளம்',
    founderDesc: 'எங்கள் குடும்ப நெல் வியாபாரத்தின் வேரும் அடிப்படையும் அவரே. அவரது உழைப்பும் நேர்மையும் இன்றும் எங்களை வழிநடத்துகிறது.',
    mdRole: 'நிர்வாக இயக்குநர் (MD)',
    mdName: 'அழகேந்திரன்',
    mdDesc: 'நிறுவனரின் வழியில், S.P.S நெல் வியாபாரத்தை இன்று வழிநடத்துபவர்.',
    home: 'முகப்பு',
    add: 'சேர்',
    people: 'ஆட்கள்',
    report: 'அறிக்கை',
    todayIn: 'இன்று வந்த பணம்',
    todayOut: 'இன்று செலவு / அனுப்பியது',
    balance: 'மொத்த இருப்பு',
    monthIn: 'இந்த மாதம் வந்தது',
    monthOut: 'இந்த மாதம் செலவு',
    recent: 'சமீபத்திய பதிவுகள்',
    noEntries: 'இன்னும் பதிவுகள் இல்லை. கீழே உள்ள “சேர்” பொத்தானை அழுத்தி முதல் பதிவை சேர்க்கவும்.',
    moneyIn: 'பணம் வந்தது',
    moneyOut: 'பணம் அனுப்பினேன் / செலவு',
    stockTab: 'நெல் மூட்டை',
    fromWhom: 'யாரிடமிருந்து பணம் வந்தது?',
    toWhom: 'யாருக்கு அனுப்பினீர்கள் / யாருக்கு செலவு?',
    personName: 'பெயர்',
    amount: 'தொகை (₹)',
    date: 'தேதி',
    note: 'குறிப்பு (விருப்பம்)',
    notePlaceholder: 'எ.கா. 50 மூட்டை நெல்',
    paymentMode: 'பணம் எப்படி?',
    cash: 'ரொக்கம்',
    upi: 'UPI / GPay',
    bank: 'வங்கி',
    category: 'வகை',
    save: 'சேமி',
    saved: 'சேமிக்கப்பட்டது ✓',
    fillNameAmount: 'பெயரும் தொகையும் போடவும்',
    delete: 'அழி',
    confirmDelete: 'இந்த பதிவை அழிக்கவா?',
    received: 'வந்தது',
    sent: 'அனுப்பியது',
    netPending: 'நிகரம்',
    netReceivedMore: 'அவரிடமிருந்து அதிகம் வந்தது',
    netSentMore: 'அவருக்கு அதிகம் அனுப்பியது',
    netEqual: 'சரியாக உள்ளது',
    tapPerson: 'பதிவுகளைப் பார்க்க பெயரை அழுத்தவும்',
    noPeople: 'இன்னும் ஆட்கள் இல்லை. முதலில் பணப் பதிவு சேர்க்கவும்.',
    stock: 'நெல் இருப்பு',
    bags: 'மூட்டை',
    kg: 'கிலோ',
    bagsIn: 'மூட்டை வந்தது',
    bagsOut: 'மூட்டை போனது',
    currentStock: 'இப்போது இருப்பு',
    bagsCount: 'எத்தனை மூட்டை?',
    kgCount: 'எத்தனை கிலோ?',
    stockPerson: 'யாரிடமிருந்து / யாருக்கு?',
    fillStock: 'மூட்டை எண்ணிக்கை போடவும்',
    recentStock: 'சமீபத்திய மூட்டை பதிவுகள்',
    dailySummary: 'இன்றைய அறிக்கை',
    monthlySummary: 'இந்த மாத அறிக்கை',
    allTime: 'மொத்தம்',
    expenseByCategory: 'செலவு வகை வாரியாக',
    copyWhatsApp: 'WhatsApp அறிக்கை நகலெடு',
    copied: 'நகலெடுக்கப்பட்டது ✓ WhatsApp-இல் ஒட்டவும்',
    copyFailed: 'நகலெடுக்க முடியவில்லை',
    backup: 'காப்பு கோப்பு பதிவிறக்கம் (Backup)',
    paddyType: 'நெல் வகை',
    paddyTypePlaceholder: 'வேறு வகை என்றால் எழுதவும்',
    stockByType: 'வகை வாரியாக இருப்பு',
    typeNotNoted: 'வகை குறிப்பிடவில்லை',
    lorryDetails: '🚛 லாரி விவரம் (விருப்பம்)',
    lorryNumber: 'லாரி எண்',
    lorryNumberPlaceholder: 'எ.கா. TN 49 AB 1234',
    driverName: 'டிரைவர் பெயர்',
    driverPhone: 'டிரைவர் போன் எண்',
    fromPlace: 'எங்கிருந்து',
    toPlace: 'எங்கு',
    lorryCharge: 'லாரி வாடகை (₹)',
    lorryTrips: '🚛 லாரி பயணங்கள்',
    recentLorry: 'சமீபத்திய லாரி பயணங்கள்',
    noLorry: 'இன்னும் லாரி பயணங்கள் இல்லை. மூட்டை சேர்க்கும்போது லாரி விவரம் போடவும்.',
    callDriver: '📞 டிரைவருக்கு அழைக்கவும்',
    chargeWord: 'வாடகை',
    dailyExpense: 'தினசரி செலவு',
    todayDaily: 'இன்று தினசரி செலவு',
    monthDaily: 'இந்த மாதம் தினசரி செலவு',
    addDaily: 'தினசரி செலவு சேர்',
    recentDaily: 'சமீபத்திய தினசரி செலவுகள்',
    businessMoney: 'வியாபாரப் பணம்',
    personalDaily: 'சொந்த தினசரி செலவு (வியாபாரத்தில் சேராது)',
    fillAmount: 'தொகை போடவும்',
    voiceAdd: '🎤 பேசி பதிவு செய்',
    voiceNote: '🎤 பேசி எழுது',
    listening: '🎤 கேட்கிறேன்… பேசவும்',
    voiceHint: 'பெயரும் தொகையும் சொல்லவும். எ.கா. “முருகன் ஐம்பது ஆயிரம்”',
    voiceUnsupported: 'இந்த போனில் குரல் பதிவு வேலை செய்யவில்லை. Chrome போனில் முயற்சிக்கவும்.',
    voiceError: 'கேட்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    search: 'தேடு',
    searchPlaceholder: 'பெயர் அல்லது குறிப்பு தேடவும்',
    searchResults: 'தேடல் முடிவுகள்',
    noSearch: 'இதற்கு பதிவுகள் இல்லை',
    vsYesterday: 'நேற்றை விட',
    sameAsYesterday: 'நேற்று போலவே',
    filterToday: 'இன்று',
    filterWeek: 'இந்த வாரம்',
    filterMonth: 'இந்த மாதம்',
    filteredSummary: 'தேர்ந்த கால அறிக்கை',
    dailyByCategory: 'தினசரி செலவு வகை வாரியாக (இந்த மாதம்)',
    last7Days: 'கடந்த 7 நாட்கள் தினசரி செலவு',
    phone: 'போன் எண்',
    savePhone: 'போன் எண் சேமி',
    call: '📞 அழைக்கவும்',
    whatsappChat: '💬 WhatsApp',
    whatsappReminder: 'WhatsApp நினைவூட்டல்',
    copyReminder: 'நினைவூட்டல் நகலெடு',
    daysAgo: (n: number) => n === 0 ? 'இன்று கடைசி பதிவு' : `${n} நாட்களுக்கு முன் கடைசி பதிவு`,
    theyOwe: 'அவர் நமக்கு தர வேண்டும் (கடன் நிலுவை)',
    weOwe: 'நாம் அவருக்கு தர வேண்டும் / முன்பணம்',
    profitTitle: '💹 லாப கணக்கு',
    saleIncome: 'நெல் விற்பனை வருமானம்',
    paddyCost: 'நெல் வாங்கிய செலவு',
    transportCost: 'போக்குவரத்து செலவு',
    labourCost: 'கூலி செலவு',
    millCost: 'அரவை மில் செலவு',
    profit: 'லாபம்',
    loss: 'நஷ்டம்',
    rateCalc: '🧮 விலை கணக்கு (Rate Calculator)',
    calcBags: 'மூட்டை எண்ணிக்கை',
    calcKgPerBag: 'ஒரு மூட்டை கிலோ',
    calcRate: 'விலை',
    perKg: 'ஒரு கிலோவுக்கு',
    perQuintal: 'ஒரு குவிண்டாலுக்கு (100 கிலோ)',
    totalKg: 'மொத்த கிலோ',
    totalAmount: 'மொத்த தொகை',
    calcPerson: 'யார் பெயரில் சேமிக்க?',
    saveAsIn: '⬇ பணம் வந்ததாக சேமி',
    saveAsOut: '⬆ பணம் கொடுத்ததாக சேமி',
    fillCalc: 'மூட்டை, கிலோ, விலை, பெயர் போடவும்',
    printReport: '🖨 மாத அறிக்கை Print / PDF',
    billPhoto: '📷 பில் போட்டோ (விருப்பம்)',
    addPhoto: 'போட்டோ எடு / தேர்ந்தெடு',
    removePhoto: 'போட்டோ நீக்கு',
    viewPhoto: 'பில் போட்டோ',
    close: 'மூடு',
    morningBriefing: '🌅 காலை அறிக்கை கேளுங்கள்',
    myReminders: '🔔 என் நினைவூட்டல்கள்',
    reminderText: 'என்ன நினைவூட்ட வேண்டும்?',
    reminderPlaceholder: 'எ.கா. முருகனுக்கு பணம் கொடுக்க வேண்டும்',
    addReminder: 'நினைவூட்டல் சேர்',
    dueToday: 'இன்று செய்ய வேண்டும்!',
    overdue: 'தாமதம் ஆகிவிட்டது!',
    done: 'முடிந்தது',
    noReminders: 'நினைவூட்டல்கள் இல்லை',
    weatherTitle: '🌦 இன்றைய வானிலை',
    weatherLoading: 'வானிலை பார்க்கிறேன்…',
    weatherDenied: 'இடம் (location) அனுமதி கொடுத்தால் வானிலை தெரியும்.',
    weatherTry: 'வானிலை பார்',
    rainChance: 'மழை வாய்ப்பு',
    temperature: 'வெப்பநிலை',
    marketRate: '🌾 இன்றைய நெல் விலை',
    ratePerKg: 'ஒரு கிலோ விலை (₹)',
    saveRate: 'விலை சேமி',
    stockValue: 'இருப்பு மதிப்பு (மதிப்பீடு)',
    estBagKg: 'கிலோ போடாத மூட்டைக்கு 75 கிலோ என மதிப்பீடு',
    noRate: 'விலை போடவில்லை',
    monthEntries: 'இந்த மாத பதிவுகள்',
    house: '🏠 வீடு',
    houseTitle: '🏠 வீட்டு பில்கள்',
    houseSubtitle: 'போன் பில், Jio இணையம், EB பில் — எப்போது கட்ட வேண்டும் என்று இங்கே தெரியும்',
    addBill: 'பில் சேர்',
    editBill: 'பில் திருத்து',
    billType: 'பில் வகை',
    billName: 'பில் பெயர்',
    billNamePlaceholder: 'எ.கா. அப்பா போன் பில்',
    dueDate: 'கட்ட வேண்டிய தேதி',
    repeatMonthly: 'ஒவ்வொரு மாதமும் வருமா?',
    yesMonthly: '🔁 ஆம், மாதம் மாதம்',
    noOnce: 'ஒரு முறை மட்டும்',
    accountOptional: 'போன் / கணக்கு எண் (விருப்பம்)',
    fillBill: 'தொகையும் கட்ட வேண்டிய தேதியும் போடவும்',
    noBills: 'இன்னும் வீட்டு பில்கள் இல்லை. மேலே பில் வகையை தேர்ந்தெடுத்து முதல் பில்லை சேர்க்கவும்.',
    markPaid: '✓ கட்டிவிட்டேன்',
    paidWord: 'கட்டியாகிவிட்டது ✓',
    edit: '✏️ திருத்து',
    cancelEdit: 'திருத்தம் வேண்டாம்',
    paymentHistory: 'கட்டிய வரலாறு',
    noPayments: 'இன்னும் கட்டவில்லை',
    upcomingBills: 'வரவிருக்கும் பில்கள்',
    upcomingTotal: 'வரவிருக்கும் மொத்தம்',
    overdueTotal: 'தாமதமான பில்கள்',
    paidThisMonth: 'இந்த மாதம் கட்டியது',
    dueInDays: (n: number) => n === 1 ? 'நாளை கட்ட வேண்டும்' : `${n} நாட்களில் கட்ட வேண்டும்`,
    overdueDays: (n: number) => n === 1 ? '1 நாள் தாமதம்!' : `${n} நாட்கள் தாமதம்!`,
    monthlyBadge: '🔁 மாதம் மாதம்',
    nextDue: 'அடுத்து கட்ட வேண்டியது',
    houseOpen: 'வீட்டு பில்கள் பார்',
    categoriesHouse: {
      phone: '📱 போன் பில்',
      jio: '🌐 Jio இணையம்',
      electricity: '⚡ மின்சாரம் (EB)',
      water: '💧 தண்ணீர்',
      rent: '🏠 வீட்டு வாடகை',
      dth: '📺 DTH / கேபிள்',
      groceries: '🛒 மளிகை',
      medicine: '💊 மருந்து',
      other: 'மற்ற பில்',
    } as Record<BillType, string>,
    categoriesDaily: {
      food: '🍚 சாப்பாடு',
      tea: '☕ டீ / காபி',
      travel: '🚌 பயணம்',
      petrol: '⛽ பெட்ரோல்',
      medicine: '💊 மருந்து',
      home: '🏠 வீடு',
      mobile: '📱 மொபைல் ரீசார்ஜ்',
      other: 'மற்றவை',
    } as Record<DailyCategory, string>,
    categoriesOut: {
      paddy: 'நெல் வாங்கியது',
      transport: 'போக்குவரத்து / வண்டி',
      labour: 'கூலி',
      mill: 'அரவை மில்',
      other: 'மற்றவை',
    } as Record<OutCategory, string>,
    categoriesIn: {
      sale: 'நெல் விற்பனை',
      advance: 'முன்பணம்',
      opening: 'ஆரம்ப இருப்பு',
      other: 'மற்றவை',
    } as Record<InCategory, string>,
    contactsTitle: '📇 தொடர்புகள்',
    contactsSubtitle: 'பெயர் + WhatsApp எண் சேமித்தால், கடன் / பில் நினைவூட்டல் ஒரே அழுத்தில் WhatsApp-இல் அனுப்பலாம்',
    addContact: 'தொடர்பு சேர்',
    editContact: 'தொடர்பு திருத்து',
    contactName: 'பெயர்',
    whatsappNumber: 'WhatsApp எண்',
    contactType: 'வகை',
    contactNote: 'குறிப்பு (விருப்பம்)',
    fillContact: 'பெயரும் WhatsApp எண்ணும் போடவும்',
    noContacts: 'இன்னும் தொடர்புகள் இல்லை. மேலே பெயரும் எண்ணும் போட்டு சேர்க்கவும்.',
    importPeople: '👥 ஆட்கள் பட்டியலிலிருந்து சேர்',
    importHint: 'பெயரை அழுத்தினால் தொடர்பாக சேரும். பிறகு ✏️ அழுத்தி எண் போடவும்.',
    categoriesContact: { customer: '🛒 வாடிக்கையாளர்', supplier: '🌾 நெல் கொடுப்பவர்', driver: '🚛 டிரைவர்', family: '👨‍👩‍👧 குடும்பம்', other: 'மற்றவர்' } as Record<ContactType, string>,
    sendReminder: '💬 WhatsApp-இல் நினைவூட்டல் அனுப்பு',
    chooseContact: 'யாருக்கு அனுப்ப?',
    addContactFirst: 'முதலில் தொடர்பில் WhatsApp எண் சேர்க்கவும்',
    waHonestNote: 'குறிப்பு: “அனுப்பு” அழுத்தினால் WhatsApp திறந்து செய்தி தயாராக இருக்கும். அங்கே Send அழுத்தினால் போதும். (Browser தானாக WhatsApp அனுப்ப முடியாது.)',
    remindersToSend: '📩 அனுப்ப வேண்டிய நினைவூட்டல்கள்',
    markSent: '✓ அனுப்பியாகிவிட்டது',
    sentWord: 'அனுப்பியது ✓',
    noRemindersToSend: 'அனுப்ப வேண்டிய நினைவூட்டல்கள் இல்லை ✓',
    documentsTitle: '🗂 முக்கிய ஆவணங்கள்',
    documentsSubtitle: 'முக்கிய பில், ரசீது, ஒப்பந்தம் போட்டோக்களை இந்த App-இலேயே பத்திரமாக வைக்கவும்',
    addDocument: 'ஆவணம் சேர்',
    docTitle: 'ஆவணத்தின் பெயர்',
    docTitlePlaceholder: 'எ.கா. Jio பில் — டிசம்பர்',
    docCategory: 'வகை',
    categoriesDoc: { bill: '🧾 பில்', receipt: '🧾 ரசீது', agreement: '📜 ஒப்பந்தம்', id: '🪪 அடையாள அட்டை', other: '📄 மற்றவை' } as Record<DocCategory, string>,
    noDocuments: 'இன்னும் ஆவணங்கள் இல்லை. மேலே போட்டோ எடுத்து முதல் ஆவணத்தை சேர்க்கவும்.',
    fillDocument: 'போட்டோவும் பெயரும் போடவும்',
    storageUsed: 'App சேமிப்பு பயன்பாடு',
    storageWarn: '⚠️ சேமிப்பு நிரம்ப போகிறது. தேவையில்லாத போட்டோக்களை அழிக்கவும் அல்லது Backup எடுக்கவும்.',
    download: '⬇ பதிவிறக்கம்',
    share: '📤 பகிர்',
    openContacts: '📇 தொடர்புகள் பார்',
    openDocuments: '🗂 ஆவணங்கள் பார்',
    reminderFor: 'யாருக்கு நினைவூட்டல்? (விருப்பம்)',
    nobody: 'யாரும் இல்லை',
    oldAccount: '📚 பழைய கணக்கு சேர்',
    oldAccountHint: 'பழைய வருட கணக்குகளை இங்கே சேர்க்கவும். எந்த வருடமாக இருந்தாலும் அறிக்கையில் வரும்.',
    oldKind: 'பழைய கணக்கு வகை',
    openingBalance: 'ஆரம்ப இருப்பு',
    openingBalanceHint: 'பழைய கணக்கு தொடங்கும்போது கையில் இருந்த பணம். பெயர் போடாவிட்டால் “ஆரம்ப இருப்பு” என்று சேமிக்கும்.',
    year: 'வருடம்',
    fillOldDate: 'சரியான பழைய தேதியை போடவும்',
    yearReport: '📅 வருட அறிக்கை',
    selectYear: 'வருடத்தை தேர்ந்தெடுக்கவும்',
    monthWord: 'மாதம்',
    yearDaily: 'தினசரி செலவு (வருடம்)',
    stockInYear: 'வந்த மூட்டை (வருடம்)',
    stockOutYear: 'போன மூட்டை (வருடம்)',
    stockYearEnd: 'வருட இறுதி இருப்பு',
    yearEntries: 'இந்த வருட பதிவுகள்',
    monthBreakdown: 'மாதம் வாரியாக',
    printYearReport: '🖨 இந்த வருட அறிக்கை Print / PDF',
    noYearData: 'இந்த வருடத்தில் பதிவுகள் இல்லை',
    assistantTitle: '🤝 இன்றைய உதவி',
    minimize: 'சுருக்கு',
    expand: 'விரி',
    assistantGreeting: 'வணக்கம்! இன்றைய நிலவரம் இதோ:',
    listen: '🔊 கேளுங்கள்',
    stopListen: '⏹ நிறுத்து',
    quickVoice: '🎤 பேசி சேர்க்கவும்',
    pendingPeople: 'பண நிலுவை உள்ளவர்கள்',
    noPending: 'நிலுவை யாரும் இல்லை ✓',
    reminders: 'நினைவூட்டல்',
    remNoEntry: 'இன்று இன்னும் பதிவு போடவில்லை. பணம் வந்தாலோ செலவு செய்தாலோ பதிவு செய்யவும்.',
    remStockLow: 'நெல் இருப்பு குறைவாக உள்ளது. புது நெல் வாங்க திட்டமிடவும்.',
    remLorryCharge: 'சமீபத்திய லாரி வாடகை கொடுத்தீர்களா என்று சரிபார்க்கவும்:',
    remAllGood: 'எல்லாம் சரியாக உள்ளது ✓',
    speechUnsupported: 'இந்த போனில் குரல் வாசிப்பு வேலை செய்யவில்லை.',
    reportTitle: 'S.P.S நெல் கணக்கு அறிக்கை',
    inWord: 'வந்த பணம்',
    outWord: 'செலவு / அனுப்பியது',
  },
  en: {
    appName: 'S.P.S',
    subtitle: 'Nel Kanakku · நெல் கணக்கு',
    headerLeadership: 'Founder: Sakkarai Nadar · MD: Alagendran',
    aboutTitle: '👑 About S.P.S',
    founderRole: 'Founder',
    founderName: 'Mr Sakkarai Nadar',
    founderLine: 'The foundation of S.P.S',
    founderDesc: 'He is the root and base of our family paddy trade. His hard work and honesty guide us even today.',
    mdRole: 'Managing Director (MD)',
    mdName: 'Alagendran',
    mdDesc: 'Leading the S.P.S paddy trade today, in the founder’s footsteps.',
    home: 'Home',
    add: 'Add',
    people: 'People',
    report: 'Report',
    todayIn: 'Money in today',
    todayOut: 'Money out today',
    balance: 'Total balance',
    monthIn: 'In this month',
    monthOut: 'Out this month',
    recent: 'Recent entries',
    noEntries: 'No entries yet. Tap “Add” below to add your first entry.',
    moneyIn: 'Money received',
    moneyOut: 'Money sent / expense',
    stockTab: 'Paddy bags',
    fromWhom: 'Who did the money come from?',
    toWhom: 'Who did you send to / spend for?',
    personName: 'Name',
    amount: 'Amount (₹)',
    date: 'Date',
    note: 'Note (optional)',
    notePlaceholder: 'e.g. 50 bags paddy',
    paymentMode: 'How was it paid?',
    cash: 'Cash',
    upi: 'UPI / GPay',
    bank: 'Bank',
    category: 'Category',
    save: 'Save',
    saved: 'Saved ✓',
    fillNameAmount: 'Please enter name and amount',
    delete: 'Delete',
    confirmDelete: 'Delete this entry?',
    received: 'Received',
    sent: 'Sent',
    netPending: 'Net',
    netReceivedMore: 'Received more from them',
    netSentMore: 'Sent more to them',
    netEqual: 'Settled',
    tapPerson: 'Tap a name to see their entries',
    noPeople: 'No people yet. Add a money entry first.',
    stock: 'Paddy stock',
    bags: 'bags',
    kg: 'kg',
    bagsIn: 'Bags received',
    bagsOut: 'Bags sent out',
    currentStock: 'Stock now',
    bagsCount: 'How many bags?',
    kgCount: 'How many kg?',
    stockPerson: 'From whom / to whom?',
    fillStock: 'Please enter number of bags',
    recentStock: 'Recent bag entries',
    dailySummary: "Today's report",
    monthlySummary: 'This month report',
    allTime: 'All time',
    expenseByCategory: 'Expenses by category',
    copyWhatsApp: 'Copy WhatsApp report',
    copied: 'Copied ✓ Paste it in WhatsApp',
    copyFailed: 'Could not copy',
    backup: 'Download backup file',
    paddyType: 'Paddy type / variety',
    paddyTypePlaceholder: 'Or type another variety',
    stockByType: 'Stock by paddy type',
    typeNotNoted: 'Type not noted',
    lorryDetails: '🚛 Lorry details (optional)',
    lorryNumber: 'Lorry number',
    lorryNumberPlaceholder: 'e.g. TN 49 AB 1234',
    driverName: 'Driver name',
    driverPhone: 'Driver phone number',
    fromPlace: 'From place',
    toPlace: 'To place',
    lorryCharge: 'Lorry charge / vaadagai (₹)',
    lorryTrips: '🚛 Lorry trips',
    recentLorry: 'Recent lorry trips',
    noLorry: 'No lorry trips yet. Add lorry details when recording bags.',
    callDriver: '📞 Call driver',
    chargeWord: 'Charge',
    dailyExpense: 'Daily expenses',
    todayDaily: 'Daily expenses today',
    monthDaily: 'Daily expenses this month',
    addDaily: 'Add daily expense',
    recentDaily: 'Recent daily expenses',
    businessMoney: 'Business money',
    personalDaily: 'Personal daily expenses (not in business totals)',
    fillAmount: 'Please enter amount',
    voiceAdd: '🎤 Speak to add',
    voiceNote: '🎤 Speak note',
    listening: '🎤 Listening… please speak',
    voiceHint: 'Say name and amount. e.g. “Murugan fifty thousand”',
    voiceUnsupported: 'Voice typing does not work in this browser. Please try Chrome on the phone.',
    voiceError: 'Could not hear. Please try again.',
    search: 'Search',
    searchPlaceholder: 'Search name or note',
    searchResults: 'Search results',
    noSearch: 'No entries for this search',
    vsYesterday: 'vs yesterday',
    sameAsYesterday: 'Same as yesterday',
    filterToday: 'Today',
    filterWeek: 'This week',
    filterMonth: 'This month',
    filteredSummary: 'Selected period report',
    dailyByCategory: 'Daily expenses by category (this month)',
    last7Days: 'Daily expenses, last 7 days',
    phone: 'Phone number',
    savePhone: 'Save phone',
    call: '📞 Call',
    whatsappChat: '💬 WhatsApp',
    whatsappReminder: 'WhatsApp reminder',
    copyReminder: 'Copy reminder',
    daysAgo: (n: number) => n === 0 ? 'Last entry today' : `Last entry ${n} day${n === 1 ? '' : 's'} ago`,
    theyOwe: 'They have to pay us (pending)',
    weOwe: 'We have to pay them / advance',
    profitTitle: '💹 Profit kanakku',
    saleIncome: 'Paddy sale income',
    paddyCost: 'Paddy purchase cost',
    transportCost: 'Transport cost',
    labourCost: 'Labour cost',
    millCost: 'Mill cost',
    profit: 'Profit',
    loss: 'Loss',
    rateCalc: '🧮 Rate calculator',
    calcBags: 'Number of bags',
    calcKgPerBag: 'Kg per bag',
    calcRate: 'Rate',
    perKg: 'Per kg',
    perQuintal: 'Per quintal (100 kg)',
    totalKg: 'Total kg',
    totalAmount: 'Total amount',
    calcPerson: 'Save in whose name?',
    saveAsIn: '⬇ Save as money received',
    saveAsOut: '⬆ Save as money sent',
    fillCalc: 'Enter bags, kg, rate and name',
    printReport: '🖨 Print / PDF monthly report',
    billPhoto: '📷 Bill photo (optional)',
    addPhoto: 'Take / choose photo',
    removePhoto: 'Remove photo',
    viewPhoto: 'Bill photo',
    close: 'Close',
    morningBriefing: '🌅 Listen to morning briefing',
    myReminders: '🔔 My reminders',
    reminderText: 'What should I remind?',
    reminderPlaceholder: 'e.g. Pay Murugan',
    addReminder: 'Add reminder',
    dueToday: 'Due today!',
    overdue: 'Overdue!',
    done: 'Done',
    noReminders: 'No reminders',
    weatherTitle: "🌦 Today's weather",
    weatherLoading: 'Checking weather…',
    weatherDenied: 'Allow location to see weather.',
    weatherTry: 'Check weather',
    rainChance: 'Rain chance',
    temperature: 'Temperature',
    marketRate: "🌾 Today's paddy rate",
    ratePerKg: 'Rate per kg (₹)',
    saveRate: 'Save rate',
    stockValue: 'Stock value (estimate)',
    estBagKg: 'Bags without kg estimated at 75 kg/bag',
    noRate: 'No rate entered',
    monthEntries: 'This month entries',
    house: '🏠 House',
    houseTitle: '🏠 House bills',
    houseSubtitle: 'Phone bill, Jio internet, EB bill — see when to pay here',
    addBill: 'Add bill',
    editBill: 'Edit bill',
    billType: 'Bill type',
    billName: 'Bill name',
    billNamePlaceholder: "e.g. Appa's phone bill",
    dueDate: 'Due date (pay by)',
    repeatMonthly: 'Does it come every month?',
    yesMonthly: '🔁 Yes, monthly',
    noOnce: 'One time only',
    accountOptional: 'Phone / account number (optional)',
    fillBill: 'Please enter amount and due date',
    noBills: 'No house bills yet. Choose a bill type above and add your first bill.',
    markPaid: '✓ I paid it',
    paidWord: 'Paid ✓',
    edit: '✏️ Edit',
    cancelEdit: 'Cancel editing',
    paymentHistory: 'Payment history',
    noPayments: 'Not paid yet',
    upcomingBills: 'Upcoming bills',
    upcomingTotal: 'Upcoming total',
    overdueTotal: 'Overdue bills',
    paidThisMonth: 'Paid this month',
    dueInDays: (n: number) => n === 1 ? 'Pay tomorrow' : `Pay in ${n} days`,
    overdueDays: (n: number) => n === 1 ? '1 day overdue!' : `${n} days overdue!`,
    monthlyBadge: '🔁 Monthly',
    nextDue: 'Next due',
    houseOpen: 'See house bills',
    categoriesHouse: {
      phone: '📱 Phone bill',
      jio: '🌐 Jio Internet',
      electricity: '⚡ Electricity (EB)',
      water: '💧 Water',
      rent: '🏠 House rent',
      dth: '📺 DTH / Cable',
      groceries: '🛒 Groceries',
      medicine: '💊 Medicine',
      other: 'Other bill',
    } as Record<BillType, string>,
    categoriesDaily: {
      food: '🍚 Food',
      tea: '☕ Tea / coffee',
      travel: '🚌 Travel',
      petrol: '⛽ Petrol',
      medicine: '💊 Medicine',
      home: '🏠 Home',
      mobile: '📱 Mobile recharge',
      other: 'Other',
    } as Record<DailyCategory, string>,
    categoriesOut: {
      paddy: 'Paddy purchase',
      transport: 'Transport',
      labour: 'Labour',
      mill: 'Mill',
      other: 'Other',
    } as Record<OutCategory, string>,
    categoriesIn: {
      sale: 'Paddy sale',
      advance: 'Advance',
      opening: 'Opening balance',
      other: 'Other',
    } as Record<InCategory, string>,
    contactsTitle: '📇 Contacts',
    contactsSubtitle: 'Save name + WhatsApp number, then send kadan / bill reminders on WhatsApp in one tap',
    addContact: 'Add contact',
    editContact: 'Edit contact',
    contactName: 'Name',
    whatsappNumber: 'WhatsApp number',
    contactType: 'Type',
    contactNote: 'Note (optional)',
    fillContact: 'Please enter name and WhatsApp number',
    noContacts: 'No contacts yet. Add a name and number above.',
    importPeople: '👥 Add from People list',
    importHint: 'Tap a name to add it as a contact. Then tap ✏️ to add the number.',
    categoriesContact: { customer: '🛒 Customer', supplier: '🌾 Supplier', driver: '🚛 Driver', family: '👨‍👩‍👧 Family', other: 'Other' } as Record<ContactType, string>,
    sendReminder: '💬 Send reminder on WhatsApp',
    chooseContact: 'Send to whom?',
    addContactFirst: 'First add a WhatsApp number in Contacts',
    waHonestNote: 'Note: tapping Send opens WhatsApp with the message ready. Just tap Send there. (A browser cannot auto-send WhatsApp silently.)',
    remindersToSend: '📩 Reminders to send',
    markSent: '✓ Mark sent',
    sentWord: 'Sent ✓',
    noRemindersToSend: 'No reminders to send ✓',
    documentsTitle: '🗂 Important documents',
    documentsSubtitle: 'Keep important bill, receipt and agreement photos safely inside this app',
    addDocument: 'Add document',
    docTitle: 'Document name',
    docTitlePlaceholder: 'e.g. Jio bill — December',
    docCategory: 'Category',
    categoriesDoc: { bill: '🧾 Bill', receipt: '🧾 Receipt', agreement: '📜 Agreement', id: '🪪 ID card', other: '📄 Other' } as Record<DocCategory, string>,
    noDocuments: 'No documents yet. Take a photo above and add your first document.',
    fillDocument: 'Please add a photo and a name',
    storageUsed: 'App storage used',
    storageWarn: '⚠️ Storage is almost full. Delete unwanted photos or take a backup.',
    download: '⬇ Download',
    share: '📤 Share',
    openContacts: '📇 See contacts',
    openDocuments: '🗂 See documents',
    reminderFor: 'Remind whom? (optional)',
    nobody: 'Nobody',
    oldAccount: '📚 Add old account',
    oldAccountHint: 'Add accounts from previous years here. Any year will appear in the report.',
    oldKind: 'Old account type',
    openingBalance: 'Opening balance',
    openingBalanceHint: 'Money in hand when the old account started. If no name is entered, it is saved as “Opening balance”.',
    year: 'Year',
    fillOldDate: 'Please enter a valid past date',
    yearReport: '📅 Year-wise report',
    selectYear: 'Select year',
    monthWord: 'Month',
    yearDaily: 'Daily expenses (year)',
    stockInYear: 'Bags received (year)',
    stockOutYear: 'Bags sent out (year)',
    stockYearEnd: 'Stock at year end',
    yearEntries: 'Entries in this year',
    monthBreakdown: 'Month-wise breakdown',
    printYearReport: '🖨 Print / PDF this year report',
    noYearData: 'No entries in this year',
    assistantTitle: "🤝 Today's Assistant",
    minimize: 'Minimize',
    expand: 'Expand',
    assistantGreeting: "Vanakkam! Here is today's summary:",
    listen: '🔊 Listen',
    stopListen: '⏹ Stop',
    quickVoice: '🎤 Speak to add',
    pendingPeople: 'People with pending balance',
    noPending: 'No pending balances ✓',
    reminders: 'Reminders',
    remNoEntry: 'No entry added today yet. Please record money received or spent.',
    remStockLow: 'Paddy stock is low. Plan to buy more paddy.',
    remLorryCharge: 'Please check the recent lorry charge is paid:',
    remAllGood: 'Everything looks good ✓',
    speechUnsupported: 'Voice reading does not work in this browser.',
    reportTitle: 'S.P.S Nel Kanakku Report',
    inWord: 'Money in',
    outWord: 'Money out',
  },
} as const;

function todayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function daysUntil(dateStr: string): number {
  const a = new Date(todayStr() + 'T00:00:00').getTime();
  const b = new Date(dateStr + 'T00:00:00').getTime();
  return Math.round((b - a) / 86400000);
}

const BILL_TYPES: BillType[] = ['phone', 'jio', 'electricity', 'water', 'rent', 'dth', 'groceries', 'medicine', 'other'];

function billDisplayName(bill: HouseBill, lang: Lang): string {
  return bill.name.trim() || t[lang].categoriesHouse[bill.type].replace(/^\S+\s/, '');
}

function billStatusText(bill: HouseBill, lang: Lang): string {
  const L = t[lang];
  if (bill.paid) return L.paidWord;
  const d = daysUntil(bill.dueDate);
  if (d < 0) return `⚠️ ${L.overdueDays(-d)}`;
  if (d === 0) return `⚠️ ${L.dueToday}`;
  return L.dueInDays(d);
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  'ஒன்று': 1, 'ஒரு': 1, 'இரண்டு': 2, 'ரெண்டு': 2, 'மூன்று': 3, 'மூணு': 3, 'நான்கு': 4, 'நாலு': 4,
  'ஐந்து': 5, 'அஞ்சு': 5, 'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8, 'ஒன்பது': 9, 'பத்து': 10,
  'பதினொன்று': 11, 'பன்னிரண்டு': 12, 'பதிமூன்று': 13, 'பதினான்கு': 14, 'பதினைந்து': 15,
  'பதினாறு': 16, 'பதினேழு': 17, 'பதினெட்டு': 18, 'பத்தொன்பது': 19,
  'இருபது': 20, 'முப்பது': 30, 'நாற்பது': 40, 'ஐம்பது': 50, 'அறுபது': 60,
  'எழுபது': 70, 'எண்பது': 80, 'தொண்ணூறு': 90,
  'நூறு': 100, 'இருநூறு': 200, 'முந்நூறு': 300, 'நானூறு': 400, 'ஐந்நூறு': 500,
  'அறுநூறு': 600, 'எழுநூறு': 700, 'எண்ணூறு': 800, 'தொள்ளாயிரம்': 900,
};
const MULTIPLIERS: Record<string, number> = {
  hundred: 100, thousand: 1000, lakh: 100000, lakhs: 100000, crore: 10000000,
  'ஆயிரம்': 1000, 'லட்சம்': 100000, 'லட்ச': 100000, 'கோடி': 10000000,
};
const CURRENCY_WORDS = new Set(['rupees', 'rupee', 'rs', '₹', 'ரூபாய்', 'ரூபா']);

function parseSpokenAmount(text: string): { amount?: number; rest: string } {
  const normalized = text
    .replace(/[௦-௯]/g, (ch) => String('௦௧௨௩௪௫௬௭௮௯'.indexOf(ch)))
    .replace(/,/g, '');
  const digitMatch = normalized.match(/\d+(?:\.\d+)?/);
  if (digitMatch) {
    const rest = normalized.replace(digitMatch[0], ' ').split(/\s+/).filter((w) => w && !CURRENCY_WORDS.has(w.toLowerCase())).join(' ').trim();
    return { amount: Number(digitMatch[0]), rest };
  }
  const tokens = normalized.split(/\s+/).filter(Boolean);
  let total = 0;
  let current = 0;
  let found = false;
  const restTokens: string[] = [];
  for (const raw of tokens) {
    const tok = raw.toLowerCase().replace(/[.,!?]/g, '');
    if (CURRENCY_WORDS.has(tok)) continue;
    if (tok in NUMBER_WORDS) {
      found = true;
      const v = NUMBER_WORDS[tok];
      current = v >= 100 ? (current || 1) * v : current + v;
    } else if (tok in MULTIPLIERS) {
      found = true;
      const m = MULTIPLIERS[tok];
      if (m === 100) current = (current || 1) * 100;
      else { total += (current || 1) * m; current = 0; }
    } else {
      restTokens.push(raw);
    }
  }
  const amount = total + current;
  return found && amount > 0 ? { amount, rest: restTokens.join(' ').trim() } : { rest: text.trim() };
}

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function fmt(n: number): string {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

function fmtDate(date: string, lang: Lang): string {
  const d = new Date(date + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Store>;
      return {
        entries: Array.isArray(parsed.entries) ? parsed.entries : [],
        stock: Array.isArray(parsed.stock) ? parsed.stock : [],
        dailyExpenses: Array.isArray(parsed.dailyExpenses) ? parsed.dailyExpenses : [],
        lang: parsed.lang === 'en' ? 'en' : 'ta',
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
        peoplePhones: parsed.peoplePhones && typeof parsed.peoplePhones === 'object' ? parsed.peoplePhones : {},
        rates: parsed.rates && typeof parsed.rates === 'object' ? parsed.rates : {},
        houseBills: Array.isArray(parsed.houseBills) ? parsed.houseBills.map((b) => ({ ...b, payments: Array.isArray(b.payments) ? b.payments : [], paid: !!b.paid })) : [],
        contacts: Array.isArray(parsed.contacts) && parsed.contacts.length > 0
          ? parsed.contacts
          : Object.entries(parsed.peoplePhones && typeof parsed.peoplePhones === 'object' ? parsed.peoplePhones : {})
              .filter(([, phone]) => !!phone)
              .map(([name, phone]) => ({ id: `contact-${name}`, name, phone: String(phone), type: 'other' as ContactType, note: '' })),
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        reminderSent: parsed.reminderSent && typeof parsed.reminderSent === 'object' ? parsed.reminderSent : {},
        pinHash: typeof parsed.pinHash === 'string' && parsed.pinHash ? parsed.pinHash : undefined,
        lastBackupAt: typeof parsed.lastBackupAt === 'string' ? parsed.lastBackupAt : undefined,
        invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
        seasons: Array.isArray(parsed.seasons) && parsed.seasons.length ? parsed.seasons : DEFAULT_SEASONS,
        medicines: Array.isArray(parsed.medicines) ? parsed.medicines.map((m) => ({ ...m, takenDates: Array.isArray(m.takenDates) ? m.takenDates : [] })) : [],
        appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
      };
    }
  } catch {
    // corrupted storage -> start fresh
  }
  return { entries: [], stock: [], dailyExpenses: [], lang: 'ta', reminders: [], peoplePhones: {}, rates: {}, houseBills: [], contacts: [], documents: [], reminderSent: {}, invoices: [], seasons: DEFAULT_SEASONS, medicines: [], appointments: [] };
}


/* ---------------- Collapsible section (minimize / expand) ---------------- */
function Fold(props: {
  id: string;
  lang: Lang;
  title: ReactNode;
  summary?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const L = t[props.lang];
  // Manoj's rule: every section starts minimized when the page lands.
  // Open state is intentionally NOT restored from storage on reload.
  const [open, setOpen] = useState<boolean>(false);
  const toggle = () => setOpen((prev) => !prev);
  return (
    <section className={`fold ${props.className ?? ''} ${open ? 'is-open' : 'is-closed'}`}>
      <div className="fold-head">
        <div className="fold-title-wrap">
          <h2 className="fold-title">{props.title}</h2>
          {!open && props.summary ? <p className="fold-summary">{props.summary}</p> : null}
        </div>
        <button
          type="button"
          className="fold-btn"
          onClick={toggle}
          aria-expanded={open}
          aria-label={`${open ? L.minimize : L.expand}: ${typeof props.title === 'string' ? props.title : ''}`}
        >
          <span aria-hidden="true">{open ? '➖' : '➕'}</span> {open ? L.minimize : L.expand}
        </button>
      </div>
      <div className="fold-body" aria-hidden={!open}>
        <div className="fold-inner">{props.children}</div>
      </div>
    </section>
  );
}

function SpsLogo() {
  const grains = [0, 1, 2, 3, 4, 5];
  return (
    <svg className="sps-logo" viewBox="0 0 140 140" role="img" aria-label="S.P.S logo">
      <defs>
        <linearGradient id="spsShield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1f7a3d" />
          <stop offset="55%" stopColor="#14532a" />
          <stop offset="100%" stopColor="#0b3319" />
        </linearGradient>
        <linearGradient id="spsGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe9a3" />
          <stop offset="55%" stopColor="#e8b84b" />
          <stop offset="100%" stopColor="#b8860b" />
        </linearGradient>
      </defs>
      <path d="M70 6 L122 20 V68 C122 102 100 124 70 134 C40 124 18 102 18 68 V20 Z" fill="url(#spsShield)" stroke="url(#spsGold)" strokeWidth="6" />
      <path d="M70 15 L113 27 V68 C113 96 95 115 70 124 C45 115 27 96 27 68 V27 Z" fill="none" stroke="#f2cd72" strokeWidth="1.6" opacity="0.75" />
      {/* Wreath hugs the far left/right edges, clear of the letters */}
      <path d="M27 112 C22 84 23 56 31 34" stroke="#d9a441" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M113 112 C118 84 117 56 109 34" stroke="#d9a441" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {grains.map((i) => {
        const y = 104 - i * 13;
        const x = 25 + Math.sin(i * 0.6) * 2;
        return (
          <g key={`l${i}`}>
            <ellipse cx={x} cy={y} rx="6" ry="2.8" fill={i % 2 ? '#e8b84b' : '#f2cd72'} transform={`rotate(${-55 + i * 6} ${x} ${y})`} />
            <ellipse cx={140 - x} cy={y} rx="6" ry="2.8" fill={i % 2 ? '#f2cd72' : '#e8b84b'} transform={`rotate(${55 - i * 6} ${140 - x} ${y})`} />
          </g>
        );
      })}
      <g transform="translate(70 32)">
        <path d="M0 12 C0 3 0 -4 0 -11" stroke="#f2cd72" strokeWidth="2.6" strokeLinecap="round" />
        <ellipse cx="-6" cy="-4" rx="6" ry="3" fill="#f2cd72" transform="rotate(-38 -6 -4)" />
        <ellipse cx="6" cy="-4" rx="6" ry="3" fill="#e8b84b" transform="rotate(38 6 -4)" />
        <ellipse cx="-5" cy="4" rx="6" ry="3" fill="#e8b84b" transform="rotate(-38 -5 4)" />
        <ellipse cx="5" cy="4" rx="6" ry="3" fill="#f2cd72" transform="rotate(38 5 4)" />
      </g>
      <path d="M50 98 H90" stroke="#f2cd72" strokeWidth="2.4" strokeLinecap="round" />
      {/* Letters render last, on top of everything, with a dark outline so they always read clearly */}
      <text x="70" y="86" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="30" fontWeight="800" letterSpacing="0.5" textLength="68" lengthAdjust="spacingAndGlyphs" fill="url(#spsGold)" stroke="#0b3319" strokeWidth="0.8" paintOrder="stroke">S.P.S</text>
      <circle cx="70" cy="108" r="3.4" fill="#f2cd72" />
    </svg>
  );
}

function MicButton(props: {
  lang: Lang;
  label: string;
  big?: boolean;
  onText: (text: string) => void;
  onError: (msg: string) => void;
}) {
  const L = t[props.lang];
  const [listening, setListening] = useState(false);
  const start = () => {
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w.SpeechRecognition || w.webkitSpeechRecognition) as
      | (new () => {
          lang: string;
          interimResults: boolean;
          maxAlternatives: number;
          onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
        })
      | undefined;
    if (!Ctor) {
      props.onError(L.voiceUnsupported);
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = props.lang === 'ta' ? 'ta-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript?.trim();
        if (text) props.onText(text);
      };
      rec.onerror = () => { setListening(false); props.onError(L.voiceError); };
      rec.onend = () => setListening(false);
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      props.onError(L.voiceUnsupported);
    }
  };
  return (
    <button
      type="button"
      className={`mic-btn${props.big ? ' big' : ''}${listening ? ' listening' : ''}`}
      onClick={start}
      aria-label={props.label}
    >
      {listening ? L.listening : props.label}
    </button>
  );
}

function Trend(props: { lang: Lang; today: number; yesterday: number }) {
  const L = t[props.lang];
  const diff = props.today - props.yesterday;
  if (diff === 0) return <div className="trend flat">➖ {L.sameAsYesterday}</div>;
  return (
    <div className={`trend ${diff > 0 ? 'up' : 'down'}`}>
      {diff > 0 ? '▲' : '▼'} {fmt(Math.abs(diff))} {L.vsYesterday}
    </div>
  );
}


function daysSince(date: string): number {
  const a = new Date(date + 'T00:00:00').getTime();
  const b = new Date(todayStr() + 'T00:00:00').getTime();
  return Math.max(0, Math.round((b - a) / 86400000));
}

function cleanPhone(phone: string): string {
  const d = phone.replace(/[^0-9]/g, '');
  if (d.length === 10) return '91' + d;
  return d;
}

function waLink(phone: string, message: string): string {
  return `https://wa.me/${cleanPhone(phone)}?text=${encodeURIComponent(message)}`;
}

function kadanMessage(name: string, net: number, lang: Lang): string {
  if (lang === 'ta') {
    return `வணக்கம் ${name}, S.P.S நெல் கணக்கிலிருந்து நினைவூட்டல். ${net < 0 ? `நீங்கள் எங்களுக்கு ${fmt(Math.abs(net))} தர வேண்டியுள்ளது.` : net > 0 ? `நாங்கள் உங்களுக்கு ${fmt(Math.abs(net))} தர வேண்டியுள்ளது.` : 'கணக்கு சரியாக உள்ளது.'} தயவுசெய்து உறுதிப்படுத்தவும். நன்றி!`;
  }
  return `Vanakkam ${name}, reminder from S.P.S Nel Kanakku. ${net < 0 ? `You have to pay us ${fmt(Math.abs(net))}.` : net > 0 ? `We have to pay you ${fmt(Math.abs(net))}.` : 'Your account is settled.'} Please confirm. Thank you!`;
}

function billMessage(bill: HouseBill, lang: Lang): string {
  const name = billDisplayName(bill, lang);
  if (lang === 'ta') {
    return `வணக்கம், S.P.S நினைவூட்டல்: ${name} பில் ${fmt(bill.amount)} — ${fmtDate(bill.dueDate, lang)} (${billStatusText(bill, lang)}) கட்ட வேண்டும்.${bill.account ? ` எண்: ${bill.account}.` : ''} தயவுசெய்து கவனிக்கவும். நன்றி!`;
  }
  return `Vanakkam, S.P.S reminder: ${name} bill ${fmt(bill.amount)} — pay by ${fmtDate(bill.dueDate, lang)} (${billStatusText(bill, lang)}).${bill.account ? ` Number: ${bill.account}.` : ''} Please take care. Thank you!`;
}

function customReminderMessage(reminder: Reminder, lang: Lang): string {
  if (lang === 'ta') {
    return `வணக்கம், S.P.S நினைவூட்டல்: ${reminder.text} — ${fmtDate(reminder.date, lang)}. தயவுசெய்து கவனிக்கவும். நன்றி!`;
  }
  return `Vanakkam, S.P.S reminder: ${reminder.text} — ${fmtDate(reminder.date, lang)}. Please take care. Thank you!`;
}

function findContact(contacts: Contact[], name?: string, contactId?: string): Contact | undefined {
  if (contactId) {
    const byId = contacts.find((c) => c.id === contactId);
    if (byId) return byId;
  }
  if (name) return contacts.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());
  return undefined;
}

/* One-tap WhatsApp reminder: choose contact, tap Send, WhatsApp opens with message ready. */
function WaReminder(props: {
  lang: Lang;
  contacts: Contact[];
  message: string;
  defaultName?: string;
  defaultContactId?: string;
  onSent?: () => void;
  onSelectContact?: (contactId: string) => void;
  openContacts: () => void;
  compact?: boolean;
}) {
  const L = t[props.lang];
  const withPhone = props.contacts.filter((c) => cleanPhone(c.phone).length >= 10);
  const preferred = findContact(withPhone, props.defaultName, props.defaultContactId);
  const [selectedId, setSelectedId] = useState(preferred?.id ?? withPhone[0]?.id ?? '');
  const selected = withPhone.find((c) => c.id === selectedId) ?? preferred ?? withPhone[0];
  if (withPhone.length === 0) {
    return (
      <div className="wa-reminder">
        <button type="button" className="person-btn wa-remind" onClick={props.openContacts}>
          📇 {L.addContactFirst}
        </button>
      </div>
    );
  }
  return (
    <div className={`wa-reminder${props.compact ? ' compact' : ''}`}>
      <label className="wa-reminder-label">
        {L.chooseContact}
        <select
          value={selected?.id ?? ''}
          onChange={(e) => { setSelectedId(e.target.value); props.onSelectContact?.(e.target.value); }}
          aria-label={L.chooseContact}
        >
          {withPhone.map((c) => (
            <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>
          ))}
        </select>
      </label>
      {selected && (
        <a
          className="person-btn wa-remind wa-send-btn"
          href={waLink(selected.phone, props.message)}
          target="_blank"
          rel="noreferrer"
          onClick={() => props.onSent?.()}
        >
          {L.sendReminder}
        </a>
      )}
    </div>
  );
}

interface ProfitRow { sale: number; paddy: number; transport: number; labour: number; mill: number; profit: number }
function profitFor(entries: Entry[], inPeriod: (date: string) => boolean): ProfitRow {
  const sum = (type: EntryType, cat: string) =>
    entries.filter((e) => e.type === type && e.category === cat && inPeriod(e.date)).reduce((a, e) => a + e.amount, 0);
  const sale = sum('in', 'sale');
  const paddy = sum('out', 'paddy');
  const transport = sum('out', 'transport');
  const labour = sum('out', 'labour');
  const mill = sum('out', 'mill');
  return { sale, paddy, transport, labour, mill, profit: sale - paddy - transport - labour - mill };
}

async function compressPhoto(file: File, maxSize = 900): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const max = maxSize;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

interface WeatherInfo { temp: number; rainChance: number | null; code: number }
function weatherWord(code: number, lang: Lang): string {
  const ta = lang === 'ta';
  if (code === 0) return ta ? '☀️ வெயில்' : '☀️ Sunny';
  if (code <= 3) return ta ? '⛅ மேகமூட்டம்' : '⛅ Cloudy';
  if (code === 45 || code === 48) return ta ? '🌫 பனி மூட்டம்' : '🌫 Fog';
  if (code >= 51 && code <= 67) return ta ? '🌦 மழை' : '🌦 Rain';
  if (code >= 80 && code <= 82) return ta ? '🌧 கன மழை' : '🌧 Heavy rain';
  if (code >= 95) return ta ? '⛈ இடி மழை' : '⛈ Thunderstorm';
  return ta ? '🌤 வானிலை' : '🌤 Weather';
}

export default function App() {
  const [store, setStore] = useState<Store>(loadStore);
  const [page, setPage] = useState<Page>('home');
  const [addTab, setAddTab] = useState<AddTab>('in');
  const [search, setSearch] = useState('');
  const [openPerson, setOpenPerson] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [viewPhoto, setViewPhoto] = useState<{ src: string; title: string } | null>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherState, setWeatherState] = useState<'idle' | 'loading' | 'denied' | 'error'>('idle');
  const [reminderText, setReminderText] = useState('');
  const [reminderDate, setReminderDate] = useState(addDays(todayStr(), 1));
  const [reminderContactId, setReminderContactId] = useState('');
  const [rateType, setRateType] = useState('');
  const [rateValue, setRateValue] = useState('');
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try { return sessionStorage.getItem('sps-unlocked') === '1'; } catch { return false; }
  });

  const lang = store.lang;
  const L = t[lang];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // storage full/unavailable: keep app usable in-memory
    }
    document.documentElement.lang = lang === 'ta' ? 'ta' : 'en';
  }, [store, lang]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const loadWeather = () => {
    if (!navigator.geolocation) { setWeatherState('error'); return; }
    setWeatherState('loading');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&daily=precipitation_probability_max&forecast_days=1&timezone=auto`,
          );
          const data = await res.json();
          setWeather({
            temp: Math.round(data.current.temperature_2m),
            code: data.current.weather_code,
            rainChance: data.daily?.precipitation_probability_max?.[0] ?? null,
          });
          setWeatherState('idle');
        } catch {
          setWeatherState('error');
        }
      },
      () => setWeatherState('denied'),
      { timeout: 10000 },
    );
  };
  useEffect(() => { loadWeather(); }, []);

  const today = todayStr();
  const monthPrefix = today.slice(0, 7);

  const sums = useMemo(() => {
    const sum = (list: Entry[]) => list.reduce((a, e) => a + e.amount, 0);
    const ins = store.entries.filter((e) => e.type === 'in');
    const outs = store.entries.filter((e) => e.type === 'out');
    const yesterday = addDays(today, -1);
    const dailySum = (list: DailyExpense[]) => list.reduce((a, e) => a + e.amount, 0);
    return {
      todayIn: sum(ins.filter((e) => e.date === today)),
      todayOut: sum(outs.filter((e) => e.date === today)),
      yesterdayIn: sum(ins.filter((e) => e.date === yesterday)),
      yesterdayOut: sum(outs.filter((e) => e.date === yesterday)),
      monthIn: sum(ins.filter((e) => e.date.startsWith(monthPrefix))),
      monthOut: sum(outs.filter((e) => e.date.startsWith(monthPrefix))),
      totalIn: sum(ins),
      totalOut: sum(outs),
      todayDaily: dailySum(store.dailyExpenses.filter((e) => e.date === today)),
      yesterdayDaily: dailySum(store.dailyExpenses.filter((e) => e.date === yesterday)),
      monthDaily: dailySum(store.dailyExpenses.filter((e) => e.date.startsWith(monthPrefix))),
    };
  }, [store.entries, store.dailyExpenses, today, monthPrefix]);

  const balance = sums.totalIn - sums.totalOut;

  const stockNow = useMemo(() => {
    let bags = 0;
    let kg = 0;
    for (const s of store.stock) {
      const sign = s.dir === 'in' ? 1 : -1;
      bags += sign * s.bags;
      kg += sign * s.kg;
    }
    return { bags, kg };
  }, [store.stock]);

  const stockByType = useMemo(() => {
    const map = new Map<string, { type: string; bags: number; kg: number }>();
    for (const s of store.stock) {
      const key = s.paddyType || '';
      const row = map.get(key) ?? { type: key, bags: 0, kg: 0 };
      const sign = s.dir === 'in' ? 1 : -1;
      row.bags += sign * s.bags;
      row.kg += sign * s.kg;
      map.set(key, row);
    }
    return [...map.values()]
      .filter((r) => r.bags !== 0 || r.kg !== 0)
      .sort((a, b) => b.bags - a.bags);
  }, [store.stock]);

  const lorryTrips = useMemo(() => {
    const trips: LorryTrip[] = [];
    for (const s of store.stock) {
      if (hasLorry(s.lorry)) {
        trips.push({ id: `stock-${s.id}`, date: s.date, lorry: s.lorry, bags: s.bags, kg: s.kg, dir: s.dir, paddyType: s.paddyType, person: s.person });
      }
    }
    for (const e of store.entries) {
      if (hasLorry(e.lorry)) {
        trips.push({ id: `entry-${e.id}`, date: e.date, lorry: e.lorry, paddyType: e.paddyType, person: e.person });
      }
    }
    return trips.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [store.stock, store.entries]);

  const sortedEntries = useMemo(
    () => [...store.entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [store.entries],
  );
  const sortedStock = useMemo(
    () => [...store.stock].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [store.stock],
  );

  const sortedDaily = useMemo(
    () => [...store.dailyExpenses].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [store.dailyExpenses],
  );

  const searchQuery = search.trim().toLowerCase();
  const searchEntries = searchQuery
    ? sortedEntries.filter((e) =>
        `${e.person} ${e.note} ${e.category}`.toLowerCase().includes(searchQuery))
    : [];
  const searchDaily = searchQuery
    ? sortedDaily.filter((e) =>
        `${e.note} ${L.categoriesDaily[e.category] ?? ''}`.toLowerCase().includes(searchQuery))
    : [];
  const searchStock = searchQuery
    ? sortedStock.filter((e) =>
        `${e.person} ${e.note} ${e.paddyType ? paddyTypeLabel(e.paddyType, lang) : ''}`.toLowerCase().includes(searchQuery))
    : [];

  const people = useMemo(() => {
    const map = new Map<string, { name: string; received: number; sent: number; entries: Entry[] }>();
    for (const e of sortedEntries) {
      const key = e.person.trim().toLowerCase();
      const row = map.get(key) ?? { name: e.person.trim(), received: 0, sent: 0, entries: [] };
      if (e.type === 'in') row.received += e.amount;
      else row.sent += e.amount;
      row.entries.push(e);
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => b.received + b.sent - (a.received + a.sent));
  }, [sortedEntries]);

  const categoryLabel = (e: Entry): string => {
    if (e.type === 'out') return L.categoriesOut[e.category as OutCategory] ?? L.categoriesOut.other;
    return L.categoriesIn[e.category as InCategory] ?? L.categoriesIn.other;
  };
  const modeLabel = (m: Mode): string => (m === 'cash' ? L.cash : m === 'upi' ? L.upi : L.bank);

  const deleteEntry = (id: string) => {
    if (!window.confirm(L.confirmDelete)) return;
    setStore((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }));
  };
  const deleteStock = (id: string) => {
    if (!window.confirm(L.confirmDelete)) return;
    setStore((s) => ({ ...s, stock: s.stock.filter((e) => e.id !== id) }));
  };

  const deleteDaily = (id: string) => {
    if (!window.confirm(L.confirmDelete)) return;
    setStore((s) => ({ ...s, dailyExpenses: s.dailyExpenses.filter((e) => e.id !== id) }));
  };

  const dailyRow = (e: DailyExpense) => (
    <li key={e.id} className="entry daily">
      <div className="entry-main">
        <div className="entry-person">{L.categoriesDaily[e.category] ?? L.categoriesDaily.other}</div>
        <div className="entry-meta">
          {fmtDate(e.date, lang)} · {L.dailyExpense}
          {e.note ? ` · ${e.note}` : ''}
        </div>
      </div>
      {e.photo && (
        <button type="button" className="photo-thumb" onClick={() => setViewPhoto({ src: e.photo!, title: L.viewPhoto })} aria-label={L.viewPhoto}>
          <img src={e.photo} alt={L.viewPhoto} />
        </button>
      )}
      <div className="entry-amount daily">− {fmt(e.amount)}</div>
      <button type="button" className="delete-btn" aria-label={L.delete} onClick={() => deleteDaily(e.id)}>
        🗑
      </button>
    </li>
  );

  const entryRow = (e: Entry) => (
    <li key={e.id} className={`entry ${e.type}`}>
      <div className="entry-main">
        <div className="entry-person">{e.person}</div>
        <div className="entry-meta">
          {fmtDate(e.date, lang)} · {categoryLabel(e)} · {modeLabel(e.mode)}
          {e.paddyType ? ` · 🌾 ${paddyTypeLabel(e.paddyType, lang)}` : ''}
          {hasLorry(e.lorry) && e.lorry.number ? ` · 🚛 ${e.lorry.number}` : ''}
          {e.note ? ` · ${e.note}` : ''}
        </div>
      </div>
      {e.photo && (
        <button type="button" className="photo-thumb" onClick={() => setViewPhoto({ src: e.photo!, title: L.viewPhoto })} aria-label={L.viewPhoto}>
          <img src={e.photo} alt={L.viewPhoto} />
        </button>
      )}
      <div className={`entry-amount ${e.type}`}>
        {e.type === 'in' ? '+' : '−'} {fmt(e.amount)}
      </div>
      <button type="button" className="delete-btn" aria-label={L.delete} onClick={() => deleteEntry(e.id)}>
        🗑
      </button>
    </li>
  );

  const stockRow = (s: StockEntry) => (
    <li key={s.id} className={`entry ${s.dir === 'in' ? 'in' : 'out'}`}>
      <div className="entry-main">
        <div className="entry-person">
          {s.dir === 'in' ? L.bagsIn : L.bagsOut}
          {s.person ? ` · ${s.person}` : ''}
        </div>
        <div className="entry-meta">
          {fmtDate(s.date, lang)}
          {s.paddyType ? ` · 🌾 ${paddyTypeLabel(s.paddyType, lang)}` : ''}
          {hasLorry(s.lorry) && s.lorry.number ? ` · 🚛 ${s.lorry.number}` : ''}
          {s.note ? ` · ${s.note}` : ''}
        </div>
      </div>
      <div className={`entry-amount ${s.dir === 'in' ? 'in' : 'out'}`}>
        {s.dir === 'in' ? '+' : '−'} {s.bags} {L.bags}
        {s.kg ? <span className="entry-kg"> ({s.kg} {L.kg})</span> : null}
      </div>
      <button type="button" className="delete-btn" aria-label={L.delete} onClick={() => deleteStock(s.id)}>
        🗑
      </button>
    </li>
  );

  const lorryTripRow = (trip: (typeof lorryTrips)[number]) => (
    <li key={trip.id} className="lorry-card">
      <div className="lorry-head">
        <span className="lorry-head-main"><LorryIcon />{trip.lorry.number || L.lorryTrips}</span>
        <span className="lorry-date">{fmtDate(trip.date, lang)}</span>
      </div>
      <div className="lorry-meta">
        {trip.lorry.from || trip.lorry.to ? (
          <div>{trip.lorry.from || '—'} → {trip.lorry.to || '—'}</div>
        ) : null}
        {trip.bags ? (
          <div>
            {trip.dir === 'out' ? '⬆' : '⬇'} {trip.bags} {L.bags}
            {trip.kg ? ` · ${trip.kg} ${L.kg}` : ''}
            {trip.paddyType ? ` · 🌾 ${paddyTypeLabel(trip.paddyType, lang)}` : ''}
          </div>
        ) : trip.paddyType ? (
          <div>🌾 {paddyTypeLabel(trip.paddyType, lang)}</div>
        ) : null}
        {trip.lorry.driver ? <div>👤 {trip.lorry.driver}</div> : null}
        {trip.lorry.charge ? <div>{L.chargeWord}: {fmt(trip.lorry.charge)}</div> : null}
      </div>
      {trip.lorry.phone ? (
        <a className="call-btn" href={`tel:${trip.lorry.phone.replace(/[^0-9+]/g, '')}`}>
          {L.callDriver} · {trip.lorry.phone}
        </a>
      ) : null}
    </li>
  );

  const pendingPeople = people
    .map((person) => ({ ...person, net: person.received - person.sent }))
    .filter((person) => person.net !== 0)
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net))
    .slice(0, 3);
  const hasEntryToday =
    store.entries.some((e) => e.date === today) ||
    store.dailyExpenses.some((e) => e.date === today) ||
    store.stock.some((e) => e.date === today);
  const recentLorryCharge = lorryTrips
    .filter((trip) => trip.lorry.charge && trip.date >= addDays(today, -7))
    .reduce((sum, trip) => sum + (trip.lorry.charge ?? 0), 0);
  const sortedBills = [...store.houseBills].sort((a, b) =>
    a.paid === b.paid ? (a.dueDate < b.dueDate ? -1 : 1) : a.paid ? 1 : -1);
  const unpaidBills = sortedBills.filter((b) => !b.paid);
  const dueBills = unpaidBills.filter((b) => daysUntil(b.dueDate) <= 3);
  const housePaidThisMonth = store.houseBills.reduce(
    (sum, b) => sum + b.payments.filter((pay) => pay.date.startsWith(monthPrefix)).reduce((a, pay) => a + pay.amount, 0), 0);
  const houseUpcomingTotal = unpaidBills.filter((b) => daysUntil(b.dueDate) >= 0).reduce((a, b) => a + b.amount, 0);
  const houseOverdueTotal = unpaidBills.filter((b) => daysUntil(b.dueDate) < 0).reduce((a, b) => a + b.amount, 0);
  const saveHouseBill = (bill: HouseBill) => {
    setStore((st) => ({
      ...st,
      houseBills: st.houseBills.some((b) => b.id === bill.id)
        ? st.houseBills.map((b) => (b.id === bill.id ? bill : b))
        : [bill, ...st.houseBills],
    }));
    setToast(L.saved);
  };
  const deleteHouseBill = (id: string) => {
    if (!window.confirm(L.confirmDelete)) return;
    setStore((st) => ({ ...st, houseBills: st.houseBills.filter((b) => b.id !== id) }));
  };
  const markBillPaid = (id: string) => {
    setStore((st) => ({
      ...st,
      houseBills: st.houseBills.map((b) => {
        if (b.id !== id || b.paid) return b;
        const payments = [{ id: uid(), date: today, amount: b.amount }, ...b.payments];
        return b.repeatMonthly
          ? { ...b, payments, dueDate: addMonths(b.dueDate, 1), paid: false }
          : { ...b, payments, paid: true };
      }),
    }));
    setToast(L.saved);
  };
  const sortedContacts = [...store.contacts].sort((a, b) => a.name.localeCompare(b.name));
  const sortedDocuments = [...store.documents].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const storageBytes = (() => { try { return (localStorage.getItem(STORAGE_KEY) ?? '').length; } catch { return 0; } })();
  const saveContact = (contact: Contact) => {
    setStore((st) => ({
      ...st,
      contacts: st.contacts.some((c) => c.id === contact.id)
        ? st.contacts.map((c) => (c.id === contact.id ? contact : c))
        : [contact, ...st.contacts],
      peoplePhones: contact.phone
        ? { ...st.peoplePhones, [contact.name.trim().toLowerCase()]: contact.phone }
        : st.peoplePhones,
    }));
    setToast(L.saved);
  };
  const deleteContact = (id: string) => {
    if (!window.confirm(L.confirmDelete)) return;
    setStore((st) => ({ ...st, contacts: st.contacts.filter((c) => c.id !== id) }));
  };
  const saveDocument = (doc: DocItem) => {
    setStore((st) => ({ ...st, documents: [doc, ...st.documents] }));
    setToast(storageBytes > 3500000 ? L.storageWarn : L.saved);
  };
  const deleteDocument = (id: string) => {
    if (!window.confirm(L.confirmDelete)) return;
    setStore((st) => ({ ...st, documents: st.documents.filter((d) => d.id !== id) }));
  };
  const markReminderSent = (key: string) => {
    setStore((st) => ({ ...st, reminderSent: { ...st.reminderSent, [key]: today } }));
  };
  const assistantReminders: string[] = [];
  for (const b of dueBills) {
    assistantReminders.push(`🏠 ${billDisplayName(b, lang)} — ${fmt(b.amount)} · ${billStatusText(b, lang)} (${fmtDate(b.dueDate, lang)})`);
  }
  if (!hasEntryToday) assistantReminders.push(L.remNoEntry);
  if (store.stock.length > 0 && stockNow.bags <= 20) assistantReminders.push(L.remStockLow);
  if (recentLorryCharge > 0) assistantReminders.push(`${L.remLorryCharge} ${fmt(recentLorryCharge)}`);
  const backupAgeDays = store.lastBackupAt
    ? Math.floor((Date.now() - new Date(store.lastBackupAt + 'T00:00:00').getTime()) / 86400000)
    : null;
  if (backupAgeDays === null || backupAgeDays > 7) {
    assistantReminders.push(lang === 'ta' ? '💾 காப்பு (Backup) எடுக்கவும் — அமைப்புகள் பகுதியில் உள்ளது.' : '💾 Please take a backup — in the Settings section.');
  }
  const healthLine = healthBriefing(lang, store.medicines, store.appointments);
  if (healthLine) assistantReminders.push(healthLine);
  const festLine = festivalBriefing(lang);
  if (festLine) assistantReminders.push(festLine);
  if (assistantReminders.length === 0) assistantReminders.push(L.remAllGood);
  const assistantLines = [
    `${L.todayIn}: ${fmt(sums.todayIn)}`,
    `${L.todayOut}: ${fmt(sums.todayOut)}`,
    `${L.todayDaily}: ${fmt(sums.todayDaily)}`,
    `${L.balance}: ${fmt(balance)}`,
    `${L.currentStock}: ${stockNow.bags} ${L.bags}${stockNow.kg ? `, ${stockNow.kg} ${L.kg}` : ''}`,
  ];
  const profitMonth = profitFor(store.entries, (d) => d.startsWith(monthPrefix));
  const dueReminders = store.reminders.filter((r) => !r.done && r.date <= today);
  const remindersToSend = [
    ...dueReminders.map((r) => ({
      key: `reminder:${r.id}:${r.date}`,
      title: `🔔 ${r.text}`,
      detail: fmtDate(r.date, lang),
      message: customReminderMessage(r, lang),
      contactId: r.contactId,
      name: undefined as string | undefined,
    })),
    ...dueBills.map((b) => ({
      key: `bill:${b.id}:${b.dueDate}`,
      title: `🏠 ${billDisplayName(b, lang)} — ${fmt(b.amount)}`,
      detail: `${billStatusText(b, lang)} · ${fmtDate(b.dueDate, lang)}`,
      message: billMessage(b, lang),
      contactId: b.contactId,
      name: undefined as string | undefined,
    })),
    ...people
      .map((person) => ({ ...person, net: person.received - person.sent }))
      .filter((person) => person.net < 0)
      .sort((a, b) => a.net - b.net)
      .slice(0, 5)
      .map((person) => ({
        key: `kadan:${person.name.trim().toLowerCase()}:${person.net}`,
        title: `👥 ${person.name} — ${fmt(Math.abs(person.net))}`,
        detail: L.theyOwe,
        message: kadanMessage(person.name, person.net, lang),
        contactId: undefined as string | undefined,
        name: person.name as string | undefined,
      })),
  ].filter((item) => !store.reminderSent[item.key]);
  const sortedReminders = [...store.reminders].sort((a, b) =>
    a.done === b.done ? (a.date < b.date ? -1 : 1) : a.done ? 1 : -1);
  const stockValueTotal = stockByType.reduce((sum, r) => {
    const rate = store.rates[r.type]?.rate;
    if (!rate) return sum;
    const kgEst = r.kg > 0 ? r.kg : r.bags * 75;
    return sum + kgEst * rate;
  }, 0);
  const addReminder = (text: string, date: string, contactId?: string) => {
    if (!text.trim()) return;
    setStore((st) => ({ ...st, reminders: [{ id: uid(), text: text.trim(), date, done: false, contactId: contactId || undefined }, ...st.reminders] }));
    setToast(L.saved);
  };
  const speakSummary = () => {
    if (!('speechSynthesis' in window)) {
      setToast(L.speechUnsupported);
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const pendingText = pendingPeople.length
      ? `${L.pendingPeople}: ${pendingPeople.map((person) => `${person.name}, ${fmt(Math.abs(person.net))}`).join('. ')}`
      : L.noPending;
    const reminderText2 = dueReminders.length
      ? `${L.myReminders}: ${dueReminders.map((r) => r.text).join('. ')}`
      : '';
    const weatherText = weather
      ? `${L.weatherTitle}: ${weatherWord(weather.code, lang)}, ${weather.temp}°C${weather.rainChance != null ? `, ${L.rainChance} ${weather.rainChance}%` : ''}`
      : '';
    const houseText = dueBills.length
      ? `${L.houseTitle}: ${dueBills.map((b) => `${billDisplayName(b, lang)}, ${fmt(b.amount)}, ${billStatusText(b, lang)}`).join('. ')}`
      : '';
    const profitText = `${L.profitTitle}: ${L.monthlySummary} ${profitMonth.profit >= 0 ? L.profit : L.loss} ${fmt(Math.abs(profitMonth.profit))}`;
    const td = tamilDate();
    const tamilLine = lang === 'ta' ? `இன்று தமிழ் தேதி: ${td.monthTa} ${td.day}, ${td.yearName} வருடம்` : `Tamil date today: ${td.monthEn} ${td.day}, ${td.yearName} year`;
    const text = [L.assistantGreeting, tamilLine, weatherText, ...assistantLines, houseText, profitText, pendingText, reminderText2, healthLine, festLine, `${L.reminders}: ${assistantReminders.join(' ')}`].filter(Boolean).join('. ');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    utterance.rate = 0.92;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  if (store.pinHash && !unlocked) {
    return (
      <PinLockScreen
        lang={lang}
        pinHash={store.pinHash}
        onUnlock={() => { try { sessionStorage.setItem('sps-unlocked', '1'); } catch { /* ignore */ } setUnlocked(true); }}
        onResetPin={() => setStore((st) => ({ ...st, pinHash: undefined }))}
      />
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-row">
        <div className="header-brand">
          <SpsLogo />
          <div className="header-text">
            <h1>{L.appName}</h1>
            <p>{L.subtitle}</p>
            <p className="header-leadership">{L.headerLeadership}</p>
          </div>
        </div>
        <button
          type="button"
          className="lang-btn"
          onClick={() => setStore((s) => ({ ...s, lang: s.lang === 'ta' ? 'en' : 'ta' }))}
          aria-label="Language / மொழி"
        >
          {lang === 'ta' ? 'English' : 'தமிழ்'}
        </button>
        </div>
        <PaddyFieldStrip />
      </header>

      <main className="main">
        {page === 'home' && (
          <>
            <VoiceEntryPanel
              lang={lang}
              people={people.map((pp) => pp.name)}
              onError={setToast}
              onSave={(v: ParsedVoiceEntry) => {
                setStore((st) => ({
                  ...st,
                  entries: v.amount > 0 ? [{
                    id: uid(), type: v.dir, person: v.person || (lang === 'ta' ? 'பெயர் இல்லை' : 'No name'),
                    amount: v.amount, date: today,
                    category: v.dir === 'out' ? (v.bags > 0 ? 'paddy' : 'other') : 'sale',
                    note: v.note, mode: 'cash' as Mode, paddyType: v.paddyType || undefined,
                  }, ...st.entries] : st.entries,
                  stock: v.bags > 0 ? [{
                    id: uid(), dir: v.dir, bags: v.bags, kg: 0, date: today,
                    person: v.person, note: v.note, paddyType: v.paddyType || undefined,
                  }, ...st.stock] : st.stock,
                }));
                setToast(L.saved);
              }}
            />
            <Fold id="home-voice-notes" lang={lang} className="plain-card" defaultOpen={false}
              title={lang === 'ta' ? '🎙️ குரல் குறிப்புகள்' : '🎙️ Voice notes'}
              summary={lang === 'ta' ? 'பேசி பதிவு செய்து பிறகு கேட்கலாம்' : 'Record by speaking, listen later'}>
              <VoiceNotes lang={lang} onError={setToast} onSaved={() => setToast(L.saved)} />
            </Fold>
            <Fold id="home-assistant" lang={lang} className="assistant-card" title={L.assistantTitle} summary={`${L.balance}: ${fmt(balance)} · ${L.todayIn}: ${fmt(sums.todayIn)} · ${L.todayOut}: ${fmt(sums.todayOut)} · ${L.currentStock}: ${stockNow.bags} ${L.bags}`}>
              <p className="assistant-greeting">{L.assistantGreeting}</p>
              <ul className="assistant-lines">
                {assistantLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <div className="assistant-subtitle">{L.pendingPeople}</div>
              {pendingPeople.length === 0 ? (
                <p className="assistant-ok">{L.noPending}</p>
              ) : (
                <ul className="assistant-people">
                  {pendingPeople.map((person) => (
                    <li key={person.name}>
                      <span>{person.name}</span>
                      <strong>{fmt(Math.abs(person.net))}</strong>
                      <small>{person.net > 0 ? L.netReceivedMore : L.netSentMore}</small>
                    </li>
                  ))}
                </ul>
              )}
              <div className="assistant-subtitle">🔔 {L.reminders}</div>
              <ul className="assistant-reminders">
                {assistantReminders.map((reminder) => (
                  <li key={reminder}>{reminder}</li>
                ))}
              </ul>
              <div className="assistant-actions">
                <button type="button" className="big-btn listen-btn" onClick={speakSummary}>
                  {speaking ? L.stopListen : L.morningBriefing}
                </button>
              </div>
            </Fold>

            <Fold id="home-house" lang={lang} className="tool-card house-home-card" defaultOpen={false} title={L.houseTitle} summary={`${L.upcomingTotal}: ${fmt(houseUpcomingTotal)}${houseOverdueTotal > 0 ? ` · ${L.overdueTotal}: ${fmt(houseOverdueTotal)}` : ''}`}>
              <p className="hint">{L.houseSubtitle}</p>
              {unpaidBills.length === 0 ? (
                <p className="hint">{L.noBills}</p>
              ) : (
                <ul className="house-mini-list">
                  {unpaidBills.slice(0, 3).map((b) => {
                    const d = daysUntil(b.dueDate);
                    return (
                      <li key={b.id} className={d < 0 ? 'overdue' : d === 0 ? 'due' : d <= 3 ? 'soon' : ''}>
                        <span>{L.categoriesHouse[b.type].split(' ')[0]} {billDisplayName(b, lang)}</span>
                        <strong>{fmt(b.amount)}</strong>
                        <small>{billStatusText(b, lang)} · {fmtDate(b.dueDate, lang)}</small>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="house-home-totals">
                <span>{L.upcomingTotal}: <strong>{fmt(houseUpcomingTotal)}</strong></span>
                {houseOverdueTotal > 0 && <span className="house-overdue-text">{L.overdueTotal}: <strong>{fmt(houseOverdueTotal)}</strong></span>}
                <span>{L.paidThisMonth}: <strong>{fmt(housePaidThisMonth)}</strong></span>
              </div>
              <button type="button" className="big-btn house-btn" onClick={() => setPage('house')}>
                🏠 {L.houseOpen}
              </button>
            </Fold>

            <Fold id="home-send" lang={lang} className="tool-card send-card" defaultOpen={false} title={L.remindersToSend} summary={remindersToSend.length ? String(remindersToSend.length) : L.noRemindersToSend}>
              <p className="hint">{L.waHonestNote}</p>
              {remindersToSend.length === 0 ? (
                <p className="hint">{L.noRemindersToSend}</p>
              ) : (
                <ul className="send-list">
                  {remindersToSend.map((item) => (
                    <li key={item.key} className="send-item">
                      <div className="send-main">
                        <strong>{item.title}</strong>
                        <small>{item.detail}</small>
                      </div>
                      <WaReminder
                        lang={lang}
                        contacts={sortedContacts}
                        message={item.message}
                        defaultName={item.name}
                        defaultContactId={item.contactId}
                        openContacts={() => setPage('contacts')}
                        onSent={() => markReminderSent(item.key)}
                      />
                      <button type="button" className="chip" onClick={() => markReminderSent(item.key)}>
                        {L.markSent}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Fold>

            <section className="grid2 home-link-grid">
              <Fold id="home-contacts" lang={lang} className="tool-card home-link-card" defaultOpen={false} title={L.contactsTitle} summary={String(sortedContacts.length)}>
                <p className="hint">{sortedContacts.length} · {L.contactsSubtitle}</p>
                <button type="button" className="big-btn contacts-btn" onClick={() => setPage('contacts')}>
                  {L.openContacts}
                </button>
              </Fold>
              <Fold id="home-documents" lang={lang} className="tool-card home-link-card" defaultOpen={false} title={L.documentsTitle} summary={String(sortedDocuments.length)}>
                <p className="hint">{sortedDocuments.length} · {L.documentsSubtitle}</p>
                <button type="button" className="big-btn documents-btn" onClick={() => setPage('documents')}>
                  {L.openDocuments}
                </button>
              </Fold>
            </section>

            <Fold id="home-weather" lang={lang} className="tool-card weather-card" defaultOpen={false} title={L.weatherTitle} summary={weather ? `${weatherWord(weather.code, lang)} · ${weather.temp}°C` : undefined}>
              {weather ? (
                <div className="weather-row">
                  <span className="weather-word">{weatherWord(weather.code, lang)}</span>
                  <strong>{weather.temp}°C</strong>
                  {weather.rainChance != null && <span>🌧 {L.rainChance}: {weather.rainChance}%</span>}
                </div>
              ) : weatherState === 'loading' ? (
                <p className="hint">{L.weatherLoading}</p>
              ) : (
                <>
                  <p className="hint">{L.weatherDenied}</p>
                  <button type="button" className="chip active" onClick={loadWeather}>{L.weatherTry}</button>
                </>
              )}
            </Fold>

            <Fold id="home-reminders" lang={lang} className="tool-card" defaultOpen={false} title={L.myReminders} summary={sortedReminders.filter((r) => !r.done).length ? String(sortedReminders.filter((r) => !r.done).length) : L.noReminders}>
              {sortedReminders.length === 0 ? (
                <p className="hint">{L.noReminders}</p>
              ) : (
                <ul className="reminder-list">
                  {sortedReminders.map((r) => (
                    <li key={r.id} className={`reminder-item${r.done ? ' done' : r.date < today ? ' overdue' : r.date === today ? ' due' : ''}`}>
                      <label className="reminder-check">
                        <input
                          type="checkbox"
                          checked={r.done}
                          onChange={() => setStore((st) => ({ ...st, reminders: st.reminders.map((x) => x.id === r.id ? { ...x, done: !x.done } : x) }))}
                        />
                        <span>
                          <strong>{r.text}</strong>
                          <small>
                            {fmtDate(r.date, lang)}
                            {!r.done && r.date === today ? ` · ⚠️ ${L.dueToday}` : ''}
                            {!r.done && r.date < today ? ` · ⚠️ ${L.overdue}` : ''}
                            {r.done ? ` · ✓ ${L.done}` : ''}
                          </small>
                        </span>
                      </label>
                      {!r.done && (
                        <WaReminder
                          lang={lang}
                          contacts={sortedContacts}
                          message={customReminderMessage(r, lang)}
                          defaultContactId={r.contactId}
                          openContacts={() => setPage('contacts')}
                          compact
                          onSent={() => setStore((st) => ({ ...st, reminders: st.reminders.map((x) => x.id === r.id ? { ...x, sentAt: today } : x) }))}
                        />
                      )}
                      {r.sentAt && <span className="sent-badge">{L.sentWord} {fmtDate(r.sentAt, lang)}</span>}
                      <button
                        type="button" className="delete-btn" aria-label={L.delete}
                        onClick={() => setStore((st) => ({ ...st, reminders: st.reminders.filter((x) => x.id !== r.id) }))}
                      >🗑</button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="reminder-form"
                onSubmit={(ev) => { ev.preventDefault(); addReminder(reminderText, reminderDate, reminderContactId || undefined); setReminderText(''); }}
              >
                <input
                  value={reminderText}
                  onChange={(e) => setReminderText(e.target.value)}
                  placeholder={L.reminderPlaceholder}
                  aria-label={L.reminderText}
                /><VoiceMic lang={lang} onText={(v) => setReminderText(v)} onError={setToast} />
                <input type="date" min="1900-01-01" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} aria-label={L.date} />
                <select value={reminderContactId} onChange={(e) => setReminderContactId(e.target.value)} aria-label={L.reminderFor}>
                  <option value="">{L.reminderFor}: {L.nobody}</option>
                  {sortedContacts.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>
                  ))}
                </select>
                <button type="submit" className="chip active">{L.addReminder}</button>
              </form>
            </Fold>

            <RateCalculator
              lang={lang}
              open={calcOpen}
              setOpen={setCalcOpen}
              onSave={(e) => { setStore((st) => ({ ...st, entries: [e, ...st.entries] })); setToast(L.saved); }}
              onError={setToast}
            />

            <Fold id="home-rate" lang={lang} className="tool-card" defaultOpen={false} title={L.marketRate} summary={`${L.stockValue}: ${fmt(stockValueTotal)}`}>
              <div className="chip-row">
                {PADDY_TYPES.map((pt) => (
                  <button
                    key={pt.id} type="button"
                    className={rateType === pt.id ? 'chip active' : 'chip'}
                    onClick={() => { setRateType(pt.id); setRateValue(store.rates[pt.id] ? String(store.rates[pt.id].rate) : ''); }}
                  >
                    {pt[lang]}{store.rates[pt.id] ? ` · ₹${store.rates[pt.id].rate}` : ''}
                  </button>
                ))}
              </div>
              <form
                className="reminder-form"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const rate = Number(rateValue);
                  if (!rateType || !rate || rate <= 0) { setToast(L.fillCalc); return; }
                  setStore((st) => ({ ...st, rates: { ...st.rates, [rateType]: { rate, date: today } } }));
                  setToast(L.saved);
                }}
              >
                <input
                  value={rateValue}
                  onChange={(e) => setRateValue(e.target.value.replace(/[^0-9.]/g, ''))}
                  inputMode="decimal" placeholder={L.ratePerKg} aria-label={L.ratePerKg}
                /><VoiceMic lang={lang} numeric onText={(v) => setRateValue(v)} onError={setToast} />
                <button type="submit" className="chip active">{L.saveRate}</button>
              </form>
              {stockByType.length > 0 && (
                <div className="stock-by-type">
                  {stockByType.map((r) => {
                    const rate = store.rates[r.type];
                    const kgEst = r.kg > 0 ? r.kg : r.bags * 75;
                    return (
                      <div key={r.type || 'none'} className="stock-type-row">
                        <span>🌾 {r.type ? paddyTypeLabel(r.type, lang) : L.typeNotNoted}
                          {rate ? ` · ₹${rate.rate}/${L.kg} (${fmtDate(rate.date, lang)})` : ` · ${L.noRate}`}
                        </span>
                        <strong>{rate ? fmt(kgEst * rate.rate) : '—'}</strong>
                      </div>
                    );
                  })}
                  <div className="stock-type-row total">
                    <span>{L.stockValue}</span>
                    <strong>{fmt(stockValueTotal)}</strong>
                  </div>
                  <div className="hint">{L.estBagKg}</div>
                </div>
              )}
            </Fold>

            <Fold id="home-quick" lang={lang} className="plain-card" title={L.add} summary={`${L.moneyIn} · ${L.moneyOut} · ${L.dailyExpense} · ${L.oldAccount}`}>
            <section className="quick-actions" aria-label={L.add}>
              <button type="button" className="qa-btn in" onClick={() => { setAddTab('in'); setPage('add'); }}>
                <span className="qa-icon"><QaIcon kind="in" /></span><span>{L.moneyIn}</span>
              </button>
              <button type="button" className="qa-btn out" onClick={() => { setAddTab('out'); setPage('add'); }}>
                <span className="qa-icon"><QaIcon kind="out" /></span><span>{L.moneyOut}</span>
              </button>
              <button type="button" className="qa-btn daily" onClick={() => { setAddTab('daily'); setPage('add'); }}>
                <span className="qa-icon"><QaIcon kind="daily" /></span><span>{L.dailyExpense}</span>
              </button>
              <button type="button" className="qa-btn voice" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                <span className="qa-icon"><QaIcon kind="voice" /></span><span>{L.quickVoice}</span>
              </button>
              <button type="button" className="qa-btn old" onClick={() => { setAddTab('old'); setPage('add'); }}>
                <span className="qa-icon">📚</span><span>{L.oldAccount}</span>
              </button>
            </section>
            </Fold>

            <Fold id="home-balance" lang={lang} className="balance-card" title={L.balance} summary={fmt(balance)}>
              <div className="balance-value">{fmt(balance)}</div>
            </Fold>

            <Fold id="home-today" lang={lang} className="plain-card" title={`${L.todayIn} / ${L.todayOut}`} summary={`⬇ ${fmt(sums.todayIn)} · ⬆ ${fmt(sums.todayOut)}`}>
            <section className="grid2">
              <div className="stat in">
                <div className="stat-label">⬇ {L.todayIn}</div>
                <div className="stat-value">{fmt(sums.todayIn)}</div>
                <Trend lang={lang} today={sums.todayIn} yesterday={sums.yesterdayIn} />
              </div>
              <div className="stat out">
                <div className="stat-label">⬆ {L.todayOut}</div>
                <div className="stat-value">{fmt(sums.todayOut)}</div>
                <Trend lang={lang} today={sums.todayOut} yesterday={sums.yesterdayOut} />
              </div>
            </section>
            </Fold>

            <Fold id="home-stock" lang={lang} className="stock-card" defaultOpen={false} title={`🌾 ${L.currentStock}`} summary={`${stockNow.bags} ${L.bags}${stockNow.kg ? ` · ${stockNow.kg} ${L.kg}` : ''}`}>
              <PaddyBagIcon />
              <div className="stock-value">
                {stockNow.bags} {L.bags}
                {stockNow.kg ? ` · ${stockNow.kg} ${L.kg}` : ''}
              </div>
              {stockByType.length > 0 && (
                <div className="stock-by-type">
                  <div className="stock-by-type-title">{L.stockByType}</div>
                  {stockByType.map((r) => (
                    <div key={r.type || 'none'} className="stock-type-row">
                      <span>🌾 {r.type ? paddyTypeLabel(r.type, lang) : L.typeNotNoted}</span>
                      <strong>
                        {r.bags} {L.bags}
                        {r.kg ? ` · ${r.kg} ${L.kg}` : ''}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </Fold>

            <div className="search-box">
              <label htmlFor="entry-search">🔍 {L.search}</label>
              <input
                id="entry-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={L.searchPlaceholder}
                autoComplete="off"
              /><VoiceMic lang={lang} onText={(v) => setSearch(v)} onError={setToast} />
              {search && (
                <button type="button" className="clear-search" onClick={() => setSearch('')} aria-label="✕">✕</button>
              )}
            </div>

            {searchQuery ? (
              <Fold id="home-search-results" lang={lang} className="plain-card" title={L.searchResults} summary={String(searchEntries.length + searchDaily.length + searchStock.length)}>
                {searchEntries.length + searchDaily.length + searchStock.length === 0 ? (
                  <div className="empty"><EmptyArt /><p>{L.noSearch}</p></div>
                ) : (
                  <ul className="entry-list">
                    {searchEntries.map(entryRow)}
                    {searchDaily.map(dailyRow)}
                    {searchStock.map(stockRow)}
                  </ul>
                )}
              </Fold>
            ) : (
              <Fold id="home-recent" lang={lang} className="plain-card" defaultOpen={false} title={L.recent} summary={String(sortedEntries.length)}>
                {sortedEntries.length === 0 ? (
                  <div className="empty"><EmptyArt /><p>{L.noEntries}</p></div>
                ) : (
                  <ul className="entry-list">{sortedEntries.slice(0, 15).map(entryRow)}</ul>
                )}
              </Fold>
            )}

            {sortedDaily.length > 0 && (
              <Fold id="home-recent-daily" lang={lang} className="plain-card" defaultOpen={false} title={`🧾 ${L.recentDaily}`} summary={String(sortedDaily.length)}>
                <ul className="entry-list">{sortedDaily.slice(0, 8).map(dailyRow)}</ul>
              </Fold>
            )}

            {sortedStock.length > 0 && (
              <Fold id="home-recent-stock" lang={lang} className="plain-card" defaultOpen={false} title={L.recentStock} summary={String(sortedStock.length)}>
                <ul className="entry-list">{sortedStock.slice(0, 8).map(stockRow)}</ul>
              </Fold>
            )}

            {lorryTrips.length > 0 && (
              <Fold id="home-recent-lorry" lang={lang} className="plain-card" defaultOpen={false} title={L.recentLorry} summary={String(lorryTrips.length)}>
                <ul className="entry-list">{lorryTrips.slice(0, 3).map(lorryTripRow)}</ul>
              </Fold>
            )}
            <div id="feature-calendar">
            <Fold id="home-calendar" lang={lang} className="plain-card" defaultOpen={false}
              title={lang === 'ta' ? '🪔 தமிழ் காலண்டர்' : '🪔 Tamil calendar'}
              summary={(() => { const td = tamilDate(); return lang === 'ta' ? `${td.monthTa} ${td.day} · ${td.yearName}` : `${td.monthEn} ${td.day} · ${td.yearName}`; })()}>
              <TamilCalendarSection lang={lang} />
            </Fold>
            </div>

            <div id="feature-health">
            <Fold id="home-health" lang={lang} className="plain-card" defaultOpen={false}
              title={lang === 'ta' ? '💊 உடல்நலம் நினைவூட்டல்' : '💊 Health reminder'}
              summary={healthBriefing(lang, store.medicines, store.appointments) || (lang === 'ta' ? 'மருந்து / டாக்டர் சந்திப்பு' : 'Medicine / doctor appointment')}>
              <HealthSection
                lang={lang}
                medicines={store.medicines}
                appointments={store.appointments}
                onSaveMedicine={(m) => setStore((st) => ({ ...st, medicines: st.medicines.some((x) => x.id === m.id) ? st.medicines.map((x) => (x.id === m.id ? m : x)) : [m, ...st.medicines] }))}
                onDeleteMedicine={(id) => setStore((st) => ({ ...st, medicines: st.medicines.filter((x) => x.id !== id) }))}
                onSaveAppointment={(a) => setStore((st) => ({ ...st, appointments: st.appointments.some((x) => x.id === a.id) ? st.appointments.map((x) => (x.id === a.id ? a : x)) : [a, ...st.appointments] }))}
                onDeleteAppointment={(id) => setStore((st) => ({ ...st, appointments: st.appointments.filter((x) => x.id !== id) }))}
                onToast={setToast}
              />
            </Fold>
            </div>

            <div id="feature-invoice">
            <Fold id="home-invoice" lang={lang} className="plain-card" defaultOpen={false}
              title={lang === 'ta' ? '🧾 GST விற்பனை பில்' : '🧾 GST sale invoice'}
              summary={store.invoices.length ? `${store.invoices.length} ${lang === 'ta' ? 'பில்கள்' : 'invoices'}` : (lang === 'ta' ? 'புதிய பில் உருவாக்கவும்' : 'Create a new invoice')}>
              <InvoiceSection
                lang={lang}
                invoices={store.invoices}
                onSave={(inv) => setStore((st) => ({ ...st, invoices: [inv, ...st.invoices] }))}
                onDelete={(id) => setStore((st) => ({ ...st, invoices: st.invoices.filter((x) => x.id !== id) }))}
                onToast={setToast}
              />
            </Fold>
            </div>

            <div id="feature-settings">
            <Fold id="home-settings" lang={lang} className="plain-card" defaultOpen={false}
              title={lang === 'ta' ? '⚙️ அமைப்புகள் · PIN · காப்பு' : '⚙️ Settings · PIN · Backup'}
              summary={store.lastBackupAt ? `${lang === 'ta' ? 'கடைசி காப்பு' : 'Last backup'}: ${fmtDate(store.lastBackupAt, lang)}` : (lang === 'ta' ? '⚠️ காப்பு எடுக்கவும்' : '⚠️ Take a backup')}>
              <SettingsSection
                lang={lang}
                pinHash={store.pinHash}
                lastBackupAt={store.lastBackupAt}
                onSetPin={(hash) => {
                  setStore((st) => ({ ...st, pinHash: hash ?? undefined }));
                  try { sessionStorage.setItem('sps-unlocked', '1'); } catch { /* ignore */ }
                  setUnlocked(true);
                }}
                getBackupJson={() => JSON.stringify({ app: 'S.P.S Nel Kanakku', exportedAt: new Date().toISOString(), data: store }, null, 2)}
                onImportBackup={(data) => {
                  const raw = (data as { data?: unknown })?.data ?? data;
                  if (!raw || typeof raw !== 'object') return false;
                  const parsed = raw as Partial<Store>;
                  if (!Array.isArray(parsed.entries) && !Array.isArray(parsed.stock)) return false;
                  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch { return false; }
                  setStore(loadStore());
                  return true;
                }}
                onBackupDone={() => setStore((st) => ({ ...st, lastBackupAt: today }))}
                onToast={setToast}
              />
            </Fold>
            </div>

            <Fold id="home-about" lang={lang} className="about-card" defaultOpen={false}
              title={<span className="about-head-inline"><span className="about-logo"><SpsLogo /></span>{L.aboutTitle}</span>}
              summary={`${L.founderRole}: ${L.founderName} · MD: ${L.mdName}`}>
              <div className="leader founder">
                <div className="leader-role">🌾 {L.founderRole}</div>
                <div className="leader-name">{L.founderName}</div>
                <div className="leader-line">{L.founderLine}</div>
                <p className="leader-desc">{L.founderDesc}</p>
              </div>
              <div className="about-divider" aria-hidden="true"><span>◆</span></div>
              <div className="leader md">
                <div className="leader-role">{L.mdRole}</div>
                <div className="leader-name">{L.mdName}</div>
                <p className="leader-desc">{L.mdDesc}</p>
              </div>
            </Fold>

          </>
        )}

        {page === 'add' && (
          <AddPage
            lang={lang}
            tab={addTab}
            setTab={setAddTab}
            peopleNames={people.map((p) => p.name)}
            onSaveEntry={(e) => {
              setStore((s) => ({ ...s, entries: [e, ...s.entries] }));
              setToast(L.saved);
              setPage('home');
            }}
            onSaveDaily={(d) => {
              setStore((prev) => ({ ...prev, dailyExpenses: [d, ...prev.dailyExpenses] }));
              setToast(L.saved);
              setPage('home');
            }}
            onSaveStock={(s) => {
              setStore((prev) => ({ ...prev, stock: [s, ...prev.stock] }));
              setToast(L.saved);
              setPage('home');
            }}
            onError={setToast}
          />
        )}

        {page === 'people' && (
          <>
            <div className="people-head-art"><PeopleIcon /><p className="hint">{L.tapPerson}</p></div>
            <div className="person-btn-row people-nav-row">
              <button type="button" className="person-btn wa" onClick={() => setPage('contacts')}>{L.openContacts}</button>
              <button type="button" className="person-btn call" onClick={() => setPage('documents')}>{L.openDocuments}</button>
            </div>
            {people.length === 0 ? (
              <div className="empty"><EmptyArt /><p>{L.noPeople}</p></div>
            ) : (
              <Fold id="people-list" lang={lang} className="plain-card" title={L.people} summary={String(people.length)}>
              <ul className="people-list">
                {people.map((p) => {
                  const net = p.received - p.sent;
                  const open = openPerson === p.name;
                  return (
                    <li key={p.name} className="person-card">
                      <button
                        type="button"
                        className="person-head"
                        onClick={() => setOpenPerson(open ? null : p.name)}
                        aria-expanded={open}
                      >
                        <span className="person-name">{p.name}</span>
                        <span className="person-chevron">{open ? '▲' : '▼'}</span>
                      </button>
                      <div className="person-sums">
                        <span className="sum-in">⬇ {L.received}: {fmt(p.received)}</span>
                        <span className="sum-out">⬆ {L.sent}: {fmt(p.sent)}</span>
                        <span className="sum-net">
                          {L.netPending}: {fmt(Math.abs(net))} ·{' '}
                          {net > 0 ? L.weOwe : net < 0 ? L.theyOwe : L.netEqual}
                        </span>
                        <span className="person-days">
                          🕐 {L.daysAgo(daysSince(p.entries[0]?.date ?? today))}
                        </span>
                      </div>
                      {(() => {
                        const phone = findContact(store.contacts, p.name)?.phone ?? store.peoplePhones[p.name.trim().toLowerCase()] ?? '';
                        const reminderMsg = lang === 'ta'
                          ? `வணக்கம் ${p.name}, S.P.S நெல் கணக்கிலிருந்து நினைவூட்டல். ${net < 0 ? `நீங்கள் எங்களுக்கு ${fmt(Math.abs(net))} தர வேண்டியுள்ளது.` : net > 0 ? `நாங்கள் உங்களுக்கு ${fmt(Math.abs(net))} தர வேண்டியுள்ளது.` : 'கணக்கு சரியாக உள்ளது.'} தயவுசெய்து உறுதிப்படுத்தவும். நன்றி!`
                          : `Vanakkam ${p.name}, reminder from S.P.S Nel Kanakku. ${net < 0 ? `You have to pay us ${fmt(Math.abs(net))}.` : net > 0 ? `We have to pay you ${fmt(Math.abs(net))}.` : 'Your account is settled.'} Please confirm. Thank you!`;
                        return (
                          <div className="person-actions">
                            <form
                              className="phone-form"
                              onSubmit={(ev) => {
                                ev.preventDefault();
                                const fd = new FormData(ev.currentTarget);
                                const value = String(fd.get('phone') ?? '').trim();
                                const existingContact = findContact(store.contacts, p.name);
                                saveContact({
                                  id: existingContact?.id ?? uid(),
                                  name: p.name,
                                  phone: value,
                                  type: existingContact?.type ?? 'customer',
                                  note: existingContact?.note ?? '',
                                });
                                setToast(L.saved);
                              }}
                            >
                              <input
                                name="phone" defaultValue={phone} inputMode="tel"
                                placeholder={L.phone} aria-label={`${p.name} ${L.phone}`}
                              />
                              <button type="submit" className="chip">{L.savePhone}</button>
                            </form>
                            <div className="person-btn-row">
                              {phone && (
                                <a className="person-btn call" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>{L.call}</a>
                              )}
                              {phone && (
                                <a className="person-btn wa" href={`https://wa.me/${cleanPhone(phone)}`} target="_blank" rel="noreferrer">{L.whatsappChat}</a>
                              )}
                              <button
                                type="button" className="person-btn wa-remind"
                                onClick={async () => {
                                  try { await navigator.clipboard.writeText(reminderMsg); setToast(L.copied); }
                                  catch { setToast(L.copyFailed); }
                                }}
                              >{L.copyReminder}</button>
                            </div>
                          </div>
                        );
                      })()}
                      {net !== 0 && (
                        <WaReminder
                          lang={lang}
                          contacts={sortedContacts}
                          message={kadanMessage(p.name, net, lang)}
                          defaultName={p.name}
                          openContacts={() => setPage('contacts')}
                          onSent={() => markReminderSent(`kadan:${p.name.trim().toLowerCase()}:${net}`)}
                        />
                      )}
                      {open && <ul className="entry-list inner">{p.entries.map(entryRow)}</ul>}
                    </li>
                  );
                })}
              </ul>
              </Fold>
            )}
          </>
        )}

        {page === 'house' && (
          <HousePage
            lang={lang}
            bills={sortedBills}
            paidThisMonth={housePaidThisMonth}
            upcomingTotal={houseUpcomingTotal}
            overdueTotal={houseOverdueTotal}
            onSave={saveHouseBill}
            onDelete={deleteHouseBill}
            onMarkPaid={markBillPaid}
            onError={setToast}
            contacts={sortedContacts}
            openContacts={() => setPage('contacts')}
            onReminderSent={(bill) => markReminderSent(`bill:${bill.id}:${bill.dueDate}`)}
            onBillContact={(billId, contactId) => setStore((st) => ({ ...st, houseBills: st.houseBills.map((b) => b.id === billId ? { ...b, contactId } : b) }))}
          />
        )}

        {page === 'contacts' && (
          <ContactsPage
            lang={lang}
            contacts={sortedContacts}
            peopleNames={people.map((person) => person.name)}
            onSave={saveContact}
            onDelete={deleteContact}
            onError={setToast}
          />
        )}

        {page === 'documents' && (
          <DocumentsPage
            lang={lang}
            documents={sortedDocuments}
            storageBytes={storageBytes}
            onSave={saveDocument}
            onDelete={deleteDocument}
            onError={setToast}
            onView={(doc) => setViewPhoto({ src: doc.photo, title: doc.title })}
          />
        )}

        {page === 'report' && (
          <ReportPage
            lang={lang}
            sums={sums}
            balance={balance}
            stockNow={stockNow}
            stockByType={stockByType}
            lorryTrips={lorryTrips}
            entries={store.entries}
            dailyExpenses={store.dailyExpenses}
            monthPrefix={monthPrefix}
            onToast={setToast}
            store={store}
            onSaveSeasons={(seasons) => setStore((st) => ({ ...st, seasons }))}
          />
        )}
      </main>

      {viewPhoto && (
        <div className="photo-overlay" role="dialog" aria-label={viewPhoto.title} onClick={() => setViewPhoto(null)}>
          <img src={viewPhoto.src} alt={viewPhoto.title} />
          <div className="photo-overlay-actions" onClick={(e) => e.stopPropagation()}>
            <a
              className="person-btn call"
              href={viewPhoto.src}
              download={`${viewPhoto.title.replace(/[^\w\u0B80-\u0BFF-]+/g, '_') || 'document'}.jpg`}
            >{L.download}</a>
            <button
              type="button" className="person-btn wa"
              onClick={async () => {
                try {
                  const blob = await (await fetch(viewPhoto.src)).blob();
                  const file = new File([blob], 'document.jpg', { type: blob.type || 'image/jpeg' });
                  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
                  if (nav.canShare && nav.canShare({ files: [file] })) {
                    await navigator.share({ files: [file], title: viewPhoto.title });
                  } else if (navigator.share) {
                    await navigator.share({ title: viewPhoto.title, text: viewPhoto.title });
                  } else {
                    setToast(L.copyFailed);
                  }
                } catch { /* user cancelled share */ }
              }}
            >{L.share}</button>
            <button type="button" className="photo-close" onClick={() => setViewPhoto(null)}>✕ {L.close}</button>
          </div>
        </div>
      )}

      <AssistantBot
        lang={lang}
        balance={balance}
        todayIn={sums.todayIn}
        todayOut={sums.todayOut}
        todayDaily={sums.todayDaily}
        monthDaily={sums.monthDaily}
        stockNow={stockNow}
        stockByType={stockByType}
        pending={people.map((p) => ({ name: p.name, net: p.received - p.sent })).filter((p) => p.net !== 0).sort((a, b) => Math.abs(b.net) - Math.abs(a.net))}
        onSaveEntry={(e) => { setStore((s) => ({ ...s, entries: [e, ...s.entries] })); setToast(L.saved); }}
        onSaveDaily={(d) => { setStore((s) => ({ ...s, dailyExpenses: [d, ...s.dailyExpenses] })); setToast(L.saved); }}
        onSaveStock={(st) => { setStore((s) => ({ ...s, stock: [st, ...s.stock] })); setToast(L.saved); }}
        goAdd={(tab) => { setAddTab(tab); setPage('add'); }}
        profitMonth={profitMonth.profit}
        weather={weather}
        dueReminders={dueReminders}
        onAddReminder={addReminder}
        openCalculator={() => { setPage('home'); setCalcOpen(true); window.scrollTo({ top: 0 }); }}
        speakBriefing={speakSummary}
        houseBills={sortedBills}
        onAddHouseBill={saveHouseBill}
        openHouse={() => setPage('house')}
        openContacts={() => setPage('contacts')}
        openDocuments={() => setPage('documents')}
        openFeature={(feature) => {
          setPage('home');
          window.setTimeout(() => document.getElementById(`feature-${feature}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
        }}
        healthLine={healthLine}
        festivalLine={festLine}
      />

      {toast && (
        <div className={`toast${toast === L.saved ? ' toast-success' : ''}`} role="status" key={toast}>
          {toast === L.saved && <SuccessCheck />}
          <span>{toast}</span>
        </div>
      )}

      <nav className="bottom-menu" aria-label="Menu">
        <button type="button" className={page === 'home' ? 'active' : ''} onClick={() => setPage('home')}>
          <span className="menu-icon">🏠</span>
          <span>{L.home}</span>
        </button>
        <button type="button" className={page === 'add' ? 'active' : ''} onClick={() => setPage('add')}>
          <span className="menu-icon">➕</span>
          <span>{L.add}</span>
        </button>
        <button type="button" className={page === 'people' ? 'active' : ''} onClick={() => setPage('people')}>
          <span className="menu-icon">👥</span>
          <span>{L.people}</span>
        </button>
        <button type="button" className={page === 'report' ? 'active' : ''} onClick={() => setPage('report')}>
          <span className="menu-icon">📊</span>
          <span>{L.report}</span>
        </button>
      </nav>
    </div>
  );
}


/* ---------------- House bills ---------------- */
function HousePage(props: {
  lang: Lang;
  bills: HouseBill[];
  paidThisMonth: number;
  upcomingTotal: number;
  overdueTotal: number;
  onSave: (bill: HouseBill) => void;
  onDelete: (id: string) => void;
  onMarkPaid: (id: string) => void;
  onError: (msg: string) => void;
  contacts: Contact[];
  openContacts: () => void;
  onReminderSent: (bill: HouseBill) => void;
  onBillContact: (billId: string, contactId: string) => void;
}) {
  const L = t[props.lang];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<BillType>('phone');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(todayStr());
  const [repeatMonthly, setRepeatMonthly] = useState(true);
  const [note, setNote] = useState('');
  const [account, setAccount] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setAmount('');
    setDueDate(todayStr());
    setNote('');
    setAccount('');
  };

  const startEdit = (bill: HouseBill) => {
    setEditingId(bill.id);
    setType(bill.type);
    setName(bill.name);
    setAmount(String(bill.amount));
    setDueDate(bill.dueDate);
    setRepeatMonthly(bill.repeatMonthly);
    setNote(bill.note);
    setAccount(bill.account);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0 || !dueDate) {
      props.onError(L.fillBill);
      return;
    }
    const existing = editingId ? props.bills.find((b) => b.id === editingId) : undefined;
    props.onSave({
      id: existing?.id ?? uid(),
      type,
      name: name.trim(),
      amount: value,
      dueDate,
      repeatMonthly,
      note: note.trim(),
      account: account.trim(),
      paid: existing?.paid ?? false,
      payments: existing?.payments ?? [],
    });
    resetForm();
  };

  return (
    <>
      <section className="house-head-card">
        <h2>{L.houseTitle}</h2>
        <p>{L.houseSubtitle}</p>
        <div className="house-stats">
          <div className="house-stat">
            <span>{L.upcomingTotal}</span>
            <strong>{fmt(props.upcomingTotal)}</strong>
          </div>
          <div className="house-stat overdue">
            <span>{L.overdueTotal}</span>
            <strong>{fmt(props.overdueTotal)}</strong>
          </div>
          <div className="house-stat paid">
            <span>{L.paidThisMonth}</span>
            <strong>{fmt(props.paidThisMonth)}</strong>
          </div>
        </div>
      </section>

      <Fold id="house-add-form" lang={props.lang} className="plain-card" title={editingId ? L.editBill : `🏠 ${L.addBill}`} summary={L.houseSubtitle}>
      <form className="form house-form" onSubmit={submit}>
        <div className="field-label">{L.billType}</div>
        <div className="chip-row">
          {BILL_TYPES.map((bt) => (
            <button
              key={bt}
              type="button"
              className={type === bt ? 'chip active' : 'chip'}
              onClick={() => setType(bt)}
            >
              {L.categoriesHouse[bt]}
            </button>
          ))}
        </div>
        <label>
          {L.billName}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={L.billNamePlaceholder}
            autoComplete="off"
          /><VoiceMic lang={props.lang} onText={(v) => setName(v)} onError={props.onError} />
        </label>
        <label>
          {L.amount}
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
            inputMode="decimal"
            placeholder="0"
          /><VoiceMic lang={props.lang} numeric onText={(v) => setAmount(v)} onError={props.onError} />
        </label>
        <label>
          {L.dueDate}
          <input type="date" min="1900-01-01" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <div className="field-label">{L.repeatMonthly}</div>
        <div className="chip-row two">
          <button type="button" className={repeatMonthly ? 'chip big active' : 'chip big'} onClick={() => setRepeatMonthly(true)}>
            {L.yesMonthly}
          </button>
          <button type="button" className={!repeatMonthly ? 'chip big active' : 'chip big'} onClick={() => setRepeatMonthly(false)}>
            {L.noOnce}
          </button>
        </div>
        <label>
          {L.accountOptional}
          <input value={account} onChange={(e) => setAccount(e.target.value)} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setAccount(v)} onError={props.onError} />
        </label>
        <label>
          {L.note}
          <input value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setNote(v)} onError={props.onError} />
        </label>
        <button type="submit" className="save-btn house-save">
          {editingId ? L.editBill : `🏠 ${L.addBill}`}
        </button>
        {editingId && (
          <button type="button" className="chip" onClick={resetForm}>
            {L.cancelEdit}
          </button>
        )}
      </form>
      </Fold>

      <Fold id="house-bills" lang={props.lang} className="plain-card" title={L.upcomingBills} summary={`${props.bills.length} · ${L.upcomingTotal}: ${fmt(props.upcomingTotal)}`}>
      {props.bills.length === 0 ? (
        <div className="empty">
          <EmptyArt />
          <p>{L.noBills}</p>
        </div>
      ) : (
        <ul className="house-bill-list">
          {props.bills.map((bill) => {
            const d = daysUntil(bill.dueDate);
            const statusClass = bill.paid ? 'paid' : d < 0 ? 'overdue' : d === 0 ? 'due' : d <= 3 ? 'soon' : 'upcoming';
            return (
              <li key={bill.id} className={`house-bill ${statusClass}`}>
                <div className="house-bill-main">
                  <div className="house-bill-name">
                    {L.categoriesHouse[bill.type].split(' ')[0]} {billDisplayName(bill, props.lang)}
                    {bill.repeatMonthly && <span className="house-badge">{L.monthlyBadge}</span>}
                  </div>
                  <div className="house-bill-meta">
                    {L.categoriesHouse[bill.type]} · {bill.paid ? L.paidWord : `${L.nextDue}: ${fmtDate(bill.dueDate, props.lang)}`}
                    {bill.account ? ` · ${bill.account}` : ''}
                    {bill.note ? ` · ${bill.note}` : ''}
                  </div>
                  <div className={`house-bill-status ${statusClass}`}>{billStatusText(bill, props.lang)}</div>
                  <details className="house-history">
                    <summary>{L.paymentHistory} ({bill.payments.length})</summary>
                    {bill.payments.length === 0 ? (
                      <div className="house-history-empty">{L.noPayments}</div>
                    ) : (
                      <ul>
                        {bill.payments.map((pay) => (
                          <li key={pay.id}>
                            <span>{fmtDate(pay.date, props.lang)}</span>
                            <strong>{fmt(pay.amount)}</strong>
                          </li>
                        ))}
                      </ul>
                    )}
                  </details>
                  {!bill.paid && (
                    <WaReminder
                      lang={props.lang}
                      contacts={props.contacts}
                      message={billMessage(bill, props.lang)}
                      defaultContactId={bill.contactId}
                      openContacts={props.openContacts}
                      compact
                      onSent={() => props.onReminderSent(bill)}
                      onSelectContact={(contactId) => props.onBillContact(bill.id, contactId)}
                    />
                  )}
                </div>
                <div className="house-bill-side">
                  <div className="house-bill-amount">{fmt(bill.amount)}</div>
                  {!bill.paid && (
                    <button type="button" className="house-paid-btn" onClick={() => props.onMarkPaid(bill.id)}>
                      {L.markPaid}
                    </button>
                  )}
                  <div className="house-bill-actions">
                    <button type="button" className="chip" onClick={() => startEdit(bill)}>
                      {L.edit}
                    </button>
                    <button type="button" className="delete-btn" aria-label={L.delete} onClick={() => props.onDelete(bill.id)}>
                      🗑
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      </Fold>
    </>
  );
}


/* ---------------- Contacts ---------------- */
const CONTACT_TYPES: ContactType[] = ['customer', 'supplier', 'driver', 'family', 'other'];

function ContactsPage(props: {
  lang: Lang;
  contacts: Contact[];
  peopleNames: string[];
  onSave: (contact: Contact) => void;
  onDelete: (id: string) => void;
  onError: (msg: string) => void;
}) {
  const L = t[props.lang];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [type, setType] = useState<ContactType>('customer');
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');

  const resetForm = () => { setEditingId(null); setName(''); setPhone(''); setNote(''); };
  const startEdit = (c: Contact) => {
    setEditingId(c.id); setName(c.name); setPhone(c.phone); setType(c.type); setNote(c.note);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!name.trim() || cleanPhone(phone).length < 10) { props.onError(L.fillContact); return; }
    props.onSave({ id: editingId ?? uid(), name: name.trim(), phone: phone.trim(), type, note: note.trim() });
    resetForm();
  };
  const importable = props.peopleNames.filter(
    (n) => !props.contacts.some((c) => c.name.trim().toLowerCase() === n.trim().toLowerCase()),
  );
  const query = search.trim().toLowerCase();
  const visible = query
    ? props.contacts.filter((c) => `${c.name} ${c.phone} ${c.note}`.toLowerCase().includes(query))
    : props.contacts;

  return (
    <>
      <section className="house-head-card">
        <h2>{L.contactsTitle}</h2>
        <p>{L.contactsSubtitle}</p>
        <p className="hint">{L.waHonestNote}</p>
      </section>

      <form className="form" onSubmit={submit}>
        <label>
          {L.contactName}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={L.personName} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setName(v)} onError={props.onError} />
        </label>
        <label>
          {L.whatsappNumber}
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="98XXXXXXXX" autoComplete="off" />
        </label>
        <div className="field-label">{L.contactType}</div>
        <div className="chip-row">
          {CONTACT_TYPES.map((ct) => (
            <button key={ct} type="button" className={type === ct ? 'chip active' : 'chip'} onClick={() => setType(ct)}>
              {L.categoriesContact[ct]}
            </button>
          ))}
        </div>
        <label>
          {L.contactNote}
          <input value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setNote(v)} onError={props.onError} />
        </label>
        <button type="submit" className="save-btn house-save">
          {editingId ? L.editContact : `📇 ${L.addContact}`}
        </button>
        {editingId && (
          <button type="button" className="chip" onClick={resetForm}>{L.cancelEdit}</button>
        )}
      </form>

      {importable.length > 0 && (
        <Fold id="contacts-import" lang={props.lang} className="tool-card" defaultOpen={false} title={L.importPeople} summary={String(importable.length)}>
          <p className="hint">{L.importHint}</p>
          <div className="chip-row">
            {importable.map((n) => (
              <button
                key={n} type="button" className="chip"
                onClick={() => props.onSave({ id: uid(), name: n, phone: '', type: 'customer', note: '' })}
              >
                ➕ {n}
              </button>
            ))}
          </div>
        </Fold>
      )}

      <div className="search-box">
        <label htmlFor="contact-search">🔍 {L.search}</label>
        <input id="contact-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={L.searchPlaceholder} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setSearch(v)} onError={props.onError} />
        {search && <button type="button" className="clear-search" onClick={() => setSearch('')} aria-label="✕">✕</button>}
      </div>

      {visible.length === 0 ? (
        <div className="empty"><EmptyArt /><p>{L.noContacts}</p></div>
      ) : (
        <ul className="people-list">
          {visible.map((c) => (
            <li key={c.id} className="person-card">
              <div className="person-head-static">
                <span className="person-name">{c.name}</span>
                <span className="house-badge">{L.categoriesContact[c.type]}</span>
              </div>
              <div className="person-sums">
                <span>📱 {c.phone || '—'}</span>
                {c.note && <span>{c.note}</span>}
              </div>
              <div className="person-btn-row">
                {c.phone && <a className="person-btn call" href={`tel:${c.phone.replace(/[^0-9+]/g, '')}`}>{L.call}</a>}
                {c.phone && (
                  <a className="person-btn wa" href={`https://wa.me/${cleanPhone(c.phone)}`} target="_blank" rel="noreferrer">
                    {L.whatsappChat}
                  </a>
                )}
                <button type="button" className="chip" onClick={() => startEdit(c)}>{L.edit}</button>
                <button type="button" className="delete-btn" aria-label={L.delete} onClick={() => props.onDelete(c.id)}>🗑</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ---------------- Document vault ---------------- */
const DOC_CATEGORIES: DocCategory[] = ['bill', 'receipt', 'agreement', 'id', 'other'];

function DocumentsPage(props: {
  lang: Lang;
  documents: DocItem[];
  storageBytes: number;
  onSave: (doc: DocItem) => void;
  onDelete: (id: string) => void;
  onError: (msg: string) => void;
  onView: (doc: DocItem) => void;
}) {
  const L = t[props.lang];
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocCategory>('bill');
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');
  const [filter, setFilter] = useState<DocCategory | 'all'>('all');
  const usedMb = props.storageBytes / 1000000;
  const nearFull = props.storageBytes > 3500000;
  const visible = filter === 'all' ? props.documents : props.documents.filter((d) => d.category === filter);

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!photo || !title.trim()) { props.onError(L.fillDocument); return; }
    props.onSave({ id: uid(), title: title.trim(), category, date, note: note.trim(), photo });
    setTitle(''); setNote(''); setPhoto(''); setDate(todayStr());
  };

  return (
    <>
      <section className="house-head-card">
        <h2>{L.documentsTitle}</h2>
        <p>{L.documentsSubtitle}</p>
        <div className="storage-meter" aria-label={L.storageUsed}>
          <div className="storage-bar">
            <div
              className={`storage-fill${nearFull ? ' warn' : ''}`}
              style={{ width: `${Math.min(100, (props.storageBytes / 5000000) * 100)}%` }}
            />
          </div>
          <small>{L.storageUsed}: {usedMb.toFixed(2)} MB / ~5 MB</small>
        </div>
        {nearFull && <p className="storage-warn">{L.storageWarn}</p>}
      </section>

      <form className="form" onSubmit={submit}>
        <div className="field-label">📷 {L.addDocument}</div>
        <div className="photo-field">
          {photo ? (
            <div className="photo-preview">
              <img src={photo} alt={L.documentsTitle} />
              <button type="button" className="chip" onClick={() => setPhoto('')}>{L.removePhoto}</button>
            </div>
          ) : (
            <label className="photo-btn">
              📷 {L.addPhoto}
              <input
                type="file" accept="image/*" capture="environment" hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try { setPhoto(await compressPhoto(file, 1000)); }
                  catch { props.onError(L.copyFailed); }
                }}
              />
            </label>
          )}
        </div>
        <label>
          {L.docTitle}
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={L.docTitlePlaceholder} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setTitle(v)} onError={props.onError} />
        </label>
        <div className="field-label">{L.docCategory}</div>
        <div className="chip-row">
          {DOC_CATEGORIES.map((dc) => (
            <button key={dc} type="button" className={category === dc ? 'chip active' : 'chip'} onClick={() => setCategory(dc)}>
              {L.categoriesDoc[dc]}
            </button>
          ))}
        </div>
        <label>
          {L.date}
          <input type="date" min="1900-01-01" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          {L.note}
          <input value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setNote(v)} onError={props.onError} />
        </label>
        <button type="submit" className="save-btn house-save">🗂 {L.addDocument}</button>
      </form>

      <div className="chip-row doc-filter-row">
        <button type="button" className={filter === 'all' ? 'chip active' : 'chip'} onClick={() => setFilter('all')}>
          {L.allTime} ({props.documents.length})
        </button>
        {DOC_CATEGORIES.map((dc) => (
          <button key={dc} type="button" className={filter === dc ? 'chip active' : 'chip'} onClick={() => setFilter(dc)}>
            {L.categoriesDoc[dc]}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="empty"><EmptyArt /><p>{L.noDocuments}</p></div>
      ) : (
        <ul className="doc-grid">
          {visible.map((doc) => (
            <li key={doc.id} className="doc-card">
              <button type="button" className="doc-thumb" onClick={() => props.onView(doc)} aria-label={doc.title}>
                <img src={doc.photo} alt={doc.title} />
              </button>
              <div className="doc-main">
                <strong>{doc.title}</strong>
                <small>{L.categoriesDoc[doc.category]} · {fmtDate(doc.date, props.lang)}{doc.note ? ` · ${doc.note}` : ''}</small>
              </div>
              <div className="person-btn-row">
                <button type="button" className="chip" onClick={() => props.onView(doc)}>👁 {L.viewPhoto}</button>
                <a className="chip doc-download" href={doc.photo} download={`${doc.title.replace(/[^\w\u0B80-\u0BFF-]+/g, '_') || 'document'}.jpg`}>
                  {L.download}
                </a>
                <button type="button" className="delete-btn" aria-label={L.delete} onClick={() => props.onDelete(doc.id)}>🗑</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ---------------- Rate Calculator ---------------- */
function RateCalculator(props: {
  lang: Lang;
  open: boolean;
  setOpen: (open: boolean) => void;
  onSave: (e: Entry) => void;
  onError: (msg: string) => void;
}) {
  const L = t[props.lang];
  const [bags, setBags] = useState('');
  const [kgPerBag, setKgPerBag] = useState('75');
  const [rate, setRate] = useState('');
  const [unit, setUnit] = useState<'kg' | 'quintal'>('kg');
  const [person, setPerson] = useState('');
  const totalKg = (Number(bags) || 0) * (Number(kgPerBag) || 0);
  const ratePerKg = unit === 'kg' ? Number(rate) || 0 : (Number(rate) || 0) / 100;
  const total = totalKg * ratePerKg;
  const save = (dir: EntryType) => {
    if (!person.trim() || total <= 0) { props.onError(L.fillCalc); return; }
    props.onSave({
      id: uid(), type: dir, person: person.trim(), amount: Math.round(total),
      date: todayStr(), category: dir === 'in' ? 'sale' : 'paddy',
      note: `${bags} ${L.bags} × ${kgPerBag} ${L.kg} × ₹${rate}/${unit === 'kg' ? L.kg : 'quintal'}`,
      mode: 'cash',
    });
  };
  return (
    <section className="tool-card calc-card" id="rate-calculator">
      <button type="button" className="calc-head" onClick={() => props.setOpen(!props.open)} aria-expanded={props.open}>
        <span>{L.rateCalc}</span><span className="fold-btn">{props.open ? `➖ ${L.minimize}` : `➕ ${L.expand}`}</span>
      </button>
      {props.open && (
        <div className="calc-body">
          <label>{L.calcBags}
            <input value={bags} onChange={(e) => setBags(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setBags(v)} onError={props.onError} />
          </label>
          <label>{L.calcKgPerBag}
            <input value={kgPerBag} onChange={(e) => setKgPerBag(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="75" /><VoiceMic lang={props.lang} numeric onText={(v) => setKgPerBag(v)} onError={props.onError} />
          </label>
          <div className="field-label">{L.calcRate}</div>
          <div className="chip-row">
            <button type="button" className={unit === 'kg' ? 'chip active' : 'chip'} onClick={() => setUnit('kg')}>{L.perKg}</button>
            <button type="button" className={unit === 'quintal' ? 'chip active' : 'chip'} onClick={() => setUnit('quintal')}>{L.perQuintal}</button>
          </div>
          <label>{L.calcRate} (₹)
            <input value={rate} onChange={(e) => setRate(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setRate(v)} onError={props.onError} />
          </label>
          <div className="calc-result">
            <div>{L.totalKg}: <strong>{totalKg.toLocaleString('en-IN')} {L.kg}</strong></div>
            <div className="calc-total">{L.totalAmount}: {fmt(total)}</div>
          </div>
          <label>{L.calcPerson}
            <input value={person} onChange={(e) => setPerson(e.target.value)} placeholder={L.personName} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setPerson(v)} onError={props.onError} />
          </label>
          <div className="calc-save-row">
            <button type="button" className="save-btn in" onClick={() => save('in')}>{L.saveAsIn}</button>
            <button type="button" className="save-btn out" onClick={() => save('out')}>{L.saveAsOut}</button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------- PA Assistant Bot ---------------- */

interface BotMsg { id: string; from: 'bot' | 'user'; text: string }
interface BotChip { label: string; action: string }
type BotFlow =
  | { kind: 'daily'; step: 'category' | 'amount' | 'note'; category?: DailyCategory; amount?: number }
  | { kind: 'money'; dir: 'in' | 'out'; step: 'person' | 'amount' | 'note'; person?: string; amount?: number }
  | { kind: 'stock'; step: 'dir' | 'bags' | 'person'; dir?: 'in' | 'out'; bags?: number }
  | { kind: 'guide'; step: number }
  | { kind: 'reminder'; step: 'text' | 'date'; text?: string }
  | { kind: 'house'; step: 'type' | 'amount' | 'due' | 'repeat'; billType?: BillType; amount?: number; dueDate?: string }
  | { kind: 'confirm'; save: () => string; desc: string }
  | { kind: 'clarify'; amount: number; name: string }
  | null;

const BOT_DAILY_WORDS: { cat: DailyCategory; words: string[] }[] = [
  { cat: 'tea', words: ['டீ', 'tea', 'காபி', 'coffee'] },
  { cat: 'food', words: ['சாப்பாடு', 'food', 'சாப்பிட', 'tiffin', 'டிபன்', 'hotel', 'ஹோட்டல்'] },
  { cat: 'petrol', words: ['petrol', 'பெட்ரோல்', 'diesel', 'டீசல்'] },
  { cat: 'travel', words: ['travel', 'பயணம்', 'bus', 'பஸ்', 'auto', 'ஆட்டோ'] },
  { cat: 'medicine', words: ['medicine', 'மருந்து', 'medical', 'hospital', 'ஆஸ்பத்திரி'] },
  { cat: 'mobile', words: ['mobile', 'recharge', 'ரீசார்ஜ்', 'மொபைல்'] },
  { cat: 'home', words: ['வீடு', 'home', 'house', 'காய்கறி', 'vegetable', 'grocery', 'மளிகை'] },
];

function AssistantBot(props: {
  lang: Lang;
  balance: number;
  todayIn: number;
  todayOut: number;
  todayDaily: number;
  monthDaily: number;
  stockNow: { bags: number; kg: number };
  stockByType: { type: string; bags: number; kg: number }[];
  pending: { name: string; net: number }[];
  onSaveEntry: (e: Entry) => void;
  onSaveDaily: (d: DailyExpense) => void;
  onSaveStock: (s: StockEntry) => void;
  goAdd: (tab: AddTab) => void;
  profitMonth: number;
  weather: WeatherInfo | null;
  dueReminders: Reminder[];
  onAddReminder: (text: string, date: string) => void;
  openCalculator: () => void;
  speakBriefing: () => void;
  houseBills: HouseBill[];
  onAddHouseBill: (bill: HouseBill) => void;
  openHouse: () => void;
  openContacts: () => void;
  openDocuments: () => void;
  openFeature: (feature: 'invoice' | 'health' | 'calendar') => void;
  healthLine: string;
  festivalLine: string;
}) {
  const lang = props.lang;
  const L = t[lang];
  const ta = lang === 'ta';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [flow, setFlow] = useState<BotFlow>(null);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [msgs, setMsgs] = useState<BotMsg[]>([]);
  const scrollRef = { current: null as HTMLDivElement | null };

  const hasData =
    props.todayIn !== 0 || props.todayOut !== 0 || props.todayDaily !== 0 ||
    props.balance !== 0 || props.stockNow.bags !== 0;
  const todayLine = ta
    ? `இன்று: வந்தது ${fmt(props.todayIn)} · போனது ${fmt(props.todayOut)} · செலவு ${fmt(props.todayDaily)} · இருப்பு ${fmt(props.balance)} · நெல் ${props.stockNow.bags} மூட்டை`
    : `Today: in ${fmt(props.todayIn)} · out ${fmt(props.todayOut)} · expenses ${fmt(props.todayDaily)} · balance ${fmt(props.balance)} · paddy ${props.stockNow.bags} bags`;

  const B = {
    title: ta ? 'உங்கள் PA' : 'Your PA',
    help: 'PA',
    greet: (ta
      ? 'வணக்கம்! நான் உங்கள் PA (உதவியாளர்). இன்று நான் உங்களுக்கு என்ன உதவி செய்யட்டும்?'
      : 'Hello! I am your PA (personal assistant). How can I help you today?')
      + (hasData ? `\n${todayLine}` : ''),
    placeholder: ta ? 'இங்கே எழுதவும்… எ.கா. டீ 50' : 'Type here… e.g. Tea 50',
    send: ta ? 'அனுப்பு' : 'Send',
    close: ta ? 'மூடு' : 'Close',
    chips: [
      { label: ta ? '🧾 தினசரி செலவு சேர்' : '🧾 Add daily expense', action: 'daily' },
      { label: ta ? '⬇️ பணம் வந்தது' : '⬇️ Money received', action: 'in' },
      { label: ta ? '⬆️ பணம் போனது' : '⬆️ Money sent', action: 'out' },
      { label: ta ? '🌾 நெல் மூட்டை' : '🌾 Paddy bags', action: 'stock' },
      { label: ta ? '💰 Balance evlo?' : '💰 What is my balance?', action: 'balance' },
      { label: ta ? '📦 Stock evlo?' : '📦 How much stock?', action: 'stockq' },
      { label: ta ? '📅 இன்றைய நிலவரம்' : "📅 Today's summary", action: 'today' },
      { label: ta ? '👥 யார் pending?' : '👥 Who is pending?', action: 'pending' },
      { label: ta ? '🌅 காலை அறிக்கை' : '🌅 Morning briefing', action: 'briefing' },
      { label: ta ? '💹 லாபம் எவ்வளவு?' : '💹 How much profit?', action: 'profit' },
      { label: ta ? '🔔 நினைவூட்டல் சேர்' : '🔔 Add reminder', action: 'reminder' },
      { label: ta ? '🧮 விலை கணக்கு' : '🧮 Rate calculator', action: 'calc' },
      { label: ta ? '🏠 வீட்டு பில் எப்போ கட்டணும்?' : '🏠 When to pay house bills?', action: 'house' },
      { label: ta ? '🧾 வீட்டு பில் சேர்' : '🧾 Add house bill', action: 'house-add' },
      { label: ta ? '📇 தொடர்பு சேர்' : '📇 Add contact', action: 'contacts' },
      { label: ta ? '🗂 முக்கிய ஆவணங்கள்' : '🗂 Important documents', action: 'documents' },
      { label: ta ? '🧾 GST பில்' : '🧾 GST invoice', action: 'invoice' },
      { label: ta ? '💊 மருந்து / உடல்நலம்' : '💊 Medicine / health', action: 'health' },
      { label: ta ? '🪔 தமிழ் காலண்டர்' : '🪔 Tamil calendar', action: 'calendar' },
      { label: ta ? '🌦 வானிலை' : '🌦 Weather', action: 'weather' },
      { label: ta ? '❓ App eppadi use panradhu?' : '❓ How to use this app?', action: 'guide' },
    ] as BotChip[],
    askDailyCat: ta ? 'என்ன செலவு? கீழே தேர்ந்தெடுக்கவும்:' : 'What expense? Choose below:',
    askAmount: ta ? 'எவ்வளவு ரூபாய்? எண்ணை எழுதவும் அல்லது பேசவும். எ.கா. 500' : 'How many rupees? Type or speak the number. e.g. 500',
    askNote: ta ? 'குறிப்பு ஏதாவது உள்ளதா? இல்லை என்றால் “வேண்டாம்” அழுத்தவும்.' : 'Any note? If not, tap “No note”.',
    noNote: ta ? 'வேண்டாம்' : 'No note',
    askPersonIn: ta ? 'யாரிடமிருந்து பணம் வந்தது? பெயரை எழுதவும் / பேசவும்.' : 'Who did the money come from? Type / speak the name.',
    askPersonOut: ta ? 'யாருக்கு பணம் கொடுத்தீர்கள்? பெயரை எழுதவும் / பேசவும்.' : 'Who did you give the money to? Type / speak the name.',
    askStockDir: ta ? 'மூட்டை வந்ததா, போனதா?' : 'Bags received or sent out?',
    bagsIn: ta ? '⬇️ மூட்டை வந்தது' : '⬇️ Bags received',
    bagsOut: ta ? '⬆️ மூட்டை போனது' : '⬆️ Bags sent out',
    askBags: ta ? 'எத்தனை மூட்டை? எண்ணை எழுதவும்.' : 'How many bags? Type the number.',
    askStockPerson: ta ? 'யாரிடமிருந்து / யாருக்கு? பெயரை எழுதவும். லாரி விவரம் போட வேண்டுமானால் “சேர்” பக்கத்தில் மூட்டை பகுதியில் போடலாம்.' : 'From whom / to whom? Type the name. For lorry details, use the Bags section in the Add page.',
    yes: ta ? '✅ ஆம், சேமி' : '✅ Yes, save',
    no: ta ? '❌ வேண்டாம்' : '❌ No',
    cancelled: ta ? 'சரி, சேமிக்கவில்லை. வேறு என்ன உதவி வேண்டும்?' : 'Okay, not saved. What else can I help with?',
    confirmQ: ta ? 'இதை சேமிக்கவா?' : 'Shall I save this?',
    notUnderstood: ta
      ? 'மன்னிக்கவும், புரியவில்லை. கீழே உள்ள பொத்தான்களை பயன்படுத்தவும், அல்லது “டீ 50”, “முருகன் 50000 வந்தது” என்று எழுதவும்.'
      : 'Sorry, I did not understand. Use the buttons below, or type like “Tea 50” or “Murugan 50000 received”.',
    amountError: ta ? 'தொகை புரியவில்லை. எண்ணில் எழுதவும். எ.கா. 500' : 'I could not read the amount. Please type a number. e.g. 500',
    clarifyQ: (name: string, amount: number) => ta
      ? `${name} — ${fmt(amount)}. இது பணம் வந்ததா, போனதா, தினசரி செலவா?`
      : `${name} — ${fmt(amount)}. Is this money received, money sent, or a daily expense?`,
    dailySaved: (cat: DailyCategory, amount: number, todayTotal: number) => ta
      ? `சேமித்துவிட்டேன் ✓ ${L.categoriesDaily[cat]} — ${fmt(amount)}. இன்று தினசரி செலவு மொத்தம்: ${fmt(todayTotal)}.`
      : `Saved ✓ ${L.categoriesDaily[cat]} — ${fmt(amount)}. Today's daily expenses total: ${fmt(todayTotal)}.`,
    moneySaved: (dir: 'in' | 'out', person: string, amount: number) => ta
      ? `சேமித்துவிட்டேன் ✓ ${person} — ${fmt(amount)} ${dir === 'in' ? 'வந்தது' : 'கொடுத்தது'}.`
      : `Saved ✓ ${person} — ${fmt(amount)} ${dir === 'in' ? 'received' : 'sent'}.`,
    stockSaved: (dir: 'in' | 'out', bags: number, person: string, now: number) => ta
      ? `சேமித்துவிட்டேன் ✓ ${bags} மூட்டை ${dir === 'in' ? 'வந்தது' : 'போனது'} (${person}). இப்போது இருப்பு: ${now} மூட்டை.`
      : `Saved ✓ ${bags} bags ${dir === 'in' ? 'received' : 'sent out'} (${person}). Stock now: ${now} bags.`,
    balanceAns: ta
      ? `உங்கள் மொத்த இருப்பு: ${fmt(props.balance)}. இன்று வந்தது ${fmt(props.todayIn)}, இன்று போனது ${fmt(props.todayOut)}.`
      : `Your total balance: ${fmt(props.balance)}. Today in ${fmt(props.todayIn)}, today out ${fmt(props.todayOut)}.`,
    stockAns: () => {
      const lines = props.stockByType.map((r) => `🌾 ${r.type ? paddyTypeLabel(r.type, lang) : L.typeNotNoted}: ${r.bags} ${L.bags}${r.kg ? ` (${r.kg} ${L.kg})` : ''}`);
      return (ta
        ? `இப்போது நெல் இருப்பு: ${props.stockNow.bags} மூட்டை${props.stockNow.kg ? `, ${props.stockNow.kg} கிலோ` : ''}.`
        : `Paddy stock now: ${props.stockNow.bags} bags${props.stockNow.kg ? `, ${props.stockNow.kg} kg` : ''}.`)
        + (lines.length ? '\n' + lines.join('\n') : '');
    },
    todayAns: ta
      ? `இன்றைய நிலவரம்:\n⬇️ பணம் வந்தது: ${fmt(props.todayIn)}\n⬆️ பணம் போனது: ${fmt(props.todayOut)}\n🧾 தினசரி செலவு: ${fmt(props.todayDaily)} (இந்த மாதம்: ${fmt(props.monthDaily)})\n💰 இருப்பு: ${fmt(props.balance)}\n🌾 நெல் இருப்பு: ${props.stockNow.bags} மூட்டை`
      : `Today's summary:\n⬇️ Money in: ${fmt(props.todayIn)}\n⬆️ Money out: ${fmt(props.todayOut)}\n🧾 Daily expenses: ${fmt(props.todayDaily)} (this month: ${fmt(props.monthDaily)})\n💰 Balance: ${fmt(props.balance)}\n🌾 Paddy stock: ${props.stockNow.bags} bags`,
    pendingAns: () => props.pending.length === 0
      ? (ta ? 'நிலுவை யாரும் இல்லை ✓' : 'No pending balances ✓')
      : (ta ? 'பண நிலுவை உள்ளவர்கள்:\n' : 'People with pending balance:\n') +
        props.pending.slice(0, 5).map((p) => `• ${p.name}: ${fmt(Math.abs(p.net))} — ${p.net > 0 ? L.netReceivedMore : L.netSentMore}`).join('\n'),
    guideSteps: ta ? [
      '1️⃣ முகப்பு (🏠): இன்றைய நிலவரம், இருப்பு, நெல் இருப்பு எல்லாம் இங்கே தெரியும்.',
      '2️⃣ சேர் (➕): பணம் வந்தது, பணம் போனது, நெல் மூட்டை, தினசரி செலவு — நான்கும் இங்கே சேர்க்கலாம். லாரி விவரமும் மூட்டை பகுதியில் போடலாம்.',
      '3️⃣ ஆட்கள் (👥): யார் எவ்வளவு கொடுத்தார், யாருக்கு எவ்வளவு கொடுத்தோம் என்று பெயர் வாரியாக தெரியும்.',
      '4️⃣ அறிக்கை (📊): இன்று / வாரம் / மாதம் அறிக்கை, WhatsApp-க்கு அனுப்பும் அறிக்கை, லாரி பயணங்கள் இங்கே உள்ளன.',
      '5️⃣ வீடு (🏠): முகப்பில் உள்ள வீட்டு பில் அட்டையில் போன் பில், Jio, EB பில் எப்போது கட்ட வேண்டும் என்று பார்க்கலாம், கட்டியதும் ✓ போடலாம்.',
      '6️⃣ தொடர்புகள் + ஆவணங்கள் (📇🗂): முகப்பில் உள்ள அட்டைகளில் WhatsApp எண்கள் சேமிக்கலாம், கடன்/பில் நினைவூட்டல் WhatsApp-இல் அனுப்பலாம், முக்கிய பில் போட்டோக்களை பத்திரமாக வைக்கலாம்.',
      '7️⃣ இந்த PA பொத்தான்: நான் உங்கள் PA. என்னிடம் பேசியே செலவு சேர்க்கலாம். எ.கா. 🎤 அழுத்தி “டீ ஐம்பது” என்று சொல்லவும். அவ்வளவுதான்! ✓',
    ] : [
      '1️⃣ Home (🏠): today’s summary, balance and paddy stock are shown here.',
      '2️⃣ Add (➕): money received, money sent, paddy bags and daily expenses — add all four here. Lorry details go in the Bags section.',
      '3️⃣ People (👥): see person-wise who gave how much and who we gave to.',
      '4️⃣ Report (📊): today / week / month report, WhatsApp report and lorry trips are here.',
      '5️⃣ House (🏠): the house bills card on Home shows when to pay phone, Jio and EB bills; tap ✓ after paying.',
      '6️⃣ Contacts + Documents (📇🗂): from the Home cards, save WhatsApp numbers, send kadan/bill reminders on WhatsApp, and keep important bill photos safely.',
      '7️⃣ This PA button: I am your PA. Just speak to me to add an expense. e.g. tap 🎤 and say “Tea fifty”. That’s all! ✓',
    ],
    next: ta ? 'அடுத்து ▶' : 'Next ▶',
    guideDone: ta ? 'முடிந்தது ✓ வேறு என்ன உதவி வேண்டும்?' : 'Done ✓ What else can I help with?',
    profitAns: ta
      ? `இந்த மாதம் ${props.profitMonth >= 0 ? 'லாபம்' : 'நஷ்டம்'}: ${fmt(Math.abs(props.profitMonth))} (நெல் விற்பனை − நெல்/போக்குவரத்து/கூலி/மில் செலவு). முழு விவரம் அறிக்கை பக்கத்தில் உள்ளது.`
      : `This month ${props.profitMonth >= 0 ? 'profit' : 'loss'}: ${fmt(Math.abs(props.profitMonth))} (paddy sale − paddy/transport/labour/mill costs). Full detail is in the Report page.`,
    weatherAns: props.weather
      ? `${weatherWord(props.weather.code, lang)} · ${props.weather.temp}°C${props.weather.rainChance != null ? ` · ${L.rainChance}: ${props.weather.rainChance}%` : ''}`
      : (ta ? 'வானிலை தெரிய முகப்பு பக்கத்தில் location அனுமதி கொடுக்கவும்.' : 'Allow location on the Home page to see weather.'),
    askReminderText: ta ? 'என்ன நினைவூட்ட வேண்டும்? எழுதவும் / பேசவும். எ.கா. முருகனுக்கு பணம் கொடுக்க வேண்டும்' : 'What should I remind you? Type / speak. e.g. Pay Murugan',
    askReminderDate: ta ? 'எப்போது நினைவூட்ட வேண்டும்?' : 'When should I remind you?',
    reminderSaved: (text: string, date: string) => ta
      ? `நினைவூட்டல் சேமித்துவிட்டேன் ✓ “${text}” — ${fmtDate(date, lang)}.`
      : `Reminder saved ✓ “${text}” — ${fmtDate(date, lang)}.`,
    briefingAns: () => {
      const due = props.dueReminders.length
        ? (ta ? `\n🔔 இன்றைய நினைவூட்டல்: ${props.dueReminders.map((r) => r.text).join(', ')}` : `\n🔔 Due reminders: ${props.dueReminders.map((r) => r.text).join(', ')}`)
        : '';
      const billsDue = props.houseBills.filter((b) => !b.paid && daysUntil(b.dueDate) <= 3);
      const billLine = billsDue.length
        ? `\n🏠 ${ta ? 'வீட்டு பில்' : 'House bills'}: ${billsDue.map((b) => `${billDisplayName(b, lang)} ${fmt(b.amount)} — ${billStatusText(b, lang)}`).join(', ')}`
        : '';
      return B.todayAns + `\n💹 ${ta ? 'இந்த மாத லாபம்' : 'Profit this month'}: ${fmt(props.profitMonth)}` + billLine + due;
    },
    houseAns: () => {
      const unpaid = props.houseBills.filter((b) => !b.paid);
      if (unpaid.length === 0) return ta ? 'வீட்டு பில்கள் எதுவும் நிலுவையில் இல்லை ✓ பில் சேர்க்க “வீட்டு பில் சேர்” அழுத்தவும்.' : 'No house bills pending ✓ Tap “Add house bill” to add one.';
      return (ta ? '🏠 வீட்டு பில்கள் — எப்போது கட்ட வேண்டும்:\n' : '🏠 House bills — when to pay:\n') +
        unpaid.slice(0, 8).map((b) => `• ${L.categoriesHouse[b.type]} ${billDisplayName(b, lang)}: ${fmt(b.amount)} — ${billStatusText(b, lang)} (${fmtDate(b.dueDate, lang)})`).join('\n');
    },
    askBillType: ta ? 'என்ன பில்? கீழே தேர்ந்தெடுக்கவும்:' : 'Which bill? Choose below:',
    askBillAmount: ta ? 'பில் தொகை எவ்வளவு? எண்ணை எழுதவும் / பேசவும். எ.கா. 999' : 'Bill amount? Type / speak the number. e.g. 999',
    askBillDue: ta ? 'எப்போது கட்ட வேண்டும்? கீழே தேர்ந்தெடுக்கவும், அல்லது தேதி எண் எழுதவும். எ.கா. 5' : 'When to pay? Choose below, or type the date number. e.g. 5',
    askBillRepeat: ta ? 'இந்த பில் ஒவ்வொரு மாதமும் வருமா?' : 'Does this bill come every month?',
    billSaved: (bill: HouseBill) => ta
      ? `சேமித்துவிட்டேன் ✓ ${L.categoriesHouse[bill.type]} — ${fmt(bill.amount)}, ${fmtDate(bill.dueDate, lang)} கட்ட வேண்டும்${bill.repeatMonthly ? ' (மாதம் மாதம்)' : ''}. நான் நினைவூட்டுவேன் 🔔`
      : `Saved ✓ ${L.categoriesHouse[bill.type]} — ${fmt(bill.amount)}, pay by ${fmtDate(bill.dueDate, lang)}${bill.repeatMonthly ? ' (monthly)' : ''}. I will remind you 🔔`,
    openHouse: ta ? '🏠 வீடு பக்கம் திற' : '🏠 Open House page',
    autoSpeakLabel: ta ? '🔊 பதிலை பேசு' : '🔊 Speak replies',
    openAdd: ta ? 'சேர் பக்கம் திற' : 'Open Add page',
  };

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[🧾⬇️⬆️🌾💰📦📅👥❓✅❌🔊🎤🏠➕📊1️⃣2️⃣3️⃣4️⃣5️⃣•]/g, ''));
    u.lang = ta ? 'ta-IN' : 'en-IN';
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };

  const botSay = (text: string) => {
    setMsgs((m) => [...m, { id: uid(), from: 'bot', text }]);
    if (autoSpeak) speak(text);
  };
  const userSay = (text: string) => setMsgs((m) => [...m, { id: uid(), from: 'user', text }]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, open]);

  const openBot = () => {
    setOpen(true);
    // Fresh greeting (with today's line) until a real conversation starts.
    if (msgs.length <= 1) setMsgs([{ id: uid(), from: 'bot', text: B.greet }]);
  };

  const detectBillType = (low: string): BillType | null => {
    if (/(jio|ஜியோ|internet|இணையம்|wifi|broadband)/i.test(low)) return 'jio';
    if (/(phone|போன்|mobile|மொபைல்|recharge|ரீசார்ஜ்)/i.test(low)) return 'phone';
    if (/(electric|eb\b|மின்சாரம்|current bill|கரண்ட்)/i.test(low)) return 'electricity';
    if (/(water|தண்ணீர்|தண்ணி)/i.test(low)) return 'water';
    if (/(rent|வாடகை)/i.test(low)) return 'rent';
    if (/(dth|cable|கேபிள்|tv\b)/i.test(low)) return 'dth';
    if (/(grocer|மளிகை|காய்கறி)/i.test(low)) return 'groceries';
    if (/(medicine|மருந்து)/i.test(low)) return 'medicine';
    return null;
  };
  const parseDueDate = (text: string, low: string): string | null => {
    if (/(innaiku|இன்று|today)/i.test(low)) return todayStr();
    if (/(naalaiku|நாளை|tomorrow)/i.test(low)) return addDays(todayStr(), 1);
    const iso = text.match(/\d{4}-\d{2}-\d{2}/);
    if (iso) return iso[0];
    const { amount } = parseSpokenAmount(text);
    if (amount && amount >= 1 && amount <= 31) {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const thisMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(Math.round(amount))}`;
      return thisMonth >= todayStr() ? thisMonth : addMonths(thisMonth, 1);
    }
    return null;
  };

  const saveDaily = (category: DailyCategory, amount: number, note: string) => {
    props.onSaveDaily({ id: uid(), category, amount, date: todayStr(), note });
    return B.dailySaved(category, amount, props.todayDaily + amount);
  };
  const saveMoney = (dir: 'in' | 'out', person: string, amount: number, note: string) => {
    props.onSaveEntry({
      id: uid(), type: dir, person, amount, date: todayStr(),
      category: dir === 'in' ? 'sale' : 'other', note, mode: 'cash',
    });
    return B.moneySaved(dir, person, amount);
  };
  const saveStock = (dir: 'in' | 'out', bags: number, person: string) => {
    props.onSaveStock({ id: uid(), dir, bags, kg: 0, date: todayStr(), person, note: '' });
    return B.stockSaved(dir, bags, person, props.stockNow.bags + (dir === 'in' ? bags : -bags));
  };

  const startFlow = (action: string) => {
    if (action === 'daily') { setFlow({ kind: 'daily', step: 'category' }); botSay(B.askDailyCat); }
    else if (action === 'in') { setFlow({ kind: 'money', dir: 'in', step: 'person' }); botSay(B.askPersonIn); }
    else if (action === 'out') { setFlow({ kind: 'money', dir: 'out', step: 'person' }); botSay(B.askPersonOut); }
    else if (action === 'stock') { setFlow({ kind: 'stock', step: 'dir' }); botSay(B.askStockDir); }
    else if (action === 'balance') { setFlow(null); botSay(B.balanceAns); }
    else if (action === 'stockq') { setFlow(null); botSay(B.stockAns()); }
    else if (action === 'today') { setFlow(null); botSay(B.todayAns); }
    else if (action === 'pending') { setFlow(null); botSay(B.pendingAns()); }
    else if (action === 'guide') { setFlow({ kind: 'guide', step: 0 }); botSay(B.guideSteps[0]); }
    else if (action === 'profit') { setFlow(null); botSay(B.profitAns); }
    else if (action === 'weather') { setFlow(null); botSay(B.weatherAns); }
    else if (action === 'reminder') { setFlow({ kind: 'reminder', step: 'text' }); botSay(B.askReminderText); }
    else if (action === 'calc') { setFlow(null); botSay(ta ? 'விலை கணக்கு திறந்துவிட்டேன் 🧮 மூட்டை, கிலோ, விலை போடவும்.' : 'Opened the rate calculator 🧮 Enter bags, kg and rate.'); setOpen(false); props.openCalculator(); }
    else if (action === 'house') { setFlow(null); botSay(B.houseAns()); }
    else if (action === 'house-add') { setFlow({ kind: 'house', step: 'type' }); botSay(B.askBillType); }
    else if (action === 'briefing') { setFlow(null); botSay(B.briefingAns()); props.speakBriefing(); }
    else if (action === 'contacts') { setFlow(null); botSay(ta ? 'தொடர்புகள் பக்கம் திறந்துவிட்டேன் 📇 பெயரும் WhatsApp எண்ணும் போட்டு சேமிக்கவும். பிறகு கடன்/பில் நினைவூட்டல் ஒரே அழுத்தில் WhatsApp-இல் அனுப்பலாம்.' : 'Opened Contacts 📇 Save name and WhatsApp number. Then kadan/bill reminders can be sent on WhatsApp in one tap.'); setOpen(false); props.openContacts(); }
    else if (action === 'invoice') { setFlow(null); botSay(ta ? 'GST பில் பகுதி திறந்துவிட்டேன் 🧾 முகப்பில் உள்ள பகுதியை விரித்து வாங்குபவர் பெயர், மூட்டை, கிலோ, விலை போடவும். Print/PDF மற்றும் WhatsApp அனுப்பலாம்.' : 'Opened the GST invoice section 🧾 Expand it on Home and enter buyer, bags, kg and rate. You can Print/PDF or send on WhatsApp.'); setOpen(false); props.openFeature('invoice'); }
    else if (action === 'health') { setFlow(null); botSay(props.healthLine || (ta ? 'உடல்நலம் பகுதி திறந்துவிட்டேன் 💊 மருந்து நேரம் மற்றும் டாக்டர் சந்திப்பு சேர்க்கவும். நான் காலை அறிக்கையில் நினைவூட்டுவேன்.' : 'Opened Health 💊 Add medicine times and doctor appointments. I will remind you in the morning briefing.')); setOpen(false); props.openFeature('health'); }
    else if (action === 'calendar') { const td = tamilDate(); setFlow(null); botSay((ta ? `இன்று தமிழ் தேதி: ${td.monthTa} ${td.day}, ${td.yearName} வருடம் (தோராயமானது).` : `Tamil date today: ${td.monthEn} ${td.day}, ${td.yearName} year (approximate).`) + (props.festivalLine ? `\n${props.festivalLine}` : '')); setOpen(false); props.openFeature('calendar'); }
    else if (action === 'documents') { setFlow(null); botSay(ta ? 'முக்கிய ஆவணங்கள் பக்கம் திறந்துவிட்டேன் 🗂 பில்/ரசீது போட்டோ எடுத்து பெயர் போட்டு சேமிக்கவும். எப்போது வேண்டுமானாலும் பார்க்கலாம், பதிவிறக்கம் செய்யலாம்.' : 'Opened Important documents 🗂 Take a bill/receipt photo, give it a name and save. View or download it anytime.'); setOpen(false); props.openDocuments(); }
  };

  const handleChip = (chip: BotChip) => {
    userSay(chip.label);
    const a = chip.action;
    if (a.startsWith('cat:')) {
      const category = a.slice(4) as DailyCategory;
      setFlow({ kind: 'daily', step: 'amount', category });
      botSay(B.askAmount);
    } else if (a === 'stockin' || a === 'stockout') {
      setFlow({ kind: 'stock', step: 'bags', dir: a === 'stockin' ? 'in' : 'out' });
      botSay(B.askBags);
    } else if (a === 'nonote') {
      finishNote('');
    } else if (a === 'yes' && flow?.kind === 'confirm') {
      const msg = flow.save();
      setFlow(null);
      botSay(msg);
    } else if (a === 'no') {
      setFlow(null);
      botSay(B.cancelled);
    } else if (a === 'clarify-in' || a === 'clarify-out' || a === 'clarify-daily') {
      if (flow?.kind === 'clarify') {
        const { amount, name } = flow;
        if (a === 'clarify-daily') {
          const cat = BOT_DAILY_WORDS.find((w) => w.words.some((x) => name.toLowerCase().includes(x)))?.cat ?? 'other';
          setFlow({ kind: 'confirm', desc: `${L.categoriesDaily[cat]} — ${fmt(amount)}`, save: () => saveDaily(cat, amount, name) });
          botSay(`${L.categoriesDaily[cat]} — ${fmt(amount)}. ${B.confirmQ}`);
        } else {
          const dir = a === 'clarify-in' ? 'in' : 'out';
          setFlow({ kind: 'confirm', desc: `${name} — ${fmt(amount)}`, save: () => saveMoney(dir, name, amount, '') });
          botSay(`${name} — ${fmt(amount)} ${dir === 'in' ? (ta ? 'வந்தது' : 'received') : (ta ? 'கொடுத்தது' : 'sent')}. ${B.confirmQ}`);
        }
      }
    } else if (a === 'guide-next' && flow?.kind === 'guide') {
      const next = flow.step + 1;
      if (next < B.guideSteps.length) { setFlow({ kind: 'guide', step: next }); botSay(B.guideSteps[next]); }
      else { setFlow(null); botSay(B.guideDone); }
    } else if ((a === 'rem-today' || a === 'rem-tomorrow') && flow?.kind === 'reminder' && flow.text) {
      const date = a === 'rem-today' ? todayStr() : addDays(todayStr(), 1);
      props.onAddReminder(flow.text, date);
      setFlow(null);
      botSay(B.reminderSaved(flow.text, date));
    } else if (a.startsWith('billtype:')) {
      setFlow({ kind: 'house', step: 'amount', billType: a.slice(9) as BillType });
      botSay(B.askBillAmount);
    } else if ((a === 'bill-due-today' || a === 'bill-due-tomorrow' || a === 'bill-due-week') && flow?.kind === 'house') {
      const dueDate = a === 'bill-due-today' ? todayStr() : a === 'bill-due-tomorrow' ? addDays(todayStr(), 1) : addDays(todayStr(), 7);
      setFlow({ ...flow, step: 'repeat', dueDate });
      botSay(B.askBillRepeat);
    } else if ((a === 'bill-monthly' || a === 'bill-once') && flow?.kind === 'house' && flow.billType && flow.amount && flow.dueDate) {
      const bill: HouseBill = {
        id: uid(), type: flow.billType, name: '', amount: flow.amount, dueDate: flow.dueDate,
        repeatMonthly: a === 'bill-monthly', note: '', account: '', paid: false, payments: [],
      };
      props.onAddHouseBill(bill);
      setFlow(null);
      botSay(B.billSaved(bill));
    } else if (a === 'open-house') {
      setOpen(false);
      props.openHouse();
    } else if (a === 'open-add') {
      setOpen(false);
      props.goAdd('stock');
    } else {
      startFlow(a);
    }
  };

  const finishNote = (note: string) => {
    if (flow?.kind === 'daily' && flow.category && flow.amount) {
      const msg = saveDaily(flow.category, flow.amount, note);
      setFlow(null);
      botSay(msg);
    } else if (flow?.kind === 'money' && flow.person && flow.amount) {
      const msg = saveMoney(flow.dir, flow.person, flow.amount, note);
      setFlow(null);
      botSay(msg);
    }
  };

  const handleText = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    userSay(text);
    const low = text.toLowerCase();

    // Inside a flow: answer the current question
    if (flow?.kind === 'daily') {
      if (flow.step === 'category') {
        const cat = BOT_DAILY_WORDS.find((w) => w.words.some((x) => low.includes(x)))?.cat;
        if (cat) { setFlow({ kind: 'daily', step: 'amount', category: cat }); botSay(B.askAmount); return; }
      }
      if (flow.step === 'amount') {
        const { amount } = parseSpokenAmount(text);
        if (amount) { setFlow({ ...flow, step: 'note', amount }); botSay(B.askNote); }
        else botSay(B.amountError);
        return;
      }
      if (flow.step === 'note') { finishNote(/^(வேண்டாம்|no|illa|illai)$/i.test(text) ? '' : text); return; }
    }
    if (flow?.kind === 'money') {
      if (flow.step === 'person') {
        const { amount, rest } = parseSpokenAmount(text);
        if (amount && rest) { setFlow({ ...flow, step: 'note', person: rest, amount }); botSay(B.askNote); }
        else { setFlow({ ...flow, step: 'amount', person: text }); botSay(B.askAmount); }
        return;
      }
      if (flow.step === 'amount') {
        const { amount } = parseSpokenAmount(text);
        if (amount) { setFlow({ ...flow, step: 'note', amount }); botSay(B.askNote); }
        else botSay(B.amountError);
        return;
      }
      if (flow.step === 'note') { finishNote(/^(வேண்டாம்|no|illa|illai)$/i.test(text) ? '' : text); return; }
    }
    if (flow?.kind === 'stock') {
      if (flow.step === 'bags') {
        const { amount } = parseSpokenAmount(text);
        if (amount) { setFlow({ ...flow, step: 'person', bags: Math.round(amount) }); botSay(B.askStockPerson); }
        else botSay(B.amountError);
        return;
      }
      if (flow.step === 'person' && flow.dir && flow.bags) {
        const msg = saveStock(flow.dir, flow.bags, text);
        setFlow(null);
        botSay(msg);
        return;
      }
    }
    if (flow?.kind === 'reminder') {
      if (flow.step === 'text') {
        setFlow({ kind: 'reminder', step: 'date', text });
        botSay(B.askReminderDate);
        return;
      }
      const date = /(naalaiku|நாளை|tomorrow)/i.test(low) ? addDays(todayStr(), 1)
        : /(innaiku|இன்று|today)/i.test(low) ? todayStr()
        : /\d{4}-\d{2}-\d{2}/.test(text) ? text.match(/\d{4}-\d{2}-\d{2}/)![0]
        : null;
      if (date && flow.text) {
        props.onAddReminder(flow.text, date);
        setFlow(null);
        botSay(B.reminderSaved(flow.text, date));
      } else botSay(B.askReminderDate);
      return;
    }
    if (flow?.kind === 'house') {
      if (flow.step === 'type') {
        const bt = detectBillType(low);
        if (bt) { setFlow({ kind: 'house', step: 'amount', billType: bt }); botSay(B.askBillAmount); }
        else botSay(B.askBillType);
        return;
      }
      if (flow.step === 'amount') {
        const { amount } = parseSpokenAmount(text);
        if (amount) { setFlow({ ...flow, step: 'due', amount }); botSay(B.askBillDue); }
        else botSay(B.amountError);
        return;
      }
      if (flow.step === 'due') {
        const dueDate = parseDueDate(text, low);
        if (dueDate) { setFlow({ ...flow, step: 'repeat', dueDate }); botSay(B.askBillRepeat); }
        else botSay(B.askBillDue);
        return;
      }
      if (flow.step === 'repeat' && flow.billType && flow.amount && flow.dueDate) {
        const monthly = !/(illa|illai|no|once|இல்லை|ஒரு முறை)/i.test(low);
        const bill: HouseBill = {
          id: uid(), type: flow.billType, name: '', amount: flow.amount, dueDate: flow.dueDate,
          repeatMonthly: monthly, note: '', account: '', paid: false, payments: [],
        };
        props.onAddHouseBill(bill);
        setFlow(null);
        botSay(B.billSaved(bill));
        return;
      }
    }
    if (flow?.kind === 'confirm') {
      if (/^(ஆம்|yes|ama|aama|ok|சரி)/i.test(text)) { const msg = flow.save(); setFlow(null); botSay(msg); }
      else { setFlow(null); botSay(B.cancelled); }
      return;
    }

    // Free text understanding
    if (/(contact|தொடர்பு|whatsapp.*(number|எண்)|phone number|போன் எண்)/i.test(low)) { startFlow('contacts'); return; }
    if (/(document|ஆவணம்|ஆவணங்கள்|vault|bill photo|பில் போட்டோ)/i.test(low)) { startFlow('documents'); return; }
    if (/(invoice|gst|பில் போட|விற்பனை பில்)/i.test(low)) { startFlow('invoice'); return; }
    if (/(medicine|மருந்து|doctor|டாக்டர்|health|உடல்நலம்)/i.test(low)) { startFlow('health'); return; }
    if (/(tamil calendar|தமிழ் காலண்டர்|பஞ்சாங்கம்|festival|பண்டிகை|நல்ல நாள்)/i.test(low)) { startFlow('calendar'); return; }
    if (/(bill|பில்|jio|ஜியோ)/i.test(low)) {
      const bt = detectBillType(low);
      const { amount } = parseSpokenAmount(text);
      if (/(add|ser|சேர்|podu|போடு|new)/i.test(low) || (bt && amount)) {
        if (bt && amount) { setFlow({ kind: 'house', step: 'due', billType: bt, amount }); botSay(B.askBillDue); }
        else if (bt) { setFlow({ kind: 'house', step: 'amount', billType: bt }); botSay(B.askBillAmount); }
        else startFlow('house-add');
      } else {
        botSay(B.houseAns());
      }
      return;
    }
    if (/(profit|லாபம்|labam|laabam)/i.test(low)) { botSay(B.profitAns); return; }
    if (/(weather|வானிலை|mazhai|மழை.*varuma)/i.test(low)) { botSay(B.weatherAns); return; }
    if (/(calculator|rate.*kanakku|விலை கணக்கு|vilai kanakku)/i.test(low)) { startFlow('calc'); return; }
    if (/(briefing|காலை அறிக்கை|kaalai)/i.test(low)) { startFlow('briefing'); return; }
    if (/(nyabagam|நினைவூட்ட|remind)/i.test(low)) {
      const tomorrow = /(naalaiku|நாளை|tomorrow)/i.test(low);
      const clean = text.replace(/(naalaiku|நாளைக்கு|நாளை|tomorrow|innaiku|இன்று|today|nyabagam paduthu|nyabagam|நினைவூட்டு|நினைவூட்டவும்|remind me|remind)/gi, '').replace(/\s+/g, ' ').trim();
      if (clean.length > 2) {
        const date = tomorrow ? addDays(todayStr(), 1) : todayStr();
        setFlow({ kind: 'confirm', desc: clean, save: () => { props.onAddReminder(clean, date); return B.reminderSaved(clean, date); } });
        botSay(`🔔 “${clean}” — ${fmtDate(date, lang)}. ${B.confirmQ}`);
      } else startFlow('reminder');
      return;
    }
    if (/(balance|இருப்பு|iruppu|evlo kaasu|evlo kasu)/i.test(low)) { botSay(B.balanceAns); return; }
    if (/(stock|மூட்டை.*(evlo|எவ்வளவு)|evlo.*moot|இருப்பு.*மூட்டை)/i.test(low)) { botSay(B.stockAns()); return; }
    if (/(pending|நிலுவை|yaar.*(kudukka|thara)|யார்.*கொடுக்க)/i.test(low)) { botSay(B.pendingAns()); return; }
    if (/(innaiku|இன்று|today|நிலவரம்|summary)/i.test(low) && !parseSpokenAmount(text).amount) { botSay(B.todayAns); return; }
    if (/(eppadi|எப்படி|how to|guide|help|உதவி)/i.test(low)) { startFlow('guide'); return; }
    if (/(daily|தினசரி|selavu.*ser|செலவு.*சேர்)/i.test(low) && !parseSpokenAmount(text).amount) { startFlow('daily'); return; }

    const parsedVoice = parseVoiceEntry(text, props.pending.map((x) => x.name));
    if (parsedVoice.bags > 0 && (parsedVoice.amount > 0 || /(load|moottai|மூட்டை|லோடு)/i.test(low))) {
      const desc = `${parsedVoice.bags} ${ta ? 'மூட்டை/லோடு' : 'bags/loads'}${parsedVoice.amount ? ` · ${fmt(parsedVoice.amount)}` : ''}${parsedVoice.person ? ` · ${parsedVoice.person}` : ''} ${parsedVoice.dir === 'in' ? (ta ? 'வந்தது' : 'received') : (ta ? 'அனுப்பினேன்' : 'sent')}`;
      setFlow({ kind: 'confirm', desc, save: () => {
        props.onSaveStock({ id: uid(), dir: parsedVoice.dir, bags: parsedVoice.bags, kg: 0, date: todayStr(), person: parsedVoice.person, note: text, paddyType: parsedVoice.paddyType || undefined });
        if (parsedVoice.amount > 0) props.onSaveEntry({ id: uid(), type: parsedVoice.dir, person: parsedVoice.person || (ta ? 'பெயர் இல்லை' : 'No name'), amount: parsedVoice.amount, date: todayStr(), category: parsedVoice.dir === 'out' ? 'paddy' : 'sale', note: text, mode: 'cash', paddyType: parsedVoice.paddyType || undefined });
        return ta ? `சேமித்தேன் ✓ ${desc}` : `Saved ✓ ${desc}`;
      } });
      botSay(`${desc}. ${B.confirmQ}`);
      return;
    }
    const { amount, rest } = parseSpokenAmount(text);
    if (amount) {
      const cleanRest = rest.replace(/(vandhuchu|vandhadhu|vandhu|received|வந்தது|வந்துச்சு|poachu|ponadhu|sent|kuduthen|koduthen|கொடுத்தேன்|அனுப்பினேன்|selavu|செலவு)/gi, '').trim();
      const isIn = /(vandhuchu|vandhadhu|received|வந்தது|வந்துச்சு)/i.test(low);
      const isOut = /(poachu|ponadhu|sent|kuduthen|koduthen|கொடுத்தேன்|அனுப்பினேன்)/i.test(low);
      const dailyCat = BOT_DAILY_WORDS.find((w) => w.words.some((x) => low.includes(x)))?.cat;
      if (dailyCat && !isIn && !isOut) {
        setFlow({ kind: 'confirm', desc: `${L.categoriesDaily[dailyCat]} — ${fmt(amount)}`, save: () => saveDaily(dailyCat, amount, cleanRest) });
        botSay(`${L.categoriesDaily[dailyCat]} — ${fmt(amount)}. ${B.confirmQ}`);
      } else if ((isIn || isOut) && cleanRest) {
        const dir = isIn ? 'in' : 'out';
        setFlow({ kind: 'confirm', desc: `${cleanRest} — ${fmt(amount)}`, save: () => saveMoney(dir, cleanRest, amount, '') });
        botSay(`${cleanRest} — ${fmt(amount)} ${dir === 'in' ? (ta ? 'வந்தது' : 'received') : (ta ? 'கொடுத்தது' : 'sent')}. ${B.confirmQ}`);
      } else if (cleanRest) {
        setFlow({ kind: 'clarify', amount, name: cleanRest });
        botSay(B.clarifyQ(cleanRest, amount));
      } else {
        botSay(B.notUnderstood);
      }
      return;
    }
    botSay(B.notUnderstood);
  };

  const chips: BotChip[] = (() => {
    if (flow?.kind === 'daily' && flow.step === 'category') {
      return (Object.keys(L.categoriesDaily) as DailyCategory[]).map((c) => ({ label: L.categoriesDaily[c], action: `cat:${c}` }));
    }
    if (flow?.kind === 'stock' && flow.step === 'dir') {
      return [{ label: B.bagsIn, action: 'stockin' }, { label: B.bagsOut, action: 'stockout' }, { label: B.openAdd, action: 'open-add' }];
    }
    if ((flow?.kind === 'daily' || flow?.kind === 'money') && flow.step === 'note') {
      return [{ label: B.noNote, action: 'nonote' }];
    }
    if (flow?.kind === 'confirm') {
      return [{ label: B.yes, action: 'yes' }, { label: B.no, action: 'no' }];
    }
    if (flow?.kind === 'clarify') {
      return [
        { label: ta ? '⬇️ பணம் வந்தது' : '⬇️ Money received', action: 'clarify-in' },
        { label: ta ? '⬆️ பணம் போனது' : '⬆️ Money sent', action: 'clarify-out' },
        { label: ta ? '🧾 தினசரி செலவு' : '🧾 Daily expense', action: 'clarify-daily' },
        { label: B.no, action: 'no' },
      ];
    }
    if (flow?.kind === 'reminder' && flow.step === 'date') {
      return [
        { label: ta ? 'இன்று' : 'Today', action: 'rem-today' },
        { label: ta ? 'நாளை' : 'Tomorrow', action: 'rem-tomorrow' },
      ];
    }
    if (flow?.kind === 'house' && flow.step === 'type') {
      return BILL_TYPES.map((bt) => ({ label: L.categoriesHouse[bt], action: `billtype:${bt}` }));
    }
    if (flow?.kind === 'house' && flow.step === 'due') {
      return [
        { label: ta ? 'இன்று' : 'Today', action: 'bill-due-today' },
        { label: ta ? 'நாளை' : 'Tomorrow', action: 'bill-due-tomorrow' },
        { label: ta ? '7 நாட்களில்' : 'In 7 days', action: 'bill-due-week' },
      ];
    }
    if (flow?.kind === 'house' && flow.step === 'repeat') {
      return [
        { label: L.yesMonthly, action: 'bill-monthly' },
        { label: L.noOnce, action: 'bill-once' },
      ];
    }
    if (flow?.kind === 'guide') {
      return [{ label: flow.step < B.guideSteps.length - 1 ? B.next : (ta ? 'முடிந்தது ✓' : 'Done ✓'), action: 'guide-next' }];
    }
    if (flow) return [];
    return B.chips;
  })();

  return (
    <>
      <button type="button" className="bot-fab" onClick={openBot} aria-label={B.title}>
        <span className="bot-fab-icon"><PaPaddyEmblem /></span>
        <span>🎤 {ta ? 'PA பேசவும்' : 'Speak to PA'}</span>
      </button>
      {open && (
        <div className="bot-overlay" role="dialog" aria-label={B.title}>
          <div className="bot-panel">
            <div className="bot-head">
              <span className="bot-avatar"><PaPaddyEmblem /></span>
              <div className="bot-head-text">
                <div className="bot-title">{B.title}</div>
                <div className="bot-subtitle">{ta ? 'உங்கள் உதவியாளர் · பேசி / எழுதி பதிவு செய்யலாம்' : 'Your personal assistant · Speak or type to add entries'}</div>
              </div>
              <label className="bot-speak-toggle">
                <input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} />
                <span>{B.autoSpeakLabel}</span>
              </label>
              <button type="button" className="bot-close" onClick={() => { setOpen(false); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }} aria-label={B.close}>✕</button>
            </div>
            <div className="bot-msgs" ref={(el) => { scrollRef.current = el; }}>
              <div className="bot-welcome-card">
                <BotWelcomeArt />
                <div className="bot-welcome-body">
                  <span className="bot-welcome-emblem"><PaPaddyEmblem /></span>
                  <div className="bot-welcome-text">
                    <div className="bot-welcome-title">
                      {ta ? 'வணக்கம்! நான் உங்கள் PA' : 'Hello! I am your PA'}
                    </div>
                    <div className="bot-welcome-sub">
                      {ta
                        ? 'இன்று நான் உங்களுக்கு என்ன உதவி செய்யட்டும்?'
                        : 'How can I help you today?'}
                    </div>
                    {hasData && <div className="bot-welcome-today">{todayLine}</div>}
                  </div>
                </div>
              </div>
              {msgs.map((m) => (
                <div key={m.id} className={`bot-msg-row ${m.from}`}>
                  {m.from === 'bot' && <span className="bot-msg-avatar"><PaPaddyEmblem /></span>}
                  <div className={`bot-msg ${m.from}`}>
                    <span>{m.text}</span>
                    {m.from === 'bot' && (
                      <button type="button" className="bot-listen" onClick={() => speak(m.text)} aria-label={L.listen}>🔊</button>
                    )}
                  </div>
                </div>
              ))}
              {chips.length > 0 && (
                <div className={`bot-chips${chips.length === 1 ? ' single' : ''}`}>
                  {chips.map((c) => (
                    <button key={c.action + c.label} type="button" className="bot-chip" onClick={() => handleChip(c)}>{c.label}</button>
                  ))}
                </div>
              )}
            </div>
            <div className="bot-input-row">
              <MicButton lang={lang} label="🎤" onText={(text) => handleText(text)} onError={(msg) => botSay(msg)} />
              <input
                className="bot-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { handleText(input); setInput(''); } }}
                placeholder={B.placeholder}
                aria-label={B.placeholder}
              />
              <button type="button" className="bot-send" onClick={() => { handleText(input); setInput(''); }}>{B.send}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


function AddPage(props: {
  lang: Lang;
  tab: AddTab;
  setTab: (tab: AddTab) => void;
  peopleNames: string[];
  onSaveEntry: (e: Entry) => void;
  onSaveDaily: (d: DailyExpense) => void;
  onSaveStock: (s: StockEntry) => void;
  onError: (msg: string) => void;
}) {
  const L = t[props.lang];
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<Mode>('cash');
  const [outCategory, setOutCategory] = useState<OutCategory>('paddy');
  const [inCategory, setInCategory] = useState<InCategory>('sale');
  const [stockDir, setStockDir] = useState<'in' | 'out'>('in');
  const [bags, setBags] = useState('');
  const [kg, setKg] = useState('');
  const [paddyType, setPaddyType] = useState('');
  const [customType, setCustomType] = useState('');
  const [lorryNumber, setLorryNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [fromPlace, setFromPlace] = useState('');
  const [toPlace, setToPlace] = useState('');
  const [lorryCharge, setLorryCharge] = useState('');
  const [dailyCategory, setDailyCategory] = useState<DailyCategory>('food');
  const [oldKind, setOldKind] = useState<OldKind>('in');
  const [photo, setPhoto] = useState<string>('');

  const chosenPaddyType = customType.trim() || paddyType || undefined;
  const buildLorry = (): LorryInfo | undefined => {
    const lorry: LorryInfo = {
      number: lorryNumber.trim().toUpperCase(),
      driver: driverName.trim(),
      phone: driverPhone.trim(),
      from: fromPlace.trim(),
      to: toPlace.trim(),
      charge: Number(lorryCharge) || 0,
    };
    return hasLorry(lorry) ? lorry : undefined;
  };

  const paddyTypeField = (
    <>
      <div className="field-label">🌾 {L.paddyType}</div>
      <div className="chip-row">
        {PADDY_TYPES.map((p) => (
          <button
            key={p.id}
            type="button"
            className={paddyType === p.id && !customType.trim() ? 'chip active' : 'chip'}
            onClick={() => { setPaddyType(paddyType === p.id ? '' : p.id); setCustomType(''); }}
          >
            {p[props.lang]}
          </button>
        ))}
      </div>
      <label>
        {L.paddyTypePlaceholder}
        <input value={customType} onChange={(e) => setCustomType(e.target.value)} placeholder={L.paddyType} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setCustomType(v)} onError={props.onError} />
      </label>
    </>
  );

  const lorryFields = (
    <fieldset className="lorry-fieldset">
      <legend>{L.lorryDetails}</legend>
      <label>
        {L.lorryNumber}
        <input value={lorryNumber} onChange={(e) => setLorryNumber(e.target.value)} placeholder={L.lorryNumberPlaceholder} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setLorryNumber(v)} onError={props.onError} />
      </label>
      <label>
        {L.driverName}
        <input value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder={L.driverName} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setDriverName(v)} onError={props.onError} />
      </label>
      <label>
        {L.driverPhone}
        <input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value.replace(/[^0-9+ ]/g, ''))} inputMode="tel" placeholder="98XXXXXXXX" autoComplete="off" />
      </label>
      <label>
        {L.fromPlace}
        <input value={fromPlace} onChange={(e) => setFromPlace(e.target.value)} placeholder={L.fromPlace} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setFromPlace(v)} onError={props.onError} />
      </label>
      <label>
        {L.toPlace}
        <input value={toPlace} onChange={(e) => setToPlace(e.target.value)} placeholder={L.toPlace} autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setToPlace(v)} onError={props.onError} />
      </label>
      <label>
        {L.lorryCharge}
        <input value={lorryCharge} onChange={(e) => setLorryCharge(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setLorryCharge(v)} onError={props.onError} />
      </label>
    </fieldset>
  );

  const voiceToMoney = (text: string) => {
    const { amount: spoken, rest } = parseSpokenAmount(text);
    if (spoken) setAmount(String(spoken));
    if (rest) {
      if (!person.trim()) setPerson(rest);
      else setNote((n) => (n ? `${n} ${rest}` : rest));
    }
  };
  const voiceToDaily = (text: string) => {
    const { amount: spoken, rest } = parseSpokenAmount(text);
    if (spoken) setAmount(String(spoken));
    const lower = text.toLowerCase();
    const guess: [DailyCategory, string[]][] = [
      ['tea', ['tea', 'coffee', 'டீ', 'காபி']],
      ['petrol', ['petrol', 'diesel', 'பெட்ரோல்', 'டீசல்']],
      ['medicine', ['medicine', 'medical', 'மருந்து']],
      ['travel', ['bus', 'travel', 'auto', 'பஸ்', 'பயணம்', 'ஆட்டோ']],
      ['mobile', ['recharge', 'mobile', 'ரீசார்ஜ்', 'மொபைல்']],
      ['food', ['food', 'rice', 'tiffin', 'சாப்பாடு', 'சாப்பிட']],
      ['home', ['home', 'house', 'வீடு']],
    ];
    for (const [cat, words] of guess) {
      if (words.some((w) => lower.includes(w))) { setDailyCategory(cat); break; }
    }
    if (rest) setNote((n) => (n ? `${n} ${rest}` : rest));
  };
  const voiceToStock = (text: string) => {
    const { amount: spoken, rest } = parseSpokenAmount(text);
    if (spoken && !bags) setBags(String(spoken));
    if (rest) {
      if (!person.trim()) setPerson(rest);
      else setNote((n) => (n ? `${n} ${rest}` : rest));
    }
  };
  const voiceToNote = (text: string) => {
    const { amount: spoken, rest } = parseSpokenAmount(text);
    if (spoken && props.tab !== 'stock') setAmount(String(spoken));
    const fill = rest || text;
    setNote((n) => (n ? `${n} ${fill}` : fill));
  };

  const saveDaily = () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      props.onError(L.fillAmount);
      return;
    }
    props.onSaveDaily({
      id: uid(),
      category: dailyCategory,
      amount: amt,
      date,
      note: note.trim(),
      photo: photo || undefined,
    });
  };

  const saveMoney = () => {
    const amt = Number(amount);
    if (!person.trim() || !amt || amt <= 0) {
      props.onError(L.fillNameAmount);
      return;
    }
    props.onSaveEntry({
      id: uid(),
      type: props.tab === 'in' ? 'in' : 'out',
      person: person.trim(),
      amount: amt,
      date,
      category: props.tab === 'in' ? inCategory : outCategory,
      note: note.trim(),
      mode,
      paddyType:
        (props.tab === 'in' && inCategory === 'sale') || (props.tab === 'out' && outCategory === 'paddy')
          ? chosenPaddyType
          : undefined,
      lorry: props.tab === 'out' && outCategory === 'transport' ? buildLorry() : undefined,
      photo: photo || undefined,
    });
  };

  const saveStock = () => {
    const b = Number(bags);
    if (!b || b <= 0) {
      props.onError(L.fillStock);
      return;
    }
    props.onSaveStock({
      id: uid(),
      dir: stockDir,
      bags: b,
      kg: Number(kg) || 0,
      date,
      person: person.trim(),
      note: note.trim(),
      paddyType: chosenPaddyType,
      lorry: buildLorry(),
    });
  };

  const oldYear = /^\d{4}-/.test(date) ? Number(date.slice(0, 4)) : new Date().getFullYear();
  const setOldYear = (value: string) => {
    const y = Number(value.replace(/[^0-9]/g, '').slice(0, 4));
    if (!y || y < 1900 || y > new Date().getFullYear()) return;
    const parts = /^\d{4}-(\d{2})-(\d{2})$/.test(date) ? date.split('-') : [String(y), '01', '01'];
    const month = Math.min(12, Math.max(1, Number(parts[1]) || 1));
    const lastDay = new Date(y, month, 0).getDate();
    const day = Math.min(lastDay, Math.max(1, Number(parts[2]) || 1));
    const pad = (n: number) => String(n).padStart(2, '0');
    setDate(`${y}-${pad(month)}-${pad(day)}`);
  };
  const saveOld = () => {
    const parsed = new Date(date + 'T00:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || date > todayStr() || oldYear < 1900) {
      props.onError(L.fillOldDate);
      return;
    }
    if (oldKind === 'stockIn' || oldKind === 'stockOut') {
      const b = Number(bags);
      if (!b || b <= 0) { props.onError(L.fillStock); return; }
      props.onSaveStock({
        id: uid(), dir: oldKind === 'stockIn' ? 'in' : 'out', bags: b,
        kg: Number(kg) || 0, date, person: person.trim(), note: note.trim(),
        paddyType: chosenPaddyType, lorry: buildLorry(),
      });
      return;
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) { props.onError(L.fillAmount); return; }
    if (oldKind === 'daily') {
      props.onSaveDaily({ id: uid(), category: dailyCategory, amount: amt, date, note: note.trim(), photo: photo || undefined });
      return;
    }
    if (oldKind !== 'opening' && !person.trim()) { props.onError(L.fillNameAmount); return; }
    props.onSaveEntry({
      id: uid(),
      type: oldKind === 'out' ? 'out' : 'in',
      person: person.trim() || L.openingBalance,
      amount: amt,
      date,
      category: oldKind === 'opening' ? 'opening' : oldKind === 'in' ? inCategory : outCategory,
      note: note.trim() || (oldKind === 'opening' ? L.openingBalance : ''),
      mode,
      paddyType: (oldKind === 'in' && inCategory === 'sale') || (oldKind === 'out' && outCategory === 'paddy') ? chosenPaddyType : undefined,
      lorry: oldKind === 'out' && outCategory === 'transport' ? buildLorry() : undefined,
      photo: photo || undefined,
    });
  };

  return (
    <>
      <div className="add-tabs" role="tablist">
        <button type="button" className={props.tab === 'in' ? 'tab active in' : 'tab in'} onClick={() => props.setTab('in')}>
          ⬇ {L.moneyIn}
        </button>
        <button type="button" className={props.tab === 'out' ? 'tab active out' : 'tab out'} onClick={() => props.setTab('out')}>
          ⬆ {L.moneyOut}
        </button>
        <button type="button" className={props.tab === 'stock' ? 'tab active stock' : 'tab stock'} onClick={() => props.setTab('stock')}>
          🌾 {L.stockTab}
        </button>
        <button type="button" className={props.tab === 'daily' ? 'tab active daily' : 'tab daily'} onClick={() => props.setTab('daily')}>
          🧾 {L.dailyExpense}
        </button>
        <button type="button" className={props.tab === 'old' ? 'tab active old' : 'tab old'} onClick={() => props.setTab('old')}>
          {L.oldAccount}
        </button>
      </div>

      <form
        className="form"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (props.tab === 'old') saveOld();
          else if (props.tab === 'stock') saveStock();
          else if (props.tab === 'daily') saveDaily();
          else saveMoney();
        }}
      >
        <div className="voice-bar">
          <MicButton
            lang={props.lang}
            label={L.voiceAdd}
            big
            onText={props.tab === 'daily' || (props.tab === 'old' && oldKind === 'daily') ? voiceToDaily : props.tab === 'stock' || (props.tab === 'old' && (oldKind === 'stockIn' || oldKind === 'stockOut')) ? voiceToStock : voiceToMoney}
            onError={props.onError}
          />
          <div className="voice-hint">{L.voiceHint}</div>
        </div>

        {props.tab === 'old' ? (
          <>
            <p className="hint old-hint">{L.oldAccountHint}</p>
            <div className="field-label">{L.oldKind}</div>
            <div className="chip-row">
              {([
                ['in', `⬇ ${L.moneyIn}`],
                ['out', `⬆ ${L.moneyOut}`],
                ['daily', `🧾 ${L.dailyExpense}`],
                ['stockIn', `🌾 ${L.bagsIn}`],
                ['stockOut', `🌾 ${L.bagsOut}`],
                ['opening', `💰 ${L.openingBalance}`],
              ] as [OldKind, string][]).map(([kind, label]) => (
                <button key={kind} type="button" className={oldKind === kind ? 'chip active' : 'chip'} onClick={() => setOldKind(kind)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="old-date-row">
              <label>
                {L.year}
                <input
                  value={oldYear}
                  onChange={(e) => setOldYear(e.target.value)}
                  inputMode="numeric"
                  placeholder="2020"
                  aria-label={L.year}
                />
              </label>
              <label>
                {L.date}
                <input type="date" min="1900-01-01" max={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            </div>
            {oldKind === 'opening' && <p className="hint">{L.openingBalanceHint}</p>}
            {oldKind === 'daily' ? (
              <>
                <div className="field-label">{L.category}</div>
                <div className="chip-row">
                  {(Object.keys(L.categoriesDaily) as DailyCategory[]).map((c) => (
                    <button key={c} type="button" className={dailyCategory === c ? 'chip active' : 'chip'} onClick={() => setDailyCategory(c)}>
                      {L.categoriesDaily[c]}
                    </button>
                  ))}
                </div>
                <label>{L.amount}<input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setAmount(v)} onError={props.onError} /></label>
              </>
            ) : oldKind === 'stockIn' || oldKind === 'stockOut' ? (
              <>
                <label>{L.bagsCount}<input value={bags} onChange={(e) => setBags(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setBags(v)} onError={props.onError} /></label>
                <label>{L.kgCount}<input value={kg} onChange={(e) => setKg(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setKg(v)} onError={props.onError} /></label>
                {paddyTypeField}
                <label>{L.stockPerson}<input value={person} onChange={(e) => setPerson(e.target.value)} placeholder={L.personName} list="people-names" autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setPerson(v)} onError={props.onError} /></label>
                {lorryFields}
              </>
            ) : (
              <>
                <label>
                  {oldKind === 'out' ? L.toWhom : oldKind === 'opening' ? `${L.personName} (${L.note})` : L.fromWhom}
                  <input value={person} onChange={(e) => setPerson(e.target.value)} placeholder={oldKind === 'opening' ? L.openingBalance : L.personName} list="people-names" autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setPerson(v)} onError={props.onError} />
                  <datalist id="people-names">{props.peopleNames.map((n) => (<option key={n} value={n} />))}</datalist>
                </label>
                <label>{L.amount}<input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setAmount(v)} onError={props.onError} /></label>
                {oldKind !== 'opening' && (
                  <>
                    <div className="field-label">{L.category}</div>
                    <div className="chip-row">
                      {oldKind === 'in'
                        ? (Object.keys(L.categoriesIn) as InCategory[]).filter((c) => c !== 'opening').map((c) => (
                            <button key={c} type="button" className={inCategory === c ? 'chip active' : 'chip'} onClick={() => setInCategory(c)}>{L.categoriesIn[c]}</button>
                          ))
                        : (Object.keys(L.categoriesOut) as OutCategory[]).map((c) => (
                            <button key={c} type="button" className={outCategory === c ? 'chip active' : 'chip'} onClick={() => setOutCategory(c)}>{L.categoriesOut[c]}</button>
                          ))}
                    </div>
                    {((oldKind === 'in' && inCategory === 'sale') || (oldKind === 'out' && outCategory === 'paddy')) && paddyTypeField}
                    {oldKind === 'out' && outCategory === 'transport' && lorryFields}
                  </>
                )}
                <div className="field-label">{L.paymentMode}</div>
                <div className="chip-row">
                  {(['cash', 'upi', 'bank'] as Mode[]).map((m) => (
                    <button key={m} type="button" className={mode === m ? 'chip active' : 'chip'} onClick={() => setMode(m)}>
                      {m === 'cash' ? L.cash : m === 'upi' ? L.upi : L.bank}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        ) : props.tab === 'daily' ? (
          <>
            <div className="field-label">{L.category}</div>
            <div className="chip-row">
              {(Object.keys(L.categoriesDaily) as DailyCategory[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  className={dailyCategory === c ? 'chip active' : 'chip'}
                  onClick={() => setDailyCategory(c)}
                >
                  {L.categoriesDaily[c]}
                </button>
              ))}
            </div>
            <label>
              {L.amount}
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                inputMode="decimal"
                placeholder="0"
              /><VoiceMic lang={props.lang} numeric onText={(v) => setAmount(v)} onError={props.onError} />
            </label>
          </>
        ) : props.tab !== 'stock' ? (
          <>
            <label>
              {props.tab === 'in' ? L.fromWhom : L.toWhom}
              <input
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                placeholder={L.personName}
                list="people-names"
                autoComplete="off"
              /><VoiceMic lang={props.lang} onText={(v) => setPerson(v)} onError={props.onError} />
              <datalist id="people-names">
                {props.peopleNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </label>

            <label>
              {L.amount}
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                inputMode="decimal"
                placeholder="0"
              /><VoiceMic lang={props.lang} numeric onText={(v) => setAmount(v)} onError={props.onError} />
            </label>

            <div className="field-label">{L.category}</div>
            <div className="chip-row">
              {props.tab === 'in'
                ? (Object.keys(L.categoriesIn) as InCategory[]).filter((c) => c !== 'opening').map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={inCategory === c ? 'chip active' : 'chip'}
                      onClick={() => setInCategory(c)}
                    >
                      {L.categoriesIn[c]}
                    </button>
                  ))
                : (Object.keys(L.categoriesOut) as OutCategory[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={outCategory === c ? 'chip active' : 'chip'}
                      onClick={() => setOutCategory(c)}
                    >
                      {L.categoriesOut[c]}
                    </button>
                  ))}
            </div>

            {((props.tab === 'in' && inCategory === 'sale') ||
              (props.tab === 'out' && outCategory === 'paddy')) &&
              paddyTypeField}

            {props.tab === 'out' && outCategory === 'transport' && lorryFields}

            <div className="field-label">{L.paymentMode}</div>
            <div className="chip-row">
              {(['cash', 'upi', 'bank'] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={mode === m ? 'chip active' : 'chip'}
                  onClick={() => setMode(m)}
                >
                  {m === 'cash' ? L.cash : m === 'upi' ? L.upi : L.bank}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="chip-row two">
              <button type="button" className={stockDir === 'in' ? 'chip big active in' : 'chip big in'} onClick={() => setStockDir('in')}>
                ⬇ {L.bagsIn}
              </button>
              <button type="button" className={stockDir === 'out' ? 'chip big active out' : 'chip big out'} onClick={() => setStockDir('out')}>
                ⬆ {L.bagsOut}
              </button>
            </div>
            <label>
              {L.bagsCount}
              <input value={bags} onChange={(e) => setBags(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setBags(v)} onError={props.onError} />
            </label>
            <label>
              {L.kgCount}
              <input value={kg} onChange={(e) => setKg(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" /><VoiceMic lang={props.lang} numeric onText={(v) => setKg(v)} onError={props.onError} />
            </label>
            {paddyTypeField}
            <label>
              {L.stockPerson}
              <input value={person} onChange={(e) => setPerson(e.target.value)} placeholder={L.personName} list="people-names" autoComplete="off" /><VoiceMic lang={props.lang} onText={(v) => setPerson(v)} onError={props.onError} />
              <datalist id="people-names">
                {props.peopleNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </label>
            {lorryFields}
          </>
        )}

        {props.tab !== 'old' && (
          <label>
            {L.date}
            <input type="date" min="1900-01-01" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}

        <label>
          {L.note}
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={L.notePlaceholder} /><VoiceMic lang={props.lang} onText={(v) => setNote(v)} onError={props.onError} />
        </label>
        <MicButton lang={props.lang} label={L.voiceNote} onText={voiceToNote} onError={props.onError} />

        {props.tab !== 'stock' && !(props.tab === 'old' && (oldKind === 'stockIn' || oldKind === 'stockOut')) && (
          <div className="photo-field">
            <div className="field-label">{L.billPhoto}</div>
            {photo ? (
              <div className="photo-preview">
                <img src={photo} alt={L.viewPhoto} />
                <button type="button" className="chip" onClick={() => setPhoto('')}>{L.removePhoto}</button>
              </div>
            ) : (
              <label className="photo-btn">
                📷 {L.addPhoto}
                <input
                  type="file" accept="image/*" capture="environment" hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try { setPhoto(await compressPhoto(file)); }
                    catch { props.onError(L.copyFailed); }
                  }}
                />
              </label>
            )}
          </div>
        )}

        <button type="submit" className={`save-btn ${props.tab}`}>
          {L.save}
        </button>
      </form>
    </>
  );
}

function ReportPage(props: {
  lang: Lang;
  sums: {
    todayIn: number; todayOut: number; yesterdayIn: number; yesterdayOut: number;
    monthIn: number; monthOut: number; totalIn: number; totalOut: number;
    todayDaily: number; yesterdayDaily: number; monthDaily: number;
  };
  balance: number;
  stockNow: { bags: number; kg: number };
  stockByType: { type: string; bags: number; kg: number }[];
  lorryTrips: LorryTrip[];
  entries: Entry[];
  dailyExpenses: DailyExpense[];
  monthPrefix: string;
  onToast: (msg: string) => void;
  store: Store;
  onSaveSeasons: (seasons: SeasonDef[]) => void;
}) {
  const L = t[props.lang];
  const { sums, balance, stockNow } = props;
  const [filter, setFilter] = useState<'today' | 'week' | 'month'>('month');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [printMode, setPrintMode] = useState<'month' | 'year'>('month');
  const today = todayStr();
  const rangeStart = filter === 'today' ? today : filter === 'week' ? addDays(today, -6) : `${props.monthPrefix}-01`;
  const inRange = (date: string) => date >= rangeStart && date <= today;
  const filteredIn = props.entries.filter((e) => e.type === 'in' && inRange(e.date)).reduce((a, e) => a + e.amount, 0);
  const filteredOut = props.entries.filter((e) => e.type === 'out' && inRange(e.date)).reduce((a, e) => a + e.amount, 0);
  const filteredDaily = props.dailyExpenses.filter((e) => inRange(e.date)).reduce((a, e) => a + e.amount, 0);

  /* Year-wise report: every year present in any data, however old */
  const reportYears = useMemo(() => {
    const years = new Set<number>([new Date().getFullYear()]);
    const add = (date: string) => { if (/^\d{4}-/.test(date)) years.add(Number(date.slice(0, 4))); };
    props.entries.forEach((e) => add(e.date));
    props.dailyExpenses.forEach((e) => add(e.date));
    props.store.stock.forEach((e) => add(e.date));
    return [...years].sort((a, b) => b - a);
  }, [props.entries, props.dailyExpenses, props.store.stock]);
  const year = reportYears.includes(selectedYear) ? selectedYear : reportYears[0];
  const inYear = (date: string) => date.startsWith(`${year}-`);
  const yearEntries = props.entries.filter((e) => inYear(e.date));
  const yearDailyList = props.dailyExpenses.filter((e) => inYear(e.date));
  const yearStockList = props.store.stock.filter((e) => inYear(e.date));
  const yearIn = yearEntries.filter((e) => e.type === 'in').reduce((a, e) => a + e.amount, 0);
  const yearOut = yearEntries.filter((e) => e.type === 'out').reduce((a, e) => a + e.amount, 0);
  const yearDaily = yearDailyList.reduce((a, e) => a + e.amount, 0);
  const yearProfit = profitFor(props.entries, inYear);
  const yearStockInBags = yearStockList.filter((e) => e.dir === 'in').reduce((a, e) => a + e.bags, 0);
  const yearStockOutBags = yearStockList.filter((e) => e.dir === 'out').reduce((a, e) => a + e.bags, 0);
  const yearStockInKg = yearStockList.filter((e) => e.dir === 'in').reduce((a, e) => a + e.kg, 0);
  const yearStockOutKg = yearStockList.filter((e) => e.dir === 'out').reduce((a, e) => a + e.kg, 0);
  const stockYearEnd = props.store.stock
    .filter((e) => e.date <= `${year}-12-31`)
    .reduce((acc, e) => {
      const sign = e.dir === 'in' ? 1 : -1;
      return { bags: acc.bags + sign * e.bags, kg: acc.kg + sign * e.kg };
    }, { bags: 0, kg: 0 });
  const yearMonths = Array.from({ length: 12 }, (_, m) => {
    const prefix = `${year}-${String(m + 1).padStart(2, '0')}`;
    const inMonth = (date: string) => date.startsWith(prefix);
    const mIn = props.entries.filter((e) => e.type === 'in' && inMonth(e.date)).reduce((a, e) => a + e.amount, 0);
    const mOut = props.entries.filter((e) => e.type === 'out' && inMonth(e.date)).reduce((a, e) => a + e.amount, 0);
    const mDaily = props.dailyExpenses.filter((e) => inMonth(e.date)).reduce((a, e) => a + e.amount, 0);
    const mProfit = profitFor(props.entries, inMonth).profit;
    const mStockIn = props.store.stock.filter((e) => e.dir === 'in' && inMonth(e.date)).reduce((a, e) => a + e.bags, 0);
    const mStockOut = props.store.stock.filter((e) => e.dir === 'out' && inMonth(e.date)).reduce((a, e) => a + e.bags, 0);
    return {
      prefix,
      label: new Date(year, m, 1).toLocaleDateString(props.lang === 'ta' ? 'ta-IN' : 'en-IN', { month: 'short' }),
      inAmt: mIn, outAmt: mOut, net: mIn - mOut, daily: mDaily, profit: mProfit,
      stockIn: mStockIn, stockOut: mStockOut,
    };
  });
  const printReport = (mode: 'month' | 'year') => {
    setPrintMode(mode);
    window.setTimeout(() => window.print(), 60);
  };

  const dailyByCategory = useMemo(() => {
    const map = new Map<DailyCategory, number>();
    for (const e of props.dailyExpenses) {
      if (!e.date.startsWith(props.monthPrefix)) continue;
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [props.dailyExpenses, props.monthPrefix]);

  const last7 = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(todayStr(), i - 6);
      const total = props.dailyExpenses.filter((e) => e.date === date).reduce((a, e) => a + e.amount, 0);
      const d = new Date(date + 'T00:00:00');
      return {
        date,
        total,
        label: d.toLocaleDateString(props.lang === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'short' }),
        day: d.getDate(),
      };
    });
  }, [props.dailyExpenses, props.lang]);
  const last7Max = Math.max(1, ...last7.map((d) => d.total));
  const dailyCatMax = Math.max(1, ...dailyByCategory.map(([, amt]) => amt));

  const byCategory = useMemo(() => {
    const map = new Map<OutCategory, number>();
    for (const e of props.entries) {
      if (e.type !== 'out' || !e.date.startsWith(props.monthPrefix)) continue;
      const c = (e.category as OutCategory) in L.categoriesOut ? (e.category as OutCategory) : 'other';
      map.set(c, (map.get(c) ?? 0) + e.amount);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [props.entries, props.monthPrefix, L]);

  const reportText = [
    `🌾 ${L.reportTitle} — ${fmtDate(todayStr(), props.lang)}`,
    `${L.dailySummary}:`,
    `⬇ ${L.inWord}: ${fmt(sums.todayIn)}`,
    `⬆ ${L.outWord}: ${fmt(sums.todayOut)}`,
    `${L.monthlySummary}:`,
    `⬇ ${L.inWord}: ${fmt(sums.monthIn)}`,
    `⬆ ${L.outWord}: ${fmt(sums.monthOut)}`,
    `${L.balance}: ${fmt(balance)}`,
    `🧾 ${L.todayDaily}: ${fmt(sums.todayDaily)}`,
    `🧾 ${L.monthDaily}: ${fmt(sums.monthDaily)}`,
    `${L.currentStock}: ${stockNow.bags} ${L.bags}${stockNow.kg ? ` (${stockNow.kg} ${L.kg})` : ''}`,
    ...(props.stockByType.length
      ? [
          `${L.stockByType}:`,
          ...props.stockByType.map(
            (r) =>
              `🌾 ${r.type ? paddyTypeLabel(r.type, props.lang) : L.typeNotNoted}: ${r.bags} ${L.bags}${r.kg ? ` (${r.kg} ${L.kg})` : ''}`,
          ),
        ]
      : []),
    ...(props.lorryTrips.length
      ? [
          `${L.recentLorry}:`,
          ...props.lorryTrips.slice(0, 5).map((trip) => {
            const parts = [
              `🚛 ${fmtDate(trip.date, props.lang)}`,
              trip.lorry.number,
              trip.lorry.from || trip.lorry.to ? `${trip.lorry.from || '—'} → ${trip.lorry.to || '—'}` : '',
              trip.bags ? `${trip.bags} ${L.bags}${trip.kg ? ` (${trip.kg} ${L.kg})` : ''}` : '',
              trip.paddyType ? paddyTypeLabel(trip.paddyType, props.lang) : '',
              trip.lorry.driver,
              trip.lorry.charge ? `${L.chargeWord}: ${fmt(trip.lorry.charge)}` : '',
            ].filter(Boolean);
            return parts.join(' · ');
          }),
        ]
      : []),
  ].join('\n');

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      props.onToast(L.copied);
    } catch {
      props.onToast(L.copyFailed);
    }
  };

  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify(props.store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nel-kanakku-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const block = (title: string, inAmt: number, outAmt: number) => (
    <Fold id={`report-block-${title}`} lang={props.lang} className="report-card" defaultOpen={false} title={title} summary={`⬇ ${fmt(inAmt)} · ⬆ ${fmt(outAmt)} · ${fmt(inAmt - outAmt)}`}>
      <div className="report-row in"><span>⬇ {L.inWord}</span><strong>{fmt(inAmt)}</strong></div>
      <div className="report-row out"><span>⬆ {L.outWord}</span><strong>{fmt(outAmt)}</strong></div>
      <div className="report-row net"><span>{L.netPending}</span><strong>{fmt(inAmt - outAmt)}</strong></div>
    </Fold>
  );

  return (
    <>
      <div className="chip-row filter-row">
        {(['today', 'week', 'month'] as const).map((f) => (
          <button
            key={f}
            type="button"
            className={filter === f ? 'chip active' : 'chip'}
            onClick={() => setFilter(f)}
          >
            {f === 'today' ? L.filterToday : f === 'week' ? L.filterWeek : L.filterMonth}
          </button>
        ))}
      </div>

      <Fold id="report-filtered" lang={props.lang} className="report-card" title={L.filteredSummary} summary={`⬇ ${fmt(filteredIn)} · ⬆ ${fmt(filteredOut)}`}>
        <div className="report-subtitle-label">{L.businessMoney}</div>
        <div className="report-row in"><span>⬇ {L.inWord}</span><strong>{fmt(filteredIn)}</strong></div>
        <div className="report-row out"><span>⬆ {L.outWord}</span><strong>{fmt(filteredOut)}</strong></div>
        <div className="report-row net"><span>{L.netPending}</span><strong>{fmt(filteredIn - filteredOut)}</strong></div>
        <div className="report-subtitle-label">🧾 {L.personalDaily}</div>
        <div className="report-row daily"><span>{L.dailyExpense}</span><strong>{fmt(filteredDaily)}</strong></div>
      </Fold>


      <Fold id="report-year" lang={props.lang} className="report-card year-card" defaultOpen={false} title={L.yearReport} summary={`${year} · ⬇ ${fmt(yearIn)} · ⬆ ${fmt(yearOut)} · ${yearProfit.profit >= 0 ? L.profit : L.loss}: ${fmt(Math.abs(yearProfit.profit))}`}>
        <label className="year-select-label">
          {L.selectYear}
          <select value={year} onChange={(e) => setSelectedYear(Number(e.target.value))} aria-label={L.selectYear}>
            {reportYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </label>
        {yearEntries.length + yearDailyList.length + yearStockList.length === 0 ? (
          <p className="hint">{L.noYearData}</p>
        ) : (
          <>
            <div className="report-row in"><span>⬇ {L.inWord}</span><strong>{fmt(yearIn)}</strong></div>
            <div className="report-row out"><span>⬆ {L.outWord}</span><strong>{fmt(yearOut)}</strong></div>
            <div className="report-row net"><span>{L.netPending}</span><strong>{fmt(yearIn - yearOut)}</strong></div>
            <div className={`report-row net profit-result ${yearProfit.profit >= 0 ? 'gain' : 'loss'}`}>
              <span>{yearProfit.profit >= 0 ? `✅ ${L.profit}` : `🔴 ${L.loss}`}</span>
              <strong>{fmt(Math.abs(yearProfit.profit))}</strong>
            </div>
            <div className="report-row daily"><span>🧾 {L.yearDaily}</span><strong>{fmt(yearDaily)}</strong></div>
            <div className="report-row in"><span>🌾 {L.stockInYear}</span><strong>{yearStockInBags} {L.bags}{yearStockInKg ? ` · ${yearStockInKg} ${L.kg}` : ''}</strong></div>
            <div className="report-row out"><span>🌾 {L.stockOutYear}</span><strong>{yearStockOutBags} {L.bags}{yearStockOutKg ? ` · ${yearStockOutKg} ${L.kg}` : ''}</strong></div>
            <div className="report-row net"><span>{L.stockYearEnd}</span><strong>{stockYearEnd.bags} {L.bags}{stockYearEnd.kg ? ` · ${stockYearEnd.kg} ${L.kg}` : ''}</strong></div>
            <h2 className="report-subtitle">{L.monthBreakdown} — {year}</h2>
            <div className="year-table-wrap">
              <table className="year-table">
                <thead>
                  <tr>
                    <th>{L.monthWord}</th><th>⬇ {L.inWord}</th><th>⬆ {L.outWord}</th>
                    <th>{L.netPending}</th><th>🧾 {L.dailyExpense}</th>
                    <th>{L.profit} / {L.loss}</th><th>🌾 {L.bags}</th>
                  </tr>
                </thead>
                <tbody>
                  {yearMonths.map((m) => (
                    <tr key={m.prefix}>
                      <td>{m.label}</td>
                      <td>{fmt(m.inAmt)}</td>
                      <td>{fmt(m.outAmt)}</td>
                      <td>{fmt(m.net)}</td>
                      <td>{fmt(m.daily)}</td>
                      <td>{m.profit >= 0 ? '' : '− '}{fmt(Math.abs(m.profit))}</td>
                      <td>+{m.stockIn} / −{m.stockOut}</td>
                    </tr>
                  ))}
                  <tr className="year-total-row">
                    <td>{year}</td>
                    <td>{fmt(yearIn)}</td>
                    <td>{fmt(yearOut)}</td>
                    <td>{fmt(yearIn - yearOut)}</td>
                    <td>{fmt(yearDaily)}</td>
                    <td>{yearProfit.profit >= 0 ? '' : '− '}{fmt(Math.abs(yearProfit.profit))}</td>
                    <td>+{yearStockInBags} / −{yearStockOutBags}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
        <button type="button" className="big-btn print-btn" onClick={() => printReport('year')}>
          {L.printYearReport}
        </button>
      </Fold>

      <Fold id="report-season" lang={props.lang} className="report-card" defaultOpen={false}
        title={props.lang === 'ta' ? '🌾 பருவ அறிக்கை (சம்பா / குறுவை / நவரை)' : '🌾 Season report (Samba / Kuruvai / Navarai)'}
        summary={props.lang === 'ta' ? 'பருவ வாரியாக லாபம்' : 'Profit by season'}>
        <SeasonReportSection
          lang={props.lang}
          entries={props.entries}
          stock={props.store.stock}
          seasons={props.store.seasons}
          onSaveSeasons={(seasons) => props.onSaveSeasons(seasons)}
          onToast={props.onToast}
        />
      </Fold>

      <Fold id="report-last7" lang={props.lang} className="report-card" defaultOpen={false} title={`🧾 ${L.last7Days}`} summary={fmt(last7.reduce((a, d) => a + d.total, 0))}>
        <div className="bar-chart" role="img" aria-label={L.last7Days}>
          {last7.map((d, i) => (
            <div key={d.date} className="bar-col">
              <div className="bar-amount">{d.total ? fmt(d.total) : ''}</div>
              <div className="bar-track">
                <div className="bar-fill" style={{ animationDelay: `${i * 0.07}s`, height: `${Math.max(d.total ? 8 : 0, (d.total / last7Max) * 100)}%` }} />
              </div>
              <div className="bar-label">{d.label}</div>
              <div className="bar-day">{d.day}</div>
            </div>
          ))}
        </div>
      </Fold>

      {dailyByCategory.length > 0 && (
        <Fold id="report-daily-cat" lang={props.lang} className="report-card" defaultOpen={false} title={`🧾 ${L.dailyByCategory}`} summary={fmt(sums.monthDaily)}>
          {dailyByCategory.map(([c, amt], i) => (
            <div key={c} className="cat-bar-row">
              <div className="cat-bar-head">
                <span>{L.categoriesDaily[c]}</span>
                <strong>{fmt(amt)}</strong>
              </div>
              <div className="cat-bar-track">
                <div className="cat-bar-fill" style={{ animationDelay: `${i * 0.08}s`, width: `${Math.max(4, (amt / dailyCatMax) * 100)}%` }} />
              </div>
            </div>
          ))}
        </Fold>
      )}

      {(() => {
        const pm = profitFor(props.entries, (d) => d.startsWith(props.monthPrefix));
        const pa = profitFor(props.entries, () => true);
        const profitBlock = (title: string, r: ProfitRow) => (
          <Fold id={`report-profit-${title}`} lang={props.lang} className="report-card profit-card" defaultOpen={false} title={`${L.profitTitle} — ${title}`} summary={`${r.profit >= 0 ? L.profit : L.loss}: ${fmt(Math.abs(r.profit))}`}>
            <div className="report-row in"><span>{L.saleIncome}</span><strong>{fmt(r.sale)}</strong></div>
            <div className="report-row out"><span>{L.paddyCost}</span><strong>− {fmt(r.paddy)}</strong></div>
            <div className="report-row out"><span>{L.transportCost}</span><strong>− {fmt(r.transport)}</strong></div>
            <div className="report-row out"><span>{L.labourCost}</span><strong>− {fmt(r.labour)}</strong></div>
            <div className="report-row out"><span>{L.millCost}</span><strong>− {fmt(r.mill)}</strong></div>
            <div className={`report-row net profit-result ${r.profit >= 0 ? 'gain' : 'loss'}`}>
              <span>{r.profit >= 0 ? `✅ ${L.profit}` : `🔴 ${L.loss}`}</span>
              <strong>{fmt(Math.abs(r.profit))}</strong>
            </div>
          </Fold>
        );
        return <>{profitBlock(L.monthlySummary, pm)}{profitBlock(L.allTime, pa)}</>;
      })()}

      {block(L.dailySummary, sums.todayIn, sums.todayOut)}
      {block(L.monthlySummary, sums.monthIn, sums.monthOut)}
      {block(L.allTime, sums.totalIn, sums.totalOut)}

      <Fold id="report-stock" lang={props.lang} className="report-card" defaultOpen={false} title={`🌾 ${L.stock}`} summary={`${stockNow.bags} ${L.bags}${stockNow.kg ? ` · ${stockNow.kg} ${L.kg}` : ''}`}>
        <div className="report-row net">
          <span>{L.currentStock}</span>
          <strong>
            {stockNow.bags} {L.bags}
            {stockNow.kg ? ` · ${stockNow.kg} ${L.kg}` : ''}
          </strong>
        </div>
        {props.stockByType.length > 0 && (
          <>
            <h2 className="report-subtitle">{L.stockByType}</h2>
            {props.stockByType.map((r) => (
              <div key={r.type || 'none'} className="report-row">
                <span>🌾 {r.type ? paddyTypeLabel(r.type, props.lang) : L.typeNotNoted}</span>
                <strong>
                  {r.bags} {L.bags}
                  {r.kg ? ` · ${r.kg} ${L.kg}` : ''}
                </strong>
              </div>
            ))}
          </>
        )}
      </Fold>

      <Fold id="report-lorry" lang={props.lang} className="report-card" defaultOpen={false} title={L.lorryTrips} summary={String(props.lorryTrips.length)}>
        {props.lorryTrips.length === 0 ? (
          <div className="empty"><EmptyArt /><p>{L.noLorry}</p></div>
        ) : (
          <ul className="entry-list">
            {props.lorryTrips.map((trip) => (
              <li key={trip.id} className="lorry-card flat">
                <div className="lorry-head">
                  <span className="lorry-head-main"><LorryIcon />{trip.lorry.number || L.lorryTrips}</span>
                  <span className="lorry-date">{fmtDate(trip.date, props.lang)}</span>
                </div>
                <div className="lorry-meta">
                  {trip.lorry.from || trip.lorry.to ? (
                    <div>{trip.lorry.from || '—'} → {trip.lorry.to || '—'}</div>
                  ) : null}
                  {trip.bags ? (
                    <div>
                      {trip.dir === 'out' ? '⬆' : '⬇'} {trip.bags} {L.bags}
                      {trip.kg ? ` · ${trip.kg} ${L.kg}` : ''}
                      {trip.paddyType ? ` · 🌾 ${paddyTypeLabel(trip.paddyType, props.lang)}` : ''}
                    </div>
                  ) : trip.paddyType ? (
                    <div>🌾 {paddyTypeLabel(trip.paddyType, props.lang)}</div>
                  ) : null}
                  {trip.lorry.driver ? <div>👤 {trip.lorry.driver}</div> : null}
                  {trip.lorry.charge ? <div>{L.chargeWord}: {fmt(trip.lorry.charge)}</div> : null}
                </div>
                {trip.lorry.phone ? (
                  <a className="call-btn" href={`tel:${trip.lorry.phone.replace(/[^0-9+]/g, '')}`}>
                    {L.callDriver} · {trip.lorry.phone}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Fold>

      {byCategory.length > 0 && (
        <Fold id="report-expense-cat" lang={props.lang} className="report-card" defaultOpen={false} title={L.expenseByCategory} summary={fmt(byCategory.reduce((a, [, amt]) => a + amt, 0))}>
          {byCategory.map(([c, amt]) => (
            <div key={c} className="report-row out">
              <span>{L.categoriesOut[c]}</span>
              <strong>{fmt(amt)}</strong>
            </div>
          ))}
        </Fold>
      )}

      <button type="button" className="big-btn print-btn" onClick={() => printReport('month')}>
        {L.printReport}
      </button>
      <button type="button" className="big-btn whatsapp" onClick={copyReport}>
        📋 {L.copyWhatsApp}
      </button>
      <button type="button" className="big-btn backup-btn" onClick={downloadBackup}>
        ⬇ {L.backup}
      </button>

      <div className="print-sheet" aria-hidden="true">
        <h1>S.P.S — {L.subtitle}</h1>
        <p>{L.headerLeadership}</p>
        <p>{L.founderRole}: {L.founderName} · {L.mdRole}: {L.mdName}</p>
        <h2>{printMode === 'year' ? `${L.yearReport} — ${year}` : `${L.monthlySummary} — ${fmtDate(`${props.monthPrefix}-01`, props.lang)}`}</h2>
        <table>
          <tbody>
            <tr><td>{L.inWord}</td><td>{fmt(printMode === 'year' ? yearIn : sums.monthIn)}</td></tr>
            <tr><td>{L.outWord}</td><td>{fmt(printMode === 'year' ? yearOut : sums.monthOut)}</td></tr>
            <tr><td>{L.balance}</td><td>{fmt(balance)}</td></tr>
            <tr><td>{printMode === 'year' ? L.yearDaily : L.monthDaily}</td><td>{fmt(printMode === 'year' ? yearDaily : sums.monthDaily)}</td></tr>
            <tr><td>{printMode === 'year' ? L.stockYearEnd : L.currentStock}</td><td>{printMode === 'year' ? `${stockYearEnd.bags} ${L.bags}${stockYearEnd.kg ? ` (${stockYearEnd.kg} ${L.kg})` : ''}` : `${stockNow.bags} ${L.bags}${stockNow.kg ? ` (${stockNow.kg} ${L.kg})` : ''}`}</td></tr>
            {(() => {
              const pm = printMode === 'year' ? yearProfit : profitFor(props.entries, (d) => d.startsWith(props.monthPrefix));
              return (
                <>
                  <tr><td>{L.saleIncome}</td><td>{fmt(pm.sale)}</td></tr>
                  <tr><td>{pm.profit >= 0 ? L.profit : L.loss}</td><td>{fmt(Math.abs(pm.profit))}</td></tr>
                </>
              );
            })()}
          </tbody>
        </table>
        {printMode === 'year' && (
          <>
            <h2>{L.monthBreakdown} — {year}</h2>
            <table>
              <thead><tr><th>{L.monthWord}</th><th>{L.inWord}</th><th>{L.outWord}</th><th>{L.netPending}</th><th>{L.dailyExpense}</th><th>{L.profit} / {L.loss}</th><th>{L.bags}</th></tr></thead>
              <tbody>
                {yearMonths.map((m) => (
                  <tr key={m.prefix}><td>{m.label}</td><td>{fmt(m.inAmt)}</td><td>{fmt(m.outAmt)}</td><td>{fmt(m.net)}</td><td>{fmt(m.daily)}</td><td>{m.profit >= 0 ? '' : '− '}{fmt(Math.abs(m.profit))}</td><td>+{m.stockIn} / −{m.stockOut}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <h2>{printMode === 'year' ? L.yearEntries : L.monthEntries}</h2>
        <table>
          <thead>
            <tr><th>{L.date}</th><th>{L.personName}</th><th>{L.category}</th><th>{L.amount}</th></tr>
          </thead>
          <tbody>
            {props.entries
              .filter((e) => printMode === 'year' ? inYear(e.date) : e.date.startsWith(props.monthPrefix))
              .sort((a, b) => (a.date < b.date ? -1 : 1))
              .map((e) => (
                <tr key={e.id}>
                  <td>{fmtDate(e.date, props.lang)}</td>
                  <td>{e.person}{e.note ? ` — ${e.note}` : ''}</td>
                  <td>{e.type === 'in' ? L.received : L.sent}</td>
                  <td>{e.type === 'in' ? '+' : '−'} {fmt(e.amount)}</td>
                </tr>
              ))}
            {props.dailyExpenses
              .filter((e) => printMode === 'year' ? inYear(e.date) : e.date.startsWith(props.monthPrefix))
              .sort((a, b) => (a.date < b.date ? -1 : 1))
              .map((e) => (
                <tr key={e.id}>
                  <td>{fmtDate(e.date, props.lang)}</td>
                  <td>{L.categoriesDaily[e.category]}{e.note ? ` — ${e.note}` : ''}</td>
                  <td>{L.dailyExpense}</td>
                  <td>− {fmt(e.amount)}</td>
                </tr>
              ))}
            {printMode === 'year' && yearStockList
              .slice()
              .sort((a, b) => (a.date < b.date ? -1 : 1))
              .map((e) => (
                <tr key={e.id}>
                  <td>{fmtDate(e.date, props.lang)}</td>
                  <td>{e.person || '—'}{e.paddyType ? ` · ${paddyTypeLabel(e.paddyType, props.lang)}` : ''}{e.note ? ` — ${e.note}` : ''}</td>
                  <td>{e.dir === 'in' ? L.bagsIn : L.bagsOut}</td>
                  <td>{e.dir === 'in' ? '+' : '−'} {e.bags} {L.bags}{e.kg ? ` (${e.kg} ${L.kg})` : ''}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
