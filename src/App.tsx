import { useEffect, useMemo, useState } from 'react';

type Lang = 'ta' | 'en';
type Page = 'home' | 'add' | 'people' | 'report';
type EntryType = 'in' | 'out';
type Mode = 'cash' | 'upi' | 'bank';
type OutCategory = 'paddy' | 'transport' | 'labour' | 'mill' | 'other';
type InCategory = 'sale' | 'advance' | 'other';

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
  lang: Lang;
}

const STORAGE_KEY = 'nel-kanakku-v1';

const t = {
  ta: {
    appName: 'நெல் கணக்கு',
    subtitle: 'Nel Kanakku · Paddy Trade Ledger',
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
      other: 'மற்றவை',
    } as Record<InCategory, string>,
    reportTitle: 'நெல் கணக்கு அறிக்கை',
    inWord: 'வந்த பணம்',
    outWord: 'செலவு / அனுப்பியது',
  },
  en: {
    appName: 'Nel Kanakku',
    subtitle: 'நெல் கணக்கு · Paddy Trade Ledger',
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
      other: 'Other',
    } as Record<InCategory, string>,
    reportTitle: 'Nel Kanakku Report',
    inWord: 'Money in',
    outWord: 'Money out',
  },
} as const;

function todayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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
        lang: parsed.lang === 'en' ? 'en' : 'ta',
      };
    }
  } catch {
    // corrupted storage -> start fresh
  }
  return { entries: [], stock: [], lang: 'ta' };
}

function PaddyArt() {
  const stalks = [0, 1, 2, 3, 4];
  return (
    <svg className="paddy-art" viewBox="0 0 200 90" aria-hidden="true" focusable="false">
      <ellipse cx="100" cy="86" rx="96" ry="8" fill="#123d1d" opacity="0.55" />
      {stalks.map((i) => {
        const x = 34 + i * 33;
        const lean = (i - 2) * 7;
        return (
          <g key={i} transform={`rotate(${lean} ${x} 86)`}>
            <path d={`M${x} 86 C ${x - 3} 58, ${x + 3} 34, ${x} 12`} stroke="#d9a441" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            {[18, 30, 42, 54].map((y, j) => (
              <g key={y}>
                <ellipse cx={x - 8} cy={y} rx="8" ry="4" fill={j % 2 ? '#e8b84b' : '#f2cd72'} transform={`rotate(-38 ${x - 8} ${y})`} />
                <ellipse cx={x + 8} cy={y + 5} rx="8" ry="4" fill={j % 2 ? '#f2cd72' : '#e8b84b'} transform={`rotate(38 ${x + 8} ${y + 5})`} />
              </g>
            ))}
            <path d={`M${x} 86 C ${x - 16} 72, ${x - 22} 58, ${x - 24} 44`} stroke="#4c9a52" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d={`M${x} 86 C ${x + 16} 72, ${x + 22} 58, ${x + 24} 44`} stroke="#3d8a44" strokeWidth="4" fill="none" strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
}

export default function App() {
  const [store, setStore] = useState<Store>(loadStore);
  const [page, setPage] = useState<Page>('home');
  const [addTab, setAddTab] = useState<'in' | 'out' | 'stock'>('in');
  const [openPerson, setOpenPerson] = useState<string | null>(null);
  const [toast, setToast] = useState('');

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

  const today = todayStr();
  const monthPrefix = today.slice(0, 7);

  const sums = useMemo(() => {
    const sum = (list: Entry[]) => list.reduce((a, e) => a + e.amount, 0);
    const ins = store.entries.filter((e) => e.type === 'in');
    const outs = store.entries.filter((e) => e.type === 'out');
    return {
      todayIn: sum(ins.filter((e) => e.date === today)),
      todayOut: sum(outs.filter((e) => e.date === today)),
      monthIn: sum(ins.filter((e) => e.date.startsWith(monthPrefix))),
      monthOut: sum(outs.filter((e) => e.date.startsWith(monthPrefix))),
      totalIn: sum(ins),
      totalOut: sum(outs),
    };
  }, [store.entries, today, monthPrefix]);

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
        <span>🚛 {trip.lorry.number || L.lorryTrips}</span>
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

  return (
    <div className="app">
      <header className="header">
        <div className="header-text">
          <h1>{L.appName}</h1>
          <p>{L.subtitle}</p>
        </div>
        <PaddyArt />
        <button
          type="button"
          className="lang-btn"
          onClick={() => setStore((s) => ({ ...s, lang: s.lang === 'ta' ? 'en' : 'ta' }))}
          aria-label="Language / மொழி"
        >
          {lang === 'ta' ? 'English' : 'தமிழ்'}
        </button>
      </header>

      <main className="main">
        {page === 'home' && (
          <>
            <section className="balance-card">
              <div className="balance-label">{L.balance}</div>
              <div className="balance-value">{fmt(balance)}</div>
            </section>

            <section className="grid2">
              <div className="stat in">
                <div className="stat-label">⬇ {L.todayIn}</div>
                <div className="stat-value">{fmt(sums.todayIn)}</div>
              </div>
              <div className="stat out">
                <div className="stat-label">⬆ {L.todayOut}</div>
                <div className="stat-value">{fmt(sums.todayOut)}</div>
              </div>
              <div className="stat in">
                <div className="stat-label">{L.monthIn}</div>
                <div className="stat-value">{fmt(sums.monthIn)}</div>
              </div>
              <div className="stat out">
                <div className="stat-label">{L.monthOut}</div>
                <div className="stat-value">{fmt(sums.monthOut)}</div>
              </div>
            </section>

            <section className="stock-card">
              <div className="stock-title">🌾 {L.currentStock}</div>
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
            </section>

            <div className="quick-add">
              <button type="button" className="big-btn in" onClick={() => { setAddTab('in'); setPage('add'); }}>
                ＋ {L.moneyIn}
              </button>
              <button type="button" className="big-btn out" onClick={() => { setAddTab('out'); setPage('add'); }}>
                ＋ {L.moneyOut}
              </button>
            </div>

            <h2 className="section-title">{L.recent}</h2>
            {sortedEntries.length === 0 ? (
              <p className="empty">{L.noEntries}</p>
            ) : (
              <ul className="entry-list">{sortedEntries.slice(0, 15).map(entryRow)}</ul>
            )}

            {sortedStock.length > 0 && (
              <>
                <h2 className="section-title">{L.recentStock}</h2>
                <ul className="entry-list">{sortedStock.slice(0, 8).map(stockRow)}</ul>
              </>
            )}

            {lorryTrips.length > 0 && (
              <>
                <h2 className="section-title">{L.recentLorry}</h2>
                <ul className="entry-list">{lorryTrips.slice(0, 3).map(lorryTripRow)}</ul>
              </>
            )}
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
            <p className="hint">{L.tapPerson}</p>
            {people.length === 0 ? (
              <p className="empty">{L.noPeople}</p>
            ) : (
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
                          {net > 0 ? L.netReceivedMore : net < 0 ? L.netSentMore : L.netEqual}
                        </span>
                      </div>
                      {open && <ul className="entry-list inner">{p.entries.map(entryRow)}</ul>}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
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
            monthPrefix={monthPrefix}
            onToast={setToast}
            store={store}
          />
        )}
      </main>

      {toast && <div className="toast" role="status">{toast}</div>}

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

function AddPage(props: {
  lang: Lang;
  tab: 'in' | 'out' | 'stock';
  setTab: (tab: 'in' | 'out' | 'stock') => void;
  peopleNames: string[];
  onSaveEntry: (e: Entry) => void;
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
        <input value={customType} onChange={(e) => setCustomType(e.target.value)} placeholder={L.paddyType} autoComplete="off" />
      </label>
    </>
  );

  const lorryFields = (
    <fieldset className="lorry-fieldset">
      <legend>{L.lorryDetails}</legend>
      <label>
        {L.lorryNumber}
        <input value={lorryNumber} onChange={(e) => setLorryNumber(e.target.value)} placeholder={L.lorryNumberPlaceholder} autoComplete="off" />
      </label>
      <label>
        {L.driverName}
        <input value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder={L.driverName} autoComplete="off" />
      </label>
      <label>
        {L.driverPhone}
        <input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value.replace(/[^0-9+ ]/g, ''))} inputMode="tel" placeholder="98XXXXXXXX" autoComplete="off" />
      </label>
      <label>
        {L.fromPlace}
        <input value={fromPlace} onChange={(e) => setFromPlace(e.target.value)} placeholder={L.fromPlace} autoComplete="off" />
      </label>
      <label>
        {L.toPlace}
        <input value={toPlace} onChange={(e) => setToPlace(e.target.value)} placeholder={L.toPlace} autoComplete="off" />
      </label>
      <label>
        {L.lorryCharge}
        <input value={lorryCharge} onChange={(e) => setLorryCharge(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" />
      </label>
    </fieldset>
  );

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
      </div>

      <form
        className="form"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (props.tab === 'stock') saveStock();
          else saveMoney();
        }}
      >
        {props.tab !== 'stock' ? (
          <>
            <label>
              {props.tab === 'in' ? L.fromWhom : L.toWhom}
              <input
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                placeholder={L.personName}
                list="people-names"
                autoComplete="off"
              />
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
              />
            </label>

            <div className="field-label">{L.category}</div>
            <div className="chip-row">
              {props.tab === 'in'
                ? (Object.keys(L.categoriesIn) as InCategory[]).map((c) => (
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
              <input value={bags} onChange={(e) => setBags(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" />
            </label>
            <label>
              {L.kgCount}
              <input value={kg} onChange={(e) => setKg(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0" />
            </label>
            {paddyTypeField}
            <label>
              {L.stockPerson}
              <input value={person} onChange={(e) => setPerson(e.target.value)} placeholder={L.personName} list="people-names" autoComplete="off" />
              <datalist id="people-names">
                {props.peopleNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </label>
            {lorryFields}
          </>
        )}

        <label>
          {L.date}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        <label>
          {L.note}
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={L.notePlaceholder} />
        </label>

        <button type="submit" className={`save-btn ${props.tab}`}>
          {L.save}
        </button>
      </form>
    </>
  );
}

function ReportPage(props: {
  lang: Lang;
  sums: { todayIn: number; todayOut: number; monthIn: number; monthOut: number; totalIn: number; totalOut: number };
  balance: number;
  stockNow: { bags: number; kg: number };
  stockByType: { type: string; bags: number; kg: number }[];
  lorryTrips: LorryTrip[];
  entries: Entry[];
  monthPrefix: string;
  onToast: (msg: string) => void;
  store: Store;
}) {
  const L = t[props.lang];
  const { sums, balance, stockNow } = props;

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
    <section className="report-card">
      <h2>{title}</h2>
      <div className="report-row in"><span>⬇ {L.inWord}</span><strong>{fmt(inAmt)}</strong></div>
      <div className="report-row out"><span>⬆ {L.outWord}</span><strong>{fmt(outAmt)}</strong></div>
      <div className="report-row net"><span>{L.netPending}</span><strong>{fmt(inAmt - outAmt)}</strong></div>
    </section>
  );

  return (
    <>
      {block(L.dailySummary, sums.todayIn, sums.todayOut)}
      {block(L.monthlySummary, sums.monthIn, sums.monthOut)}
      {block(L.allTime, sums.totalIn, sums.totalOut)}

      <section className="report-card">
        <h2>🌾 {L.stock}</h2>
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
      </section>

      <section className="report-card">
        <h2>{L.lorryTrips}</h2>
        {props.lorryTrips.length === 0 ? (
          <p className="empty">{L.noLorry}</p>
        ) : (
          <ul className="entry-list">
            {props.lorryTrips.map((trip) => (
              <li key={trip.id} className="lorry-card flat">
                <div className="lorry-head">
                  <span>🚛 {trip.lorry.number || L.lorryTrips}</span>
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
      </section>

      {byCategory.length > 0 && (
        <section className="report-card">
          <h2>{L.expenseByCategory}</h2>
          {byCategory.map(([c, amt]) => (
            <div key={c} className="report-row out">
              <span>{L.categoriesOut[c]}</span>
              <strong>{fmt(amt)}</strong>
            </div>
          ))}
        </section>
      )}

      <button type="button" className="big-btn whatsapp" onClick={copyReport}>
        📋 {L.copyWhatsApp}
      </button>
      <button type="button" className="big-btn backup-btn" onClick={downloadBackup}>
        ⬇ {L.backup}
      </button>
    </>
  );
}
