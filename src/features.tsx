import { useMemo, useState } from 'react';
import { VoiceMic } from './voice';

export type Lang = 'ta' | 'en';
export interface InvoiceItem { id: string; paddyType: string; bags: number; kg: number; rate: number }
export interface Invoice {
  id: string; number: string; date: string; buyer: string; phone: string; gstin: string;
  items: InvoiceItem[]; gstPercent: number; subtotal: number; gstAmount: number; total: number;
}
export interface SeasonDef {
  id: string; nameTa: string; nameEn: string;
  startMonth: number; startDay: number; endMonth: number; endDay: number;
}
export interface Medicine { id: string; name: string; time: string; note: string; takenDates: string[] }
export interface Appointment { id: string; title: string; date: string; time: string; place: string; note: string; done: boolean }
export interface EntryLike { type: 'in' | 'out'; amount: number; date: string; category: string }
export interface StockLike { dir: 'in' | 'out'; bags: number; kg: number; date: string }

export const DEFAULT_SEASONS: SeasonDef[] = [
  { id: 'kuruvai', nameTa: 'குறுவை', nameEn: 'Kuruvai', startMonth: 6, startDay: 1, endMonth: 9, endDay: 30 },
  { id: 'samba', nameTa: 'சம்பா', nameEn: 'Samba', startMonth: 8, startDay: 1, endMonth: 1, endDay: 31 },
  { id: 'navarai', nameTa: 'நவரை', nameEn: 'Navarai', startMonth: 12, startDay: 1, endMonth: 3, endDay: 31 },
];

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
export const fmt = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fmtDate(date: string, lang: Lang): string {
  const d = new Date(date + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
const L2 = (lang: Lang, ta: string, en: string) => (lang === 'ta' ? ta : en);

/* ---------------- PIN ---------------- */
export function hashPin(pin: string): string {
  let h1 = 0x811c9dc5; let h2 = 0x01000193;
  const s = `sps-salt::${pin}::nel`;
  for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + s.charCodeAt(i) * (i + 7), 0x85ebca6b) >>> 0;
  }
  return `v1:${h1.toString(16)}:${h2.toString(16)}`;
}

export function PinLockScreen(props: { lang: Lang; pinHash: string; onUnlock: () => void; onResetPin: () => void }) {
  const { lang } = props;
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);
  const [forgot, setForgot] = useState(false);
  const [resetText, setResetText] = useState('');
  const submit = () => {
    if (hashPin(pin) === props.pinHash) { props.onUnlock(); return; }
    setError(L2(lang, '❌ PIN தவறு. மீண்டும் முயற்சிக்கவும்.', '❌ Wrong PIN. Please try again.'));
    setShake((s) => s + 1); setPin('');
  };
  return (
    <div className="pin-screen">
      <div className={`pin-card${shake ? ' pin-shake' : ''}`} key={shake}>
        <div className="pin-logo">🌾</div>
        <h1>S.P.S</h1>
        <p>{L2(lang, 'நெல் கணக்கு · PIN போடவும்', 'Nel Kanakku · Enter your PIN')}</p>
        {!forgot ? (
          <>
            <input className="pin-input" type="password" inputMode="numeric" autoComplete="off" maxLength={4}
              value={pin} placeholder="••••" aria-label="PIN"
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} />
            {error && <p className="pin-error" role="alert">{error}</p>}
            <button type="button" className="big-btn listen-btn" onClick={submit} disabled={pin.length !== 4}>
              🔓 {L2(lang, 'திறக்கவும்', 'Unlock')}
            </button>
            <button type="button" className="pin-forgot" onClick={() => setForgot(true)}>
              {L2(lang, 'PIN மறந்துவிட்டீர்களா?', 'Forgot PIN?')}
            </button>
          </>
        ) : (
          <>
            <p className="hint">{L2(lang,
              'PIN-ஐ நீக்க RESET என்று எழுதவும். உங்கள் கணக்கு தகவல் அழியாது, PIN மட்டும் நீங்கும்.',
              'Type RESET to remove the PIN. Your account data stays; only the PIN is removed.')}</p>
            <input className="pin-input pin-reset-input" value={resetText} placeholder="RESET" aria-label="RESET"
              onChange={(e) => setResetText(e.target.value.toUpperCase())} />
            <button type="button" className="big-btn backup-btn" disabled={resetText !== 'RESET'}
              onClick={() => { props.onResetPin(); props.onUnlock(); }}>
              {L2(lang, 'PIN நீக்கி திறக்கவும்', 'Remove PIN and unlock')}
            </button>
            <button type="button" className="pin-forgot" onClick={() => setForgot(false)}>
              {L2(lang, '← PIN போடவும்', '← Enter PIN')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- Settings: PIN + Backup ---------------- */
export function SettingsSection(props: {
  lang: Lang; pinHash?: string; lastBackupAt?: string;
  onSetPin: (hash: string | null) => void;
  getBackupJson: () => string;
  onImportBackup: (data: unknown) => boolean;
  onBackupDone: () => void;
  onToast: (msg: string) => void;
}) {
  const { lang } = props;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const saved = L2(lang, 'சேமிக்கப்பட்டது ✓', 'Saved ✓');
  const daysSinceBackup = props.lastBackupAt
    ? Math.floor((Date.now() - new Date(props.lastBackupAt + 'T00:00:00').getTime()) / 86400000)
    : null;

  const setPin = () => {
    if (props.pinHash && hashPin(current) !== props.pinHash) { props.onToast(L2(lang, 'தற்போதைய PIN தவறு', 'Current PIN is wrong')); return; }
    if (!/^\d{4}$/.test(next)) { props.onToast(L2(lang, '4 இலக்க PIN போடவும்', 'Enter a 4-digit PIN')); return; }
    if (next !== confirm) { props.onToast(L2(lang, 'PIN இரண்டும் ஒன்றாக இல்லை', 'PINs do not match')); return; }
    props.onSetPin(hashPin(next)); setCurrent(''); setNext(''); setConfirm(''); props.onToast(saved);
  };
  const removePin = () => {
    if (props.pinHash && hashPin(current) !== props.pinHash) { props.onToast(L2(lang, 'தற்போதைய PIN தவறு', 'Current PIN is wrong')); return; }
    props.onSetPin(null); setCurrent(''); props.onToast(saved);
  };
  const backupFile = () => new File([props.getBackupJson()], `sps-backup-${todayStr()}.json`, { type: 'application/json' });
  const downloadBackup = () => {
    const url = URL.createObjectURL(backupFile());
    const a = document.createElement('a'); a.href = url; a.download = `sps-backup-${todayStr()}.json`; a.click();
    URL.revokeObjectURL(url); props.onBackupDone(); props.onToast(saved);
  };
  const shareBackup = async () => {
    const file = backupFile();
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try {
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'S.P.S Backup' });
        props.onBackupDone(); props.onToast(saved); return;
      }
      if (navigator.share) {
        downloadBackup();
        await navigator.share({ title: 'S.P.S Backup', text: L2(lang, 'S.P.S காப்பு கோப்பு பதிவிறக்கம் செய்யப்பட்டது. அதை WhatsApp-இல் இணைத்து அனுப்பவும்.', 'S.P.S backup file downloaded. Attach it in WhatsApp to send.') });
        return;
      }
      downloadBackup();
      window.open(`https://wa.me/?text=${encodeURIComponent(L2(lang, 'S.P.S காப்பு கோப்பை இணைத்து அனுப்புகிறேன்.', 'Sending my S.P.S backup file as attachment.'))}`, '_blank');
    } catch { /* share cancelled */ }
  };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as unknown;
      if (!window.confirm(L2(lang, 'இந்த காப்பு கோப்பை மீட்டெடுக்கவா? தற்போதைய தகவல் மாற்றப்படும்.', 'Restore this backup? Current data will be replaced.'))) return;
      props.onToast(props.onImportBackup(data) ? saved : L2(lang, 'கோப்பு சரியில்லை', 'Invalid backup file'));
    } catch { props.onToast(L2(lang, 'கோப்பு சரியில்லை', 'Invalid backup file')); }
  };

  return (
    <div className="feature-stack">
      <div className="feature-box">
        <h3>🔐 {L2(lang, 'PIN பூட்டு', 'PIN lock')}</h3>
        <p className="hint">{props.pinHash
          ? L2(lang, 'PIN அமைக்கப்பட்டுள்ளது. App திறக்கும்போது PIN கேட்கும்.', 'PIN is set. The app will ask for it on open.')
          : L2(lang, 'விருப்பம்: 4 இலக்க PIN அமைத்தால் கணக்கு பாதுகாப்பாக இருக்கும்.', 'Optional: set a 4-digit PIN to keep accounts safe.')}</p>
        <div className="form feature-form">
          {props.pinHash && (
            <label>{L2(lang, 'தற்போதைய PIN', 'Current PIN')}
              <input type="password" inputMode="numeric" maxLength={4} value={current} onChange={(e) => setCurrent(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
          )}
          <label>{L2(lang, 'புதிய PIN (4 இலக்கம்)', 'New PIN (4 digits)')}
            <input type="password" inputMode="numeric" maxLength={4} value={next} onChange={(e) => setNext(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
          <label>{L2(lang, 'PIN மீண்டும்', 'Repeat PIN')}
            <input type="password" inputMode="numeric" maxLength={4} value={confirm} onChange={(e) => setConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
          <button type="button" className="big-btn listen-btn" onClick={setPin}>
            {props.pinHash ? L2(lang, 'PIN மாற்றவும்', 'Change PIN') : L2(lang, 'PIN அமைக்கவும்', 'Set PIN')}
          </button>
          {props.pinHash && (
            <button type="button" className="chip" onClick={removePin}>{L2(lang, 'PIN நீக்கவும்', 'Remove PIN')}</button>
          )}
        </div>
      </div>

      <div className="feature-box">
        <h3>💾 {L2(lang, 'காப்பு (Backup)', 'Backup')}</h3>
        <p className="hint">
          {props.lastBackupAt
            ? `${L2(lang, 'கடைசி காப்பு', 'Last backup')}: ${fmtDate(props.lastBackupAt, lang)}${daysSinceBackup !== null && daysSinceBackup > 7 ? ` · ⚠️ ${L2(lang, '7 நாட்களுக்கு மேல் ஆகிவிட்டது, காப்பு எடுக்கவும்!', 'Over 7 days — please take a backup!')}` : ''}`
            : `⚠️ ${L2(lang, 'இன்னும் காப்பு எடுக்கவில்லை. இப்போது எடுக்கவும்!', 'No backup yet. Take one now!')}`}
        </p>
        <button type="button" className="big-btn backup-btn" onClick={downloadBackup}>⬇ {L2(lang, 'காப்பு கோப்பு பதிவிறக்கம்', 'Download backup file')}</button>
        <button type="button" className="big-btn whatsapp" onClick={shareBackup}>💬 {L2(lang, 'WhatsApp / பகிர் மூலம் காப்பு', 'Share backup (WhatsApp)')}</button>
        <label className="photo-btn feature-import">
          📂 {L2(lang, 'காப்பு கோப்பை மீட்டெடுக்கவும் (Restore)', 'Restore from backup file')}
          <input type="file" accept="application/json,.json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </div>
    </div>
  );
}

/* ---------------- GST Invoice ---------------- */
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function wordsBelow1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) { parts.push(`${ONES[Math.floor(n / 100)]} Hundred`); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.floor(n / 10)]); n %= 10; }
  if (n > 0) parts.push(ONES[n]);
  return parts.join(' ');
}
export function amountInWords(amount: number): string {
  let n = Math.round(amount);
  if (n === 0) return 'Zero Rupees Only';
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${wordsBelow1000(crore)} Crore`);
  if (lakh) parts.push(`${wordsBelow1000(lakh)} Lakh`);
  if (thousand) parts.push(`${wordsBelow1000(thousand)} Thousand`);
  if (n) parts.push(wordsBelow1000(n));
  return `${parts.join(' ')} Rupees Only`;
}
const invoiceTotals = (inv: Pick<Invoice, 'items' | 'gstPercent'>) => {
  const subtotal = inv.items.reduce((a, i) => a + i.kg * i.rate, 0);
  const gstAmount = (subtotal * inv.gstPercent) / 100;
  return { subtotal, gstAmount, total: subtotal + gstAmount };
};
function invoiceText(inv: Invoice, lang: Lang): string {
  const lines = inv.items.map((i) => `• ${i.paddyType || 'Paddy'}: ${i.bags} bags, ${i.kg} kg × ${fmt(i.rate)} = ${fmt(i.kg * i.rate)}`);
  return [
    `🌾 S.P.S — ${L2(lang, 'விற்பனை பில்', 'Sale Invoice')} ${inv.number}`,
    `${L2(lang, 'தேதி', 'Date')}: ${fmtDate(inv.date, lang)}`,
    `${L2(lang, 'வாங்குபவர்', 'Buyer')}: ${inv.buyer}${inv.gstin ? ` (GSTIN: ${inv.gstin})` : ''}`,
    ...lines,
    `${L2(lang, 'மொத்தம் (GST இல்லாமல்)', 'Subtotal')}: ${fmt(inv.subtotal)}`,
    `GST ${inv.gstPercent}% (CGST ${inv.gstPercent / 2}% + SGST ${inv.gstPercent / 2}%): ${fmt(inv.gstAmount)}`,
    `💰 ${L2(lang, 'மொத்த தொகை', 'Grand total')}: ${fmt(inv.total)}`,
    amountInWords(inv.total),
  ].join('\n');
}
function printInvoice(inv: Invoice, lang: Lang) {
  const rows = inv.items.map((i, idx) => `<tr><td>${idx + 1}</td><td>${i.paddyType || 'Paddy'}</td><td>${i.bags}</td><td>${i.kg}</td><td>${fmt(i.rate)}</td><td>${fmt(i.kg * i.rate)}</td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${inv.number}</title>
  <style>body{font-family:Georgia,serif;color:#1c2b1a;padding:28px}h1{color:#14532a;margin:0}.gold{color:#8a6d1d}
  table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #bbb;padding:8px;text-align:left}th{background:#eef5e9}
  .head{display:flex;justify-content:space-between;border-bottom:3px solid #c9a227;padding-bottom:12px}.total{font-size:19px;font-weight:bold}</style></head><body>
  <div class="head"><div><h1>🌾 S.P.S</h1><p>${L2(lang, 'நெல் வியாபாரம்', 'Paddy Trade')}</p>
  <p>${L2(lang, 'நிறுவனர்: திரு. சக்கரை நாடார் · MD: அழகேந்திரன்', 'Founder: Mr Sakkarai Nadar · MD: Alagendran')}</p></div>
  <div><p><b>${L2(lang, 'விற்பனை பில்', 'TAX INVOICE')}</b></p><p>${inv.number}</p><p>${fmtDate(inv.date, lang)}</p></div></div>
  <p><b>${L2(lang, 'வாங்குபவர்', 'Buyer')}:</b> ${inv.buyer}${inv.phone ? ` · ${inv.phone}` : ''}${inv.gstin ? `<br>GSTIN: ${inv.gstin}` : ''}</p>
  <table><tr><th>#</th><th>${L2(lang, 'நெல் வகை', 'Paddy type')}</th><th>${L2(lang, 'மூட்டை', 'Bags')}</th><th>Kg</th><th>${L2(lang, 'விலை/Kg', 'Rate/Kg')}</th><th>${L2(lang, 'தொகை', 'Amount')}</th></tr>${rows}</table>
  <p>${L2(lang, 'மொத்தம்', 'Subtotal')}: ${fmt(inv.subtotal)}</p>
  <p>CGST ${inv.gstPercent / 2}%: ${fmt(inv.gstAmount / 2)} · SGST ${inv.gstPercent / 2}%: ${fmt(inv.gstAmount / 2)}</p>
  <p class="total">${L2(lang, 'மொத்த தொகை', 'Grand total')}: ${fmt(inv.total)}</p>
  <p><i>${amountInWords(inv.total)}</i></p>
  <p class="gold">🙏 ${L2(lang, 'நன்றி!', 'Thank you!')} — S.P.S</p>
  <script>window.onload=function(){window.print()}</script></body></html>`;
  const w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); }
}

export function InvoiceSection(props: {
  lang: Lang; invoices: Invoice[];
  onSave: (inv: Invoice) => void; onDelete: (id: string) => void; onToast: (msg: string) => void;
}) {
  const { lang } = props;
  const [buyer, setBuyer] = useState(''); const [phone, setPhone] = useState(''); const [gstin, setGstin] = useState('');
  const [date, setDate] = useState(todayStr());
  const [gst, setGst] = useState('0');
  const [items, setItems] = useState<{ paddyType: string; bags: string; kg: string; rate: string }[]>([{ paddyType: '', bags: '', kg: '', rate: '' }]);
  const parsedItems: InvoiceItem[] = items.map((i) => ({ id: uid(), paddyType: i.paddyType.trim(), bags: Number(i.bags) || 0, kg: Number(i.kg) || 0, rate: Number(i.rate) || 0 }));
  const gstPercent = Math.max(0, Number(gst) || 0);
  const totals = invoiceTotals({ items: parsedItems, gstPercent });
  const setItem = (idx: number, patch: Partial<(typeof items)[number]>) =>
    setItems((list) => list.map((i, j) => (j === idx ? { ...i, ...patch } : i)));

  const save = () => {
    if (!buyer.trim() || totals.subtotal <= 0) { props.onToast(L2(lang, 'வாங்குபவர் பெயரும் பொருள் விவரமும் போடவும்', 'Enter buyer name and item details')); return; }
    const year = date.slice(0, 4);
    let seq = props.invoices.filter((i) => i.number.includes(`-${year}-`)).length + 1;
    let number = `SPS-${year}-${String(seq).padStart(4, '0')}`;
    while (props.invoices.some((i) => i.number === number)) { seq += 1; number = `SPS-${year}-${String(seq).padStart(4, '0')}`; }
    props.onSave({ id: uid(), number, date, buyer: buyer.trim(), phone: phone.trim(), gstin: gstin.trim().toUpperCase(), items: parsedItems, gstPercent, ...totals });
    setBuyer(''); setPhone(''); setGstin(''); setItems([{ paddyType: '', bags: '', kg: '', rate: '' }]);
    props.onToast(L2(lang, 'சேமிக்கப்பட்டது ✓', 'Saved ✓'));
  };

  return (
    <div className="feature-stack">
      <div className="form feature-form">
        <label>{L2(lang, 'வாங்குபவர் பெயர்', 'Buyer name')}<input value={buyer} onChange={(e) => setBuyer(e.target.value)} /><VoiceMic lang={lang} onText={(v) => setBuyer(v)} onError={props.onToast} /></label>
        <div className="feature-grid2">
          <label>{L2(lang, 'போன் (WhatsApp)', 'Phone (WhatsApp)')}<input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <label>GSTIN ({L2(lang, 'விருப்பம்', 'optional')})<input value={gstin} onChange={(e) => setGstin(e.target.value)} /><VoiceMic lang={lang} onText={(v) => setGstin(v.replace(/\s/g, '').toUpperCase())} onError={props.onToast} /></label>
        </div>
        <label>{L2(lang, 'தேதி', 'Date')}<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        {items.map((item, idx) => (
          <fieldset key={idx} className="lorry-fieldset">
            <legend>{L2(lang, 'பொருள்', 'Item')} {idx + 1}</legend>
            <label>{L2(lang, 'நெல் வகை', 'Paddy type')}<input value={item.paddyType} placeholder={L2(lang, 'எ.கா. பொன்னி', 'e.g. Ponni')} onChange={(e) => setItem(idx, { paddyType: e.target.value })} /><VoiceMic lang={lang} onText={(v) => setItem(idx, { paddyType: v })} onError={props.onToast} /></label>
            <div className="feature-grid3">
              <label>{L2(lang, 'மூட்டை', 'Bags')}<input inputMode="decimal" value={item.bags} onChange={(e) => setItem(idx, { bags: e.target.value })} /><VoiceMic lang={lang} numeric onText={(v) => setItem(idx, { bags: v })} onError={props.onToast} /></label>
              <label>{L2(lang, 'கிலோ', 'Kg')}<input inputMode="decimal" value={item.kg} onChange={(e) => setItem(idx, { kg: e.target.value })} /><VoiceMic lang={lang} numeric onText={(v) => setItem(idx, { kg: v })} onError={props.onToast} /></label>
              <label>{L2(lang, 'விலை / கிலோ ₹', 'Rate / kg ₹')}<input inputMode="decimal" value={item.rate} onChange={(e) => setItem(idx, { rate: e.target.value })} /><VoiceMic lang={lang} numeric onText={(v) => setItem(idx, { rate: v })} onError={props.onToast} /></label>
            </div>
            {items.length > 1 && <button type="button" className="chip" onClick={() => setItems(items.filter((_, j) => j !== idx))}>🗑 {L2(lang, 'இந்த பொருள் நீக்கு', 'Remove item')}</button>}
          </fieldset>
        ))}
        <button type="button" className="chip" onClick={() => setItems([...items, { paddyType: '', bags: '', kg: '', rate: '' }])}>
          ➕ {L2(lang, 'இன்னொரு பொருள்', 'Add another item')}
        </button>
        <div>
          <span className="field-label">GST %</span>
          <div className="chip-row">
            {['0', '5', '12', '18'].map((g) => (
              <button key={g} type="button" className={`chip${gst === g ? ' active' : ''}`} onClick={() => setGst(g)}>{g}%</button>
            ))}
            <input className="feature-gst-custom" inputMode="decimal" value={gst} aria-label="GST %"
              onChange={(e) => setGst(e.target.value.replace(/[^0-9.]/g, ''))} />
          </div>
        </div>
        <div className="feature-totals">
          <div><span>{L2(lang, 'மொத்தம்', 'Subtotal')}</span><strong>{fmt(totals.subtotal)}</strong></div>
          <div><span>CGST {gstPercent / 2}% + SGST {gstPercent / 2}%</span><strong>{fmt(totals.gstAmount)}</strong></div>
          <div className="grand"><span>{L2(lang, 'மொத்த தொகை', 'Grand total')}</span><strong>{fmt(totals.total)}</strong></div>
          <small>{amountInWords(totals.total)}</small>
        </div>
        <button type="button" className="big-btn listen-btn" onClick={save}>🧾 {L2(lang, 'பில் சேமிக்கவும்', 'Save invoice')}</button>
      </div>

      {props.invoices.length > 0 && (
        <ul className="feature-list">
          {[...props.invoices].sort((a, b) => (a.date < b.date ? 1 : -1)).map((inv) => (
            <li key={inv.id} className="feature-item">
              <div className="feature-item-main">
                <strong>{inv.number} · {inv.buyer}</strong>
                <small>{fmtDate(inv.date, lang)} · GST {inv.gstPercent}% · {inv.items.map((i) => `${i.paddyType || 'Paddy'} ${i.bags} ${L2(lang, 'மூட்டை', 'bags')}`).join(', ')}</small>
              </div>
              <strong className="feature-amount">{fmt(inv.total)}</strong>
              <div className="feature-actions">
                <button type="button" className="chip" onClick={() => printInvoice(inv, lang)}>🖨 {L2(lang, 'Print / PDF', 'Print / PDF')}</button>
                <a className="chip feature-wa" target="_blank" rel="noreferrer"
                  href={`https://wa.me/${inv.phone.replace(/\D/g, '')}?text=${encodeURIComponent(invoiceText(inv, lang))}`}>
                  💬 WhatsApp</a>
                <button type="button" className="chip" onClick={() => { if (window.confirm(L2(lang, 'இந்த பில்லை அழிக்கவா?', 'Delete this invoice?'))) props.onDelete(inv.id); }}>🗑</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Season report ---------------- */
function seasonRange(season: SeasonDef, startYear: number): { start: string; end: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const wraps = season.endMonth < season.startMonth || (season.endMonth === season.startMonth && season.endDay < season.startDay);
  return {
    start: `${startYear}-${pad(season.startMonth)}-${pad(season.startDay)}`,
    end: `${wraps ? startYear + 1 : startYear}-${pad(season.endMonth)}-${pad(season.endDay)}`,
  };
}
export function SeasonReportSection(props: {
  lang: Lang; entries: EntryLike[]; stock: StockLike[]; seasons: SeasonDef[];
  onSaveSeasons: (seasons: SeasonDef[]) => void; onToast: (msg: string) => void;
}) {
  const { lang } = props;
  const seasons = props.seasons.length ? props.seasons : DEFAULT_SEASONS;
  const [year, setYear] = useState(new Date().getFullYear());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SeasonDef[]>(seasons);
  const years = useMemo(() => {
    const set = new Set<number>([new Date().getFullYear()]);
    props.entries.forEach((e) => { if (/^\d{4}-/.test(e.date)) set.add(Number(e.date.slice(0, 4))); });
    props.stock.forEach((e) => { if (/^\d{4}-/.test(e.date)) set.add(Number(e.date.slice(0, 4))); });
    return [...set].sort((a, b) => b - a);
  }, [props.entries, props.stock]);

  const stats = (season: SeasonDef, startYear: number) => {
    const { start, end } = seasonRange(season, startYear);
    const inRange = (d: string) => d >= start && d <= end;
    const sale = props.entries.filter((e) => e.type === 'in' && e.category === 'sale' && inRange(e.date)).reduce((a, e) => a + e.amount, 0);
    const purchase = props.entries.filter((e) => e.type === 'out' && e.category === 'paddy' && inRange(e.date)).reduce((a, e) => a + e.amount, 0);
    const expenses = props.entries.filter((e) => e.type === 'out' && e.category !== 'paddy' && inRange(e.date)).reduce((a, e) => a + e.amount, 0);
    const bagsIn = props.stock.filter((s) => s.dir === 'in' && inRange(s.date)).reduce((a, s) => a + s.bags, 0);
    const bagsOut = props.stock.filter((s) => s.dir === 'out' && inRange(s.date)).reduce((a, s) => a + s.bags, 0);
    return { start, end, sale, purchase, expenses, profit: sale - purchase - expenses, bagsIn, bagsOut };
  };

  return (
    <div className="feature-stack">
      <label className="year-select-label">{L2(lang, 'பருவம் தொடங்கும் வருடம்', 'Season start year')}
        <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </label>
      <div className="year-table-wrap">
        <table className="year-table">
          <thead><tr>
            <th>{L2(lang, 'பருவம்', 'Season')}</th><th>{L2(lang, 'காலம்', 'Period')}</th>
            <th>{L2(lang, 'வாங்கியது', 'Purchase')}</th><th>{L2(lang, 'விற்பனை', 'Sale')}</th>
            <th>{L2(lang, 'செலவு', 'Expenses')}</th><th>{L2(lang, 'லாபம்', 'Profit')}</th>
            <th>{L2(lang, 'மூட்டை வந்த/போன', 'Bags in/out')}</th><th>{L2(lang, 'போன வருட லாபம்', 'Last year profit')}</th>
          </tr></thead>
          <tbody>
            {seasons.map((season) => {
              const s = stats(season, year); const prev = stats(season, year - 1);
              return (
                <tr key={season.id}>
                  <td>{lang === 'ta' ? season.nameTa : season.nameEn}</td>
                  <td>{fmtDate(s.start, lang)} → {fmtDate(s.end, lang)}</td>
                  <td>{fmt(s.purchase)}</td><td>{fmt(s.sale)}</td><td>{fmt(s.expenses)}</td>
                  <td className={s.profit >= 0 ? 'feature-gain' : 'feature-loss'}>{fmt(s.profit)}</td>
                  <td>{s.bagsIn} / {s.bagsOut}</td><td>{fmt(prev.profit)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="chip" onClick={() => { setDraft(seasons); setEditing(!editing); }}>
        ✏️ {L2(lang, 'பருவ தேதிகளை மாற்றவும்', 'Edit season dates')}
      </button>
      {editing && (
        <div className="form feature-form">
          {draft.map((season, idx) => (
            <fieldset key={season.id} className="lorry-fieldset">
              <legend>{lang === 'ta' ? season.nameTa : season.nameEn}</legend>
              <div className="feature-grid2">
                <label>{L2(lang, 'தொடக்க மாதம் (1-12)', 'Start month (1-12)')}
                  <input inputMode="numeric" value={season.startMonth} onChange={(e) => setDraft(draft.map((s, j) => j === idx ? { ...s, startMonth: Math.min(12, Math.max(1, Number(e.target.value) || 1)) } : s))} /></label>
                <label>{L2(lang, 'தொடக்க நாள்', 'Start day')}
                  <input inputMode="numeric" value={season.startDay} onChange={(e) => setDraft(draft.map((s, j) => j === idx ? { ...s, startDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)) } : s))} /></label>
                <label>{L2(lang, 'முடிவு மாதம் (1-12)', 'End month (1-12)')}
                  <input inputMode="numeric" value={season.endMonth} onChange={(e) => setDraft(draft.map((s, j) => j === idx ? { ...s, endMonth: Math.min(12, Math.max(1, Number(e.target.value) || 1)) } : s))} /></label>
                <label>{L2(lang, 'முடிவு நாள்', 'End day')}
                  <input inputMode="numeric" value={season.endDay} onChange={(e) => setDraft(draft.map((s, j) => j === idx ? { ...s, endDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)) } : s))} /></label>
              </div>
            </fieldset>
          ))}
          <button type="button" className="big-btn listen-btn" onClick={() => { props.onSaveSeasons(draft); setEditing(false); props.onToast(L2(lang, 'சேமிக்கப்பட்டது ✓', 'Saved ✓')); }}>
            {L2(lang, 'சேமிக்கவும்', 'Save')}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Tamil calendar ---------------- */
const TAMIL_MONTHS: { ta: string; en: string; startMonth: number; startDay: number }[] = [
  { ta: 'சித்திரை', en: 'Chithirai', startMonth: 4, startDay: 14 },
  { ta: 'வைகாசி', en: 'Vaikasi', startMonth: 5, startDay: 15 },
  { ta: 'ஆனி', en: 'Aani', startMonth: 6, startDay: 15 },
  { ta: 'ஆடி', en: 'Aadi', startMonth: 7, startDay: 16 },
  { ta: 'ஆவணி', en: 'Aavani', startMonth: 8, startDay: 17 },
  { ta: 'புரட்டாசி', en: 'Purattasi', startMonth: 9, startDay: 17 },
  { ta: 'ஐப்பசி', en: 'Aippasi', startMonth: 10, startDay: 18 },
  { ta: 'கார்த்திகை', en: 'Karthigai', startMonth: 11, startDay: 17 },
  { ta: 'மார்கழி', en: 'Margazhi', startMonth: 12, startDay: 16 },
  { ta: 'தை', en: 'Thai', startMonth: 1, startDay: 14 },
  { ta: 'மாசி', en: 'Maasi', startMonth: 2, startDay: 13 },
  { ta: 'பங்குனி', en: 'Panguni', startMonth: 3, startDay: 15 },
];
export function tamilDate(date = new Date()): { monthTa: string; monthEn: string; day: number; yearName: string } {
  const starts = TAMIL_MONTHS.map((m) => {
    let y = date.getFullYear();
    let start = new Date(y, m.startMonth - 1, m.startDay);
    if (start > date) { y -= 1; start = new Date(y, m.startMonth - 1, m.startDay); }
    return { ...m, start };
  }).sort((a, b) => b.start.getTime() - a.start.getTime());
  const current = starts[0];
  const day = Math.floor((date.getTime() - current.start.getTime()) / 86400000) + 1;
  const tamilYearStart = date >= new Date(date.getFullYear(), 3, 14) ? date.getFullYear() : date.getFullYear() - 1;
  const yearNames = ['பிரபவ', 'விபவ', 'சுக்ல', 'பிரமோதூத', 'பிரஜோத்பத்தி', 'ஆங்கீரச', 'ஸ்ரீமுக', 'பவ', 'யுவ', 'தாது', 'ஈஸ்வர', 'வெகுதான்ய', 'பிரமாதி', 'விக்ரம', 'விஷு', 'சித்திரபானு', 'சுபானு', 'தாரண', 'பார்த்திப', 'விய', 'சர்வஜித்', 'சர்வதாரி', 'விரோதி', 'விக்ருதி', 'கர', 'நந்தன', 'விஜய', 'ஜய', 'மன்மத', 'துன்முகி', 'ஹேவிளம்பி', 'விளம்பி', 'விகாரி', 'சார்வரி', 'பிலவ', 'சுபகிருது', 'சோபகிருது', 'குரோதி', 'விஸ்வாவசு', 'பராபவ', 'பிலவங்க', 'கீலக', 'சௌமிய', 'சாதாரண', 'விரோதிகிருது', 'பரிதாபி', 'பிரமாதீச', 'ஆனந்த', 'ராட்சச', 'நள', 'பிங்கள', 'காளயுக்தி', 'சித்தார்த்தி', 'ரௌத்திரி', 'துன்மதி', 'துந்துபி', 'ருத்ரோத்காரி', 'ரக்தாட்சி', 'குரோதன', 'அட்சய'];
  const idx = ((tamilYearStart - 1987) % 60 + 60) % 60; // 1987-88 = Prabhava
  return { monthTa: current.ta, monthEn: current.en, day, yearName: yearNames[idx] };
}
export interface Festival { date: string; ta: string; en: string }
export const FESTIVALS: Festival[] = [
  { date: '2026-01-14', ta: 'தை பொங்கல்', en: 'Thai Pongal' },
  { date: '2026-01-15', ta: 'மாட்டு பொங்கல்', en: 'Mattu Pongal' },
  { date: '2026-02-15', ta: 'மகா சிவராத்திரி', en: 'Maha Shivaratri' },
  { date: '2026-04-14', ta: 'தமிழ் புத்தாண்டு', en: 'Tamil New Year' },
  { date: '2026-08-03', ta: 'ஆடி பெருக்கு', en: 'Aadi Perukku' },
  { date: '2026-09-14', ta: 'விநாயகர் சதுர்த்தி', en: 'Vinayagar Chaturthi' },
  { date: '2026-10-20', ta: 'ஆயுத பூஜை', en: 'Ayudha Pooja' },
  { date: '2026-11-08', ta: 'தீபாவளி', en: 'Deepavali' },
  { date: '2026-11-24', ta: 'கார்த்திகை தீபம்', en: 'Karthigai Deepam' },
  { date: '2027-01-14', ta: 'தை பொங்கல்', en: 'Thai Pongal' },
  { date: '2027-01-15', ta: 'மாட்டு பொங்கல்', en: 'Mattu Pongal' },
  { date: '2027-03-06', ta: 'மகா சிவராத்திரி', en: 'Maha Shivaratri' },
  { date: '2027-04-14', ta: 'தமிழ் புத்தாண்டு', en: 'Tamil New Year' },
  { date: '2027-08-03', ta: 'ஆடி பெருக்கு', en: 'Aadi Perukku' },
  { date: '2027-09-03', ta: 'விநாயகர் சதுர்த்தி', en: 'Vinayagar Chaturthi' },
  { date: '2027-10-09', ta: 'ஆயுத பூஜை', en: 'Ayudha Pooja' },
  { date: '2027-10-28', ta: 'தீபாவளி', en: 'Deepavali' },
  { date: '2027-12-13', ta: 'கார்த்திகை தீபம்', en: 'Karthigai Deepam' },
];
export const upcomingFestivals = (days = 45): Festival[] => {
  const today = todayStr();
  const limit = new Date(); limit.setDate(limit.getDate() + days);
  const limitStr = `${limit.getFullYear()}-${String(limit.getMonth() + 1).padStart(2, '0')}-${String(limit.getDate()).padStart(2, '0')}`;
  return FESTIVALS.filter((f) => f.date >= today && f.date <= limitStr);
};
export function festivalBriefing(lang: Lang): string {
  const next = upcomingFestivals(30)[0];
  if (!next) return '';
  return `🪔 ${L2(lang, 'வரும் பண்டிகை', 'Upcoming festival')}: ${lang === 'ta' ? next.ta : next.en}, ${fmtDate(next.date, lang)}`;
}
export function TamilCalendarSection(props: { lang: Lang }) {
  const { lang } = props;
  const td = tamilDate();
  const monthPrefix = todayStr().slice(0, 7);
  const thisMonth = FESTIVALS.filter((f) => f.date.startsWith(monthPrefix));
  const upcoming = upcomingFestivals(90);
  return (
    <div className="feature-stack">
      <div className="feature-box feature-calendar-today">
        <div className="feature-big-date">{lang === 'ta' ? `${td.monthTa} ${td.day}` : `${td.monthEn} ${td.day}`}</div>
        <p>{td.yearName} {L2(lang, 'வருடம்', 'year')} · {fmtDate(todayStr(), lang)}</p>
        <small>{L2(lang, 'தமிழ் தேதி தோராயமானது; உள்ளூர் பஞ்சாங்கத்தில் உறுதி செய்யவும்.', 'Tamil date is approximate; please check the local calendar.')}</small>
      </div>
      <h3>🪔 {L2(lang, 'இந்த மாத பண்டிகைகள் / நல்ல நாட்கள்', 'Festivals / special days this month')}</h3>
      {thisMonth.length === 0
        ? <p className="hint">{L2(lang, 'இந்த மாதம் பட்டியலில் பண்டிகை இல்லை.', 'No listed festival this month.')}</p>
        : <ul className="feature-list">{thisMonth.map((f) => (
          <li key={f.date + f.en} className="feature-item"><div className="feature-item-main">
            <strong>{lang === 'ta' ? f.ta : f.en}</strong><small>{fmtDate(f.date, lang)}</small>
          </div></li>))}</ul>}
      <h3>📅 {L2(lang, 'வரும் பண்டிகைகள்', 'Upcoming festivals')}</h3>
      <ul className="feature-list">
        {upcoming.slice(0, 6).map((f) => (
          <li key={f.date + f.en} className="feature-item"><div className="feature-item-main">
            <strong>{lang === 'ta' ? f.ta : f.en}</strong><small>{fmtDate(f.date, lang)}</small>
          </div></li>
        ))}
      </ul>
      <small className="hint">{L2(lang, 'பண்டிகை தேதிகள் தோராயமானவை; உள்ளூர் காலண்டரில் சரிபார்க்கவும்.', 'Festival dates are approximate; check your local calendar.')}</small>
    </div>
  );
}

/* ---------------- Health ---------------- */
export function healthBriefing(lang: Lang, medicines: Medicine[], appointments: Appointment[]): string {
  const today = todayStr();
  const parts: string[] = [];
  const dueMeds = medicines.filter((m) => !m.takenDates.includes(today));
  if (dueMeds.length) parts.push(`💊 ${L2(lang, 'இன்று மருந்து', 'Medicine today')}: ${dueMeds.map((m) => `${m.name} ${m.time}`).join(', ')}`);
  const todayAppts = appointments.filter((a) => !a.done && a.date === today);
  if (todayAppts.length) parts.push(`🩺 ${L2(lang, 'இன்று டாக்டர் சந்திப்பு', 'Doctor appointment today')}: ${todayAppts.map((a) => `${a.title} ${a.time}${a.place ? `, ${a.place}` : ''}`).join(', ')}`);
  return parts.join('. ');
}
export function HealthSection(props: {
  lang: Lang; medicines: Medicine[]; appointments: Appointment[];
  onSaveMedicine: (m: Medicine) => void; onDeleteMedicine: (id: string) => void;
  onSaveAppointment: (a: Appointment) => void; onDeleteAppointment: (id: string) => void;
  onToast: (msg: string) => void;
}) {
  const { lang } = props;
  const today = todayStr();
  const nowTime = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
  const [medName, setMedName] = useState(''); const [medTime, setMedTime] = useState('08:00'); const [medNote, setMedNote] = useState('');
  const [apptTitle, setApptTitle] = useState(''); const [apptDate, setApptDate] = useState(today);
  const [apptTime, setApptTime] = useState('10:00'); const [apptPlace, setApptPlace] = useState('');
  const saved = L2(lang, 'சேமிக்கப்பட்டது ✓', 'Saved ✓');

  return (
    <div className="feature-stack">
      <div className="feature-box">
        <h3>💊 {L2(lang, 'மருந்து நினைவூட்டல் (தினமும்)', 'Medicine reminder (daily)')}</h3>
        <div className="form feature-form">
          <label>{L2(lang, 'மருந்து பெயர்', 'Medicine name')}<input value={medName} onChange={(e) => setMedName(e.target.value)} /><VoiceMic lang={lang} onText={(v) => setMedName(v)} onError={props.onToast} /></label>
          <div className="feature-grid2">
            <label>{L2(lang, 'நேரம்', 'Time')}<input type="time" value={medTime} onChange={(e) => setMedTime(e.target.value)} /></label>
            <label>{L2(lang, 'குறிப்பு', 'Note')}<input value={medNote} placeholder={L2(lang, 'எ.கா. சாப்பாட்டுக்கு பிறகு', 'e.g. after food')} onChange={(e) => setMedNote(e.target.value)} /><VoiceMic lang={lang} onText={(v) => setMedNote(v)} onError={props.onToast} /></label>
          </div>
          <button type="button" className="big-btn listen-btn" onClick={() => {
            if (!medName.trim()) { props.onToast(L2(lang, 'மருந்து பெயர் போடவும்', 'Enter medicine name')); return; }
            props.onSaveMedicine({ id: uid(), name: medName.trim(), time: medTime, note: medNote.trim(), takenDates: [] });
            setMedName(''); setMedNote(''); props.onToast(saved);
          }}>➕ {L2(lang, 'மருந்து சேர்', 'Add medicine')}</button>
        </div>
        {props.medicines.length > 0 && (
          <ul className="feature-list">
            {[...props.medicines].sort((a, b) => a.time.localeCompare(b.time)).map((m) => {
              const taken = m.takenDates.includes(today);
              const overdue = !taken && m.time <= nowTime;
              return (
                <li key={m.id} className={`feature-item${overdue ? ' feature-overdue' : ''}${taken ? ' feature-done' : ''}`}>
                  <div className="feature-item-main">
                    <strong>💊 {m.name} · {m.time}</strong>
                    <small>{taken ? `✅ ${L2(lang, 'இன்று எடுத்தாயிற்று', 'Taken today')}` : overdue ? `⏰ ${L2(lang, 'நேரம் ஆகிவிட்டது!', 'Time is due!')}` : L2(lang, 'இன்று எடுக்க வேண்டும்', 'To take today')}{m.note ? ` · ${m.note}` : ''}</small>
                  </div>
                  <div className="feature-actions">
                    {!taken && (
                      <button type="button" className="chip active" onClick={() => props.onSaveMedicine({ ...m, takenDates: [...m.takenDates, today] })}>
                        ✓ {L2(lang, 'எடுத்துவிட்டேன்', 'Taken')}
                      </button>
                    )}
                    <button type="button" className="chip" onClick={() => { if (window.confirm(L2(lang, 'அழிக்கவா?', 'Delete?'))) props.onDeleteMedicine(m.id); }}>🗑</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="feature-box">
        <h3>🩺 {L2(lang, 'டாக்டர் சந்திப்பு', 'Doctor appointment')}</h3>
        <div className="form feature-form">
          <label>{L2(lang, 'டாக்டர் / காரணம்', 'Doctor / reason')}<input value={apptTitle} onChange={(e) => setApptTitle(e.target.value)} /><VoiceMic lang={lang} onText={(v) => setApptTitle(v)} onError={props.onToast} /></label>
          <div className="feature-grid3">
            <label>{L2(lang, 'தேதி', 'Date')}<input type="date" value={apptDate} onChange={(e) => setApptDate(e.target.value)} /></label>
            <label>{L2(lang, 'நேரம்', 'Time')}<input type="time" value={apptTime} onChange={(e) => setApptTime(e.target.value)} /></label>
            <label>{L2(lang, 'இடம்', 'Place')}<input value={apptPlace} onChange={(e) => setApptPlace(e.target.value)} /><VoiceMic lang={lang} onText={(v) => setApptPlace(v)} onError={props.onToast} /></label>
          </div>
          <button type="button" className="big-btn listen-btn" onClick={() => {
            if (!apptTitle.trim()) { props.onToast(L2(lang, 'டாக்டர் பெயர் போடவும்', 'Enter doctor / reason')); return; }
            props.onSaveAppointment({ id: uid(), title: apptTitle.trim(), date: apptDate, time: apptTime, place: apptPlace.trim(), note: '', done: false });
            setApptTitle(''); setApptPlace(''); props.onToast(saved);
          }}>➕ {L2(lang, 'சந்திப்பு சேர்', 'Add appointment')}</button>
        </div>
        {props.appointments.length > 0 && (
          <ul className="feature-list">
            {[...props.appointments].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).map((a) => (
              <li key={a.id} className={`feature-item${!a.done && a.date === today ? ' feature-overdue' : ''}${a.done ? ' feature-done' : ''}`}>
                <div className="feature-item-main">
                  <strong>🩺 {a.title}</strong>
                  <small>{fmtDate(a.date, lang)} · {a.time}{a.place ? ` · ${a.place}` : ''}{!a.done && a.date === today ? ` · ⏰ ${L2(lang, 'இன்று!', 'Today!')}` : ''}</small>
                </div>
                <div className="feature-actions">
                  {!a.done && <button type="button" className="chip active" onClick={() => props.onSaveAppointment({ ...a, done: true })}>✓ {L2(lang, 'முடிந்தது', 'Done')}</button>}
                  <button type="button" className="chip" onClick={() => { if (window.confirm(L2(lang, 'அழிக்கவா?', 'Delete?'))) props.onDeleteAppointment(a.id); }}>🗑</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
