import { useEffect, useRef, useState } from 'react';

export type VoiceLang = 'ta' | 'en';
export interface ParsedVoiceEntry {
  dir: 'in' | 'out';
  person: string;
  amount: number;
  bags: number;
  paddyType: string;
  note: string;
  raw: string;
}

const NUM: Record<string, number> = {
  zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,
  onnu:1,ondru:1,oru:1,rendu:2,irandu:2,moonu:3,moondru:3,naalu:4,naangu:4,anju:5,ainthu:5,aaru:6,ezhu:7,ettu:8,onbadhu:9,pathu:10,pathinonnu:11,pannirendu:12,pathimoonu:13,pathinaalu:14,pathinanju:15,pathinaaru:16,pathinezhu:17,pathinettu:18,pathombadhu:19,irubadhu:20,muppadhu:30,naapadhu:40,aimbadhu:50,arubadhu:60,ezhubadhu:70,enbadhu:80,thonnooru:90,nooru:100,irunooru:200,munnooru:300,naanooru:400,ainnooru:500,
  'ஒன்று':1,'ஒரு':1,'இரண்டு':2,'ரெண்டு':2,'மூன்று':3,'மூணு':3,'நான்கு':4,'நாலு':4,'ஐந்து':5,'அஞ்சு':5,'ஆறு':6,'ஏழு':7,'எட்டு':8,'ஒன்பது':9,'பத்து':10,'பதினொன்று':11,'பன்னிரண்டு':12,'பதிமூன்று':13,'பதினான்கு':14,'பதினைந்து':15,'பதினாறு':16,'பதினேழு':17,'பதினெட்டு':18,'பத்தொன்பது':19,'இருபது':20,'முப்பது':30,'நாற்பது':40,'ஐம்பது':50,'அறுபது':60,'எழுபது':70,'எண்பது':80,'தொண்ணூறு':90,'நூறு':100,'இருநூறு':200,'முந்நூறு':300,'நானூறு':400,'ஐந்நூறு':500,'அறுநூறு':600,'எழுநூறு':700,'எண்ணூறு':800,'தொள்ளாயிரம்':900,
};
const MULT: Record<string, number> = {
  hundred:100,thousand:1000,lakh:100000,lakhs:100000,crore:10000000,
  aayiram:1000,ayiram:1000, latcham:100000,laksham:100000,
  'ஆயிரம்':1000,'லட்சம்':100000,'லட்ச':100000,'கோடி':10000000,
};
const OUT_WORDS = ['அனுப்பினேன்','அனுப்பிட்டேன்','அனுப்பினே','அனுப்பு','கொடுத்தேன்','கொடுத்திட்டேன்','கொடுத்து','செலுத்தினேன்','போனது','anupiten','anuppiten','anupinen','anupuren','koduthen','kuduthen','koduthuten','sent','gave','paid','send'];
const IN_WORDS = ['வந்தது','வந்துச்சு','வந்துவிட்டது','கிடைத்தது','கிடைச்சது','பெற்றேன்','வாங்கினேன்','vandhuchu','vandhadhu','vandhu','kidaichadhu','kidaichachu','received','got','came'];
const BAG_WORDS = ['மூட்டை','மூட்டைகள்','லோடு','லோட்','moottai','mootai','bags','bag','load','loads','lorry','லாரி'];
const PADDY: { id: string; words: string[] }[] = [
  { id:'whiteponni', words:['வெள்ளை பொன்னி','white ponni'] },
  { id:'redrice', words:['சிவப்பு அரிசி','red rice'] },
  { id:'ponni', words:['பொன்னி','ponni'] },
  { id:'adt37', words:['adt 37','adt37'] }, { id:'adt43', words:['adt 43','adt43'] },
  { id:'bpt5204', words:['bpt 5204','bpt5204'] }, { id:'ir20', words:['ir 20','ir20'] },
  { id:'co51', words:['co 51','co51'] }, { id:'try3', words:['try 3','try3'] },
];
const STOP = new Set([...OUT_WORDS,...IN_WORDS,...BAG_WORDS,'நெல்','nel','paddy','ரூபாய்','ரூபா','rupees','rupee','rs','₹','note','panniko','பண்ணிக்கோ','குறித்துக்கோ','ivlo','இவ்வளவு','ivaruku','இவருக்கு','avarku','அவருக்கு','ku','க்கு','இடம்','இருந்து','from','to','the','a','an','naan','நான்','enakku','எனக்கு','iniki','innaiku','இன்று','today']);

function norm(s: string) {
  return s.replace(/[௦-௯]/g, (c) => String('௦௧௨௩௪௫௬௭௮௯'.indexOf(c))).replace(/,/g, ' ').replace(/[.,!?;:]/g, ' ').replace(/\s+/g, ' ').trim();
}
/** Extract number phrases (digits or Tamil/English/translit words) with positions. */
function numberPhrases(text: string): { value: number; start: number; end: number }[] {
  const tokens = text.split(' ');
  const out: { value: number; start: number; end: number }[] = [];
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i].toLowerCase();
    if (/^\d+(\.\d+)?$/.test(tok)) {
      let value = Number(tok); let end = i + 1;
      const next = tokens[end]?.toLowerCase();
      if (next && MULT[next]) { value *= MULT[next]; end++; }
      out.push({ value, start: i, end }); i = end; continue;
    }
    if (tok in NUM || tok in MULT) {
      let total = 0; let current = 0; const start = i;
      while (i < tokens.length) {
        const w = tokens[i].toLowerCase();
        if (w in NUM) { const v = NUM[w]; current = v >= 100 ? (current || 1) * v : current + v; i++; }
        else if (w in MULT) { const m = MULT[w]; if (m === 100) current = (current || 1) * 100; else { total += (current || 1) * m; current = 0; } i++; }
        else break;
      }
      const value = total + current;
      if (value > 0) out.push({ value, start, end: i });
      continue;
    }
    i++;
  }
  return out;
}

export function parseVoiceEntry(rawText: string, knownPeople: string[] = []): ParsedVoiceEntry {
  const raw = rawText.trim();
  const text = norm(raw);
  const low = text.toLowerCase();
  const tokens = text.split(' ');
  const hasOut = OUT_WORDS.some((w) => low.includes(w));
  const hasIn = IN_WORDS.some((w) => low.includes(w));
  const dir: 'in' | 'out' = hasIn && !hasOut ? 'in' : 'out';
  const phrases = numberPhrases(text);
  let bags = 0; let amount = 0;
  const used = new Set<number>();
  // bags: number phrase adjacent to a bag/load word
  phrases.forEach((p, idx) => {
    const before = tokens[p.start - 1]?.toLowerCase() || '';
    const after = tokens[p.end]?.toLowerCase() || '';
    const after2 = tokens[p.end + 1]?.toLowerCase() || '';
    if (BAG_WORDS.includes(before) || BAG_WORDS.includes(after) || ((after === 'நெல்' || after === 'nel') && BAG_WORDS.includes(after2))) {
      if (!bags) { bags = p.value; used.add(idx); }
    }
  });
  // amount: phrase near rupee word, else largest remaining, else remaining
  const restPhrases = phrases.filter((_, idx) => !used.has(idx));
  const rupeeIdx = tokens.findIndex((tk) => ['ரூபாய்','ரூபா','rupees','rupee','rs','₹'].includes(tk.toLowerCase()));
  if (restPhrases.length) {
    let pick = restPhrases[0];
    if (rupeeIdx >= 0) pick = restPhrases.reduce((best, p) => Math.abs(p.end - rupeeIdx) < Math.abs(best.end - rupeeIdx) ? p : best, pick);
    else if (restPhrases.length > 1) pick = restPhrases.reduce((best, p) => p.value > best.value ? p : best, pick);
    amount = pick.value;
    // a leftover small phrase with no bags yet could be bags ("10, murugan 50000")
    const leftover = restPhrases.filter((p) => p !== pick);
    if (!bags && leftover.length && BAG_WORDS.some((w) => low.includes(w))) bags = leftover[0].value;
  }
  const paddyType = PADDY.find((p) => p.words.some((w) => low.includes(w)))?.id || '';
  // person: known people first
  let person = knownPeople.find((n) => n && low.includes(n.toLowerCase())) || '';
  if (!person) {
    const m = text.match(/([^\s]+?)ுக்கு(?:\s|$)/) || text.match(/([^\s]+?)(?:கிட்ட|இடம்)(?:\s|$)/) || text.match(/\b([A-Za-z]+)uku\b/i) || text.match(/\b([A-Za-z]+)ku\b/i);
    if (m && !STOP.has(m[1].toLowerCase())) person = m[1];
  }
  if (!person) {
    const leftovers = tokens.filter((tk) => {
      const w = tk.toLowerCase();
      return tk.length > 2 && !STOP.has(w) && !(w in NUM) && !(w in MULT) && !/^\d/.test(w) && !PADDY.some((p) => p.words.some((x) => x === w));
    });
    if (leftovers.length) person = leftovers[0];
  }
  return { dir, person, amount, bags, paddyType, note: raw, raw };
}

export function listenOnce(lang: VoiceLang, onText: (s: string) => void, onError: (m: string) => void, setListening: (b: boolean) => void) {
  const w = window as unknown as Record<string, unknown>;
  const Ctor = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => {
    lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
    onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onerror: (() => void) | null; onend: (() => void) | null; start: () => void;
  }) | undefined;
  const unsupported = lang === 'ta' ? 'இந்த போனில் குரல் பதிவு வேலை செய்யவில்லை. Chrome-இல் முயற்சிக்கவும்.' : 'Voice typing does not work in this browser. Please try Chrome.';
  if (!Ctor) { onError(unsupported); return; }
  try {
    const rec = new Ctor();
    rec.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    rec.interimResults = false; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onresult = (ev) => { const s = ev.results?.[0]?.[0]?.transcript?.trim(); if (s) onText(s); };
    rec.onerror = () => { setListening(false); onError(lang === 'ta' ? 'கேட்க முடியவில்லை. மீண்டும் பேசவும்.' : 'Could not hear. Please speak again.'); };
    rec.onend = () => setListening(false);
    setListening(true); rec.start();
  } catch { setListening(false); onError(unsupported); }
}

/** Small mic button to sit beside any field. numeric=true parses spoken number into digits. */
export function VoiceMic(props: { lang: VoiceLang; onText: (s: string) => void; onError: (m: string) => void; numeric?: boolean; label?: string }) {
  const [listening, setListening] = useState(false);
  return (
    <button type="button" className={`voice-mic${listening ? ' listening' : ''}`}
      aria-label={props.label || (props.lang === 'ta' ? 'பேசி நிரப்பவும்' : 'Speak to fill')}
      onClick={() => listenOnce(props.lang, (s) => {
        if (props.numeric) {
          const p = parseVoiceEntry(s);
          const v = p.amount || p.bags;
          props.onText(v ? String(v) : s.replace(/[^0-9.]/g, ''));
        } else props.onText(s);
      }, props.onError, setListening)}>
      {listening ? '🔴' : '🎤'}
    </button>
  );
}

const PADDY_OPTS = [
  { id: '', ta: 'வகை தேர்வு இல்லை', en: 'No type' },
  { id: 'adt37', ta: 'ADT 37', en: 'ADT 37' }, { id: 'adt43', ta: 'ADT 43', en: 'ADT 43' },
  { id: 'bpt5204', ta: 'BPT 5204', en: 'BPT 5204' }, { id: 'ponni', ta: 'பொன்னி', en: 'Ponni' },
  { id: 'ir20', ta: 'IR 20', en: 'IR 20' }, { id: 'co51', ta: 'CO 51', en: 'CO 51' },
  { id: 'try3', ta: 'TRY 3', en: 'TRY 3' }, { id: 'whiteponni', ta: 'வெள்ளை பொன்னி', en: 'White Ponni' },
  { id: 'redrice', ta: 'சிவப்பு அரிசி', en: 'Red Rice' },
];

export function VoiceEntryPanel(props: {
  lang: VoiceLang; people: string[];
  onSave: (p: ParsedVoiceEntry) => void; onError: (m: string) => void;
}) {
  const ta = props.lang === 'ta';
  const [listening, setListening] = useState(false);
  const [draft, setDraft] = useState<ParsedVoiceEntry | null>(null);
  const start = () => listenOnce(props.lang, (s) => setDraft(parseVoiceEntry(s, props.people)), props.onError, setListening);
  const set = (patch: Partial<ParsedVoiceEntry>) => setDraft((d) => d ? { ...d, ...patch } : d);
  return (
    <section className="voice-first-card" aria-label={ta ? 'பேசி சேர்க்கவும்' : 'Speak to add'}>
      <button type="button" className={`voice-first-btn${listening ? ' listening' : ''}`} onClick={start}>
        <span className="voice-first-icon">{listening ? '🔴' : '🎤'}</span>
        <span>{listening ? (ta ? 'கேட்கிறேன்… பேசவும்' : 'Listening… speak now') : (ta ? 'பேசி சேர்க்கவும்' : 'Speak to add')}</span>
      </button>
      <p className="voice-first-hint">
        {ta ? 'எ.கா. “பத்து நெல் லோடு அனுப்பினேன், முருகனுக்கு ஐம்பது ஆயிரம் ரூபாய் அனுப்பினேன்” என்று சொல்லவும். தட்டச்சு வேண்டாம்!'
            : 'e.g. “Sent 10 paddy loads, sent Murugan fifty thousand rupees.” No typing needed!'}
      </p>
      {draft && (
        <div className="voice-confirm">
          <div className="voice-confirm-title">{ta ? '✅ இப்படி புரிந்தது — சரியா பார்த்து சேமிக்கவும்' : '✅ This is what I understood — check and save'}</div>
          <p className="voice-raw">“{draft.raw}”</p>
          <div className="voice-dir-row">
            <button type="button" className={draft.dir === 'in' ? 'chip active' : 'chip'} onClick={() => set({ dir: 'in' })}>⬇ {ta ? 'வந்தது' : 'Received'}</button>
            <button type="button" className={draft.dir === 'out' ? 'chip active' : 'chip'} onClick={() => set({ dir: 'out' })}>⬆ {ta ? 'அனுப்பினேன் / கொடுத்தேன்' : 'Sent / gave'}</button>
          </div>
          <label>{ta ? 'யார் (பெயர்)' : 'Person'}
            <span className="voice-field"><input value={draft.person} onChange={(e) => set({ person: e.target.value })} list="people-names" autoComplete="off" />
            <VoiceMic lang={props.lang} onText={(s) => set({ person: s })} onError={props.onError} /></span>
          </label>
          <div className="voice-grid2">
            <label>{ta ? 'தொகை ₹' : 'Amount ₹'}
              <span className="voice-field"><input value={draft.amount || ''} inputMode="decimal" onChange={(e) => set({ amount: Number(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} />
              <VoiceMic lang={props.lang} numeric onText={(s) => set({ amount: Number(s) || 0 })} onError={props.onError} /></span>
            </label>
            <label>{ta ? 'மூட்டை / லோடு' : 'Bags / loads'}
              <span className="voice-field"><input value={draft.bags || ''} inputMode="decimal" onChange={(e) => set({ bags: Number(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} />
              <VoiceMic lang={props.lang} numeric onText={(s) => set({ bags: Number(s) || 0 })} onError={props.onError} /></span>
            </label>
          </div>
          <label>{ta ? 'நெல் வகை' : 'Paddy type'}
            <select value={draft.paddyType} onChange={(e) => set({ paddyType: e.target.value })}>
              {PADDY_OPTS.map((o) => <option key={o.id} value={o.id}>{ta ? o.ta : o.en}</option>)}
            </select>
          </label>
          <label>{ta ? 'குறிப்பு' : 'Note'}
            <span className="voice-field"><input value={draft.note} onChange={(e) => set({ note: e.target.value })} />
            <VoiceMic lang={props.lang} onText={(s) => set({ note: s })} onError={props.onError} /></span>
          </label>
          <div className="voice-confirm-actions">
            <button type="button" className="voice-save-btn" onClick={() => {
              if (!draft.amount && !draft.bags) { props.onError(ta ? 'தொகை அல்லது மூட்டை எண்ணிக்கை சொல்லவும்.' : 'Please say an amount or bag count.'); return; }
              props.onSave(draft); setDraft(null);
            }}>💾 {ta ? 'சேமிக்கவும்' : 'Save'}</button>
            <button type="button" className="chip" onClick={start}>🎤 {ta ? 'மீண்டும் பேசவும்' : 'Speak again'}</button>
            <button type="button" className="chip" onClick={() => setDraft(null)}>{ta ? 'வேண்டாம்' : 'Cancel'}</button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------- Voice notes (audio recording, IndexedDB) ---------------- */
interface VoiceNote { id: string; date: string; mime: string; blob?: Blob; dataUrl?: string; seconds: number }
const IDB_NAME = 'sps-voice-notes';
function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('notes', { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbAll(): Promise<VoiceNote[]> {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const req = db.transaction('notes').objectStore('notes').getAll();
    req.onsuccess = () => resolve((req.result as VoiceNote[]).sort((a, b) => b.date.localeCompare(a.date)));
    req.onerror = () => reject(req.error);
  });
}
async function idbPut(note: VoiceNote) {
  const db = await idb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').put(note);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
}
async function idbDelete(id: string) {
  const db = await idb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').delete(id);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
}
const LS_KEY = 'sps-voice-notes-ls';
function lsAll(): VoiceNote[] { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]') as VoiceNote[]; } catch { return []; } }

export function VoiceNotes(props: { lang: VoiceLang; onError: (m: string) => void; onSaved: () => void }) {
  const ta = props.lang === 'ta';
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | undefined>(undefined);
  const useIdb = typeof indexedDB !== 'undefined';

  const refresh = async () => {
    try {
      const list = useIdb ? await idbAll() : lsAll();
      setNotes(list);
      setUrls((prev) => {
        Object.values(prev).forEach((u) => { if (u.startsWith('blob:')) URL.revokeObjectURL(u); });
        const next: Record<string, string> = {};
        list.forEach((n) => { next[n.id] = n.blob ? URL.createObjectURL(n.blob) : (n.dataUrl || ''); });
        return next;
      });
    } catch { setNotes(lsAll()); }
  };
  useEffect(() => { void refresh(); return () => window.clearInterval(timerRef.current); }, []);

  const stop = () => { recorderRef.current?.stop(); };
  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      props.onError(ta ? 'இந்த போனில் குரல் பதிவு வேலை செய்யவில்லை.' : 'Audio recording does not work in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      const started = Date.now();
      rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        window.clearInterval(timerRef.current);
        setRecording(false); setSeconds(0);
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const note: VoiceNote = { id: `${Date.now()}`, date: new Date().toISOString(), mime: blob.type, seconds: Math.max(1, Math.round((Date.now() - started) / 1000)) };
        try {
          if (useIdb) await idbPut({ ...note, blob });
          else {
            if (blob.size > 1500000) { props.onError(ta ? 'பதிவு மிகப் பெரியது. குறுகியதாக பேசவும்.' : 'Recording too large. Please keep it shorter.'); return; }
            const dataUrl = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
            const list = [{ ...note, dataUrl }, ...lsAll()];
            localStorage.setItem(LS_KEY, JSON.stringify(list));
          }
          props.onSaved(); await refresh();
        } catch { props.onError(ta ? 'சேமிக்க முடியவில்லை. இடம் நிறைந்திருக்கலாம்.' : 'Could not save. Storage may be full.'); }
      };
      recorderRef.current = rec;
      rec.start(); setRecording(true); setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      props.onError(ta ? 'மைக் அனுமதி தரவும்.' : 'Please allow microphone permission.');
    }
  };
  const remove = async (id: string) => {
    if (!window.confirm(ta ? 'இந்த குரல் குறிப்பை நீக்கவா?' : 'Delete this voice note?')) return;
    try { if (useIdb) await idbDelete(id); else localStorage.setItem(LS_KEY, JSON.stringify(lsAll().filter((n) => n.id !== id))); } catch { /* ignore */ }
    await refresh();
  };
  return (
    <div className="voice-notes">
      <button type="button" className={`voice-note-btn${recording ? ' recording' : ''}`} onClick={recording ? stop : start}>
        {recording ? `⏹ ${ta ? 'நிறுத்தி சேமிக்கவும்' : 'Stop & save'} (${seconds}s)` : `🎙️ ${ta ? 'குரல் குறிப்பு பதிவு செய்யவும்' : 'Record a voice note'}`}
      </button>
      <p className="hint">{ta ? 'தட்டச்சு செய்யாமல், பேசியதை அப்படியே சேமிக்கலாம். பிறகு கேட்கலாம்.' : 'Save what you speak, exactly as spoken. Play it back anytime.'}</p>
      {notes.length === 0
        ? <p className="hint">{ta ? 'இன்னும் குரல் குறிப்பு இல்லை.' : 'No voice notes yet.'}</p>
        : (
          <ul className="voice-note-list">
            {notes.map((n) => (
              <li key={n.id}>
                <span className="voice-note-meta">🎙️ {new Date(n.date).toLocaleString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {n.seconds}s</span>
                {urls[n.id] && <audio controls src={urls[n.id]} preload="metadata" />}
                <button type="button" className="delete-btn" aria-label={ta ? 'நீக்கவும்' : 'Delete'} onClick={() => void remove(n.id)}>🗑</button>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
