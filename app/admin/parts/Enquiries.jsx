import { useState } from 'react';
import { Download, Inbox, Mail, MessageCircle, Phone, RefreshCw, Search, Trash2 } from 'lucide-react';
import { indiaToday, longDate, money, waLink } from '../../site/helpers.js';
import { api } from './api.js';
import { Problem, Text } from './ui.jsx';

export const statuses = ['New', 'Contacted', 'Quoted', 'Closed', 'Spam'];
export const isDue = (r, today) => r.followup && r.followup <= today && !['Closed', 'Spam'].includes(r.status);
const plural = (n) => n + (String(n) === '1' ? ' traveller' : ' travellers');

export function MailState({ mail }) {
  return (
    <p className={'mailState' + (mail.on ? '' : ' off')}>
      {mail.on
        ? 'Email alerts are on. New enquiries are sent to ' + mail.to + '.'
        : 'Email alerts are off. New enquiries are saved here, but nobody is emailed. Your developer can connect an email provider; see the README.'}
    </p>
  );
}

function Enquiry({ r, patch, remove, quote }) {
  const c = r.customer;
  const [open, toggle] = useState(false), [draft, setDraft] = useState({ notes: r.notes, followup: r.followup, quote: r.quote ?? '' }),
    [error, fail] = useState(''), [busy, wait] = useState(false);
  const today = indiaToday();
  const run = async (work) => {
    wait(true);
    fail('');
    try {
      await work();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  };
  const greeting = 'Hello ' + c.name + ', this is Impresario Tours & Travels. Thank you for your enquiry about ' + c.destination + '.';
  const changed = draft.notes !== r.notes || draft.followup !== r.followup || String(draft.quote) !== String(r.quote ?? '');
  return (
    <article className="panel enquiryCard">
      <div className="split">
        <div>
          <small>{new Date(r.added).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</small>
          <h3>{c.name} · {c.destination}</h3>
        </div>
        <select disabled={busy} value={r.status} aria-label={'Status for ' + c.name} onChange={(e) => run(() => patch(r.id, { status: e.target.value }))}>
          {statuses.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <p>{[c.city, plural(c.people), c.type, c.start && 'From ' + longDate(c.start), c.end && 'Until ' + longDate(c.end)].filter(Boolean).join(' · ')}</p>
      {c.notes && <p className="customerNote">{c.notes}</p>}
      <div className="row">
        <a className="pill whatsappBtn" href={waLink(c.phone, greeting)} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Reply on WhatsApp</a>
        <a className="textBtn" href={'tel:' + c.phone.replace(/[^\d+]/g, '')}><Phone size={16} /> {c.phone}</a>
        {c.email && <a className="textBtn" href={'mailto:' + c.email}><Mail size={16} /> {c.email}</a>}
      </div>
      {(r.followup || r.quote > 0 || r.alert === 'failed') && (
        <div className="row tags">
          {r.followup && <span className={isDue(r, today) ? 'due' : ''}>Follow up {longDate(r.followup)}</span>}
          {r.quote > 0 && <span>Quoted {money(r.quote)}</span>}
          {r.alert === 'failed' && <span className="due">The alert email for this enquiry failed</span>}
        </div>
      )}
      <div className="row">
        <button type="button" className="textBtn" aria-expanded={open} onClick={() => toggle(!open)}>{open ? 'Close notes' : r.notes ? 'Notes and follow-up' : 'Add notes or follow-up'}</button>
        {quote && <button type="button" className="textBtn" onClick={() => quote(r)}>Create quote</button>}
        <button type="button" className="textBtn danger pushRight" disabled={busy} onClick={() => {
          if (confirm('Delete the enquiry from ' + c.name + '? This can’t be undone.')) run(() => remove(r.id));
        }}><Trash2 size={15} /> Delete</button>
      </div>
      {open && (
        <form className="formGrid noteForm" onSubmit={(e) => {
          e.preventDefault();
          run(() => patch(r.id, { notes: draft.notes, followup: draft.followup, quote: draft.quote === '' ? null : Number(draft.quote) }));
        }}>
          <Text full area label="Private notes" maxLength={5000} value={draft.notes} set={(notes) => setDraft({ ...draft, notes })} />
          <Text type="date" label="Follow up on" value={draft.followup} set={(followup) => setDraft({ ...draft, followup })} />
          <Text type="number" inputMode="numeric" min={0} step={1} label="Quote amount (₹)" value={draft.quote} set={(quote) => setDraft({ ...draft, quote })} />
          <button className="pill primary" disabled={busy || !changed}>{busy ? 'Saving…' : 'Save notes'}</button>
        </form>
      )}
      {!open && r.notes && <p className="savedNote">{r.notes}</p>}
      <Problem text={error} />
    </article>
  );
}

export function Enquiries({ requests, setRequests, reload, busy, mail, quote, start = 'All' }) {
  const [filter, setFilter] = useState(start), [query, search] = useState('');
  const today = indiaToday(), q = query.trim().toLowerCase();
  const match = { All: (r) => r.status !== 'Spam', 'Follow-ups due': (r) => isDue(r, today) };
  const shown = requests.filter(
    (r) => (match[filter] ? match[filter](r) : r.status === filter) &&
      (!q || [...Object.values(r.customer), r.notes].join(' ').toLowerCase().includes(q) || (q.replace(/\D/g, '').length > 4 && r.customer.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '')))),
  );
  async function patch(id, change) {
    await api('/enquiry', 'PATCH', { id, ...change });
    setRequests((list) => list.map((r) => (r.id === id ? { ...r, ...change } : r)));
  }
  async function remove(id) {
    await api('/enquiry', 'DELETE', { id });
    setRequests((list) => list.filter((r) => r.id !== id));
  }
  return (
    <>
      <div className="split">
        <h1>Enquiries</h1>
        <div className="row">
          <a className="pill outline" href="/api/admin/enquiries.csv" download><Download size={16} /> Export</a>
          <button className="pill outline" onClick={reload} disabled={busy}><RefreshCw size={16} /> Refresh</button>
        </div>
      </div>
      <MailState mail={mail} />
      <div className="controlRow">
        <label><Search size={18} /><input type="search" aria-label="Search enquiries" placeholder="Search name, phone, place or notes" value={query} onChange={(e) => search(e.target.value)} /></label>
      </div>
      <div className="row filtersAdmin">
        {['All', 'Follow-ups due', ...statuses].map((s) => <button key={s} aria-pressed={s === filter} onClick={() => setFilter(s)}>{s}</button>)}
      </div>
      {shown.length === 0 && (
        <div className="panel noItems">
          <Inbox size={35} />
          <h3>{q ? 'No enquiries match your search' : 'Nothing here'}</h3>
          <p>{q ? 'Try part of a name or phone number.' : filter === 'Spam' ? 'Messages that look automated are kept here instead of being deleted.' : 'Trip requests sent through the website appear here.'}</p>
        </div>
      )}
      {shown.map((r) => <Enquiry key={r.id} r={r} patch={patch} remove={remove} quote={quote} />)}
    </>
  );
}

export function Dashboard({ requests, content, go, mail }) {
  const today = indiaToday(), real = requests.filter((r) => r.status !== 'Spam');
  const fresh = real.filter((r) => r.status === 'New'), due = real.filter((r) => isDue(r, today)).sort((a, b) => a.followup.localeCompare(b.followup));
  const counts = {};
  for (const r of real) {
    const tour = content.tours.find((t) => t.id === r.customer.tour || t.name === r.customer.destination);
    const name = tour?.name || r.customer.destination;
    counts[name] = (counts[name] || 0) + 1;
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const row = (r) => (
    <li key={r.id}><div><b>{r.customer.name}</b><small>{r.customer.destination}{r.followup && ' · follow up ' + longDate(r.followup)}</small></div>
      <a className="round" aria-label={'WhatsApp ' + r.customer.name} href={waLink(r.customer.phone)} target="_blank" rel="noreferrer"><MessageCircle size={17} /></a></li>
  );
  return (
    <>
      <h1>Today</h1>
      <MailState mail={mail} />
      <div className="dash">
        <section className="panel">
          <div className="split"><h2>New enquiries</h2><strong className="big">{fresh.length}</strong></div>
          {fresh.length ? <ul className="plain">{fresh.slice(0, 5).map(row)}</ul> : <p>You’ve replied to everyone.</p>}
          <button className="textBtn" onClick={() => go('Enquiries', 'New')}>Open new enquiries</button>
        </section>
        <section className="panel">
          <div className="split"><h2>Follow-ups due</h2><strong className="big">{due.length}</strong></div>
          {due.length ? <ul className="plain">{due.slice(0, 5).map(row)}</ul> : <p>Nothing due today. Set a follow-up date on any enquiry to see it here.</p>}
          <button className="textBtn" onClick={() => go('Enquiries', 'Follow-ups due')}>Open follow-ups</button>
        </section>
        <section className="panel wide">
          <h2>Most requested tours</h2>
          {top.length ? (
            <ol className="bars">{top.map(([name, n]) => <li key={name}><span>{name}</span><i style={{ width: (n / top[0][1]) * 100 + '%' }} /><b>{n}</b></li>)}</ol>
          ) : <p>This fills in as enquiries arrive.</p>}
        </section>
      </div>
    </>
  );
}
