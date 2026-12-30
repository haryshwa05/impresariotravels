import { useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink, FileText, Link2, Link2Off, MessageCircle, Pencil, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { indiaToday, longDate, money, waLink } from '../../site/helpers.js';
import { api } from './api.js';
import { Group, Lines, Picker, Problem, Rows, SaveBar, Text } from './ui.jsx';

const daysFrom = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
const linkOf = (kind, x) => location.origin + '/' + kind + '/' + x.token + '/';
const number = (v) => (v === '' || v === '-' ? undefined : Number(v));

function useDraft(first, touch) {
  const [x, edit] = useState(first);
  return [x, (k) => (v) => {
    touch();
    edit((old) => ({ ...old, [k]: v }));
  }];
}
function Head({ title, cancel }) {
  return <div className="split"><h2>{title}</h2><button type="button" className="round" aria-label="Cancel" onClick={cancel}><X size={20} /></button></div>;
}

function QuoteForm({ item, content, save, cancel, pending, message, touch }) {
  const [q, set] = useDraft({ title: '', customer: '', intro: '', terms: '', start: '', days: [], inclusions: [], exclusions: [], items: [{ label: '' }], ...item.data }, touch);
  const [expires, setExpires] = useState(item.expires || daysFrom(indiaToday(), 14)), [copied, setCopied] = useState(0);
  const total = q.items.reduce((sum, i) => sum + (i.amount || 0), 0);
  function useTour(id) {
    const t = content.tours.find((x) => x.id === id);
    if (!t) return;
    for (const [k, v] of Object.entries({ title: t.name, intro: t.intro, photo: t.photo, days: t.plan, inclusions: t.inclusions || [], exclusions: t.exclusions || [] })) set(k)(v);
    setCopied(copied + 1); // redraw the line editors with the new text
  }
  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); save('quote', { id: item.id, enquiry: item.enquiry, data: q, expires }); }}>
      <Head title={item.id ? 'Edit quote' : 'New quote'} cancel={cancel} />
      <div className="formGrid">
        <label className="full">Start from a tour (optional)
          <select value="" onChange={(e) => useTour(e.target.value)}><option value="">Choose a tour to copy its plan</option>{content.tours.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </label>
        <Text label="Customer name" required maxLength={90} value={q.customer} set={set('customer')} />
        <Text label="Trip title" required maxLength={120} value={q.title} set={set('title')} />
        <Text type="date" label="Trip starts" value={q.start} set={set('start')} />
        <Text type="number" min={1} max={1000} label="Travellers" value={q.travellers ?? ''} set={(v) => set('travellers')(number(v))} />
        <Text full area label="Introduction" maxLength={800} value={q.intro} set={set('intro')} />
      </div>
      <Group title="Price" hint={'Total ' + money(Math.max(0, total))} open>
        <Rows items={q.items} set={set('items')} blank={{ label: '' }} add="Add price line" name="price line">
          {(i, up) => (
            <>
              <Text label="What it covers" required maxLength={120} placeholder="Example: Hotels, 4 nights" value={i.label} set={(label) => up({ label })} />
              <Text type="number" step={1} label="Amount (₹)" required value={i.amount ?? ''} set={(v) => up({ amount: number(v) })} hint="Use a minus sign for a discount." />
            </>
          )}
        </Rows>
        <div className="formGrid quoteTotals">
          <Text type="number" min={1} step={1} label="Deposit (₹, optional)" value={q.deposit ?? ''} set={(v) => set('deposit')(number(v))} />
          <Text type="date" label="Valid until" required min={indiaToday()} value={expires} set={(v) => { touch(); setExpires(v); }} />
        </div>
      </Group>
      <Group title="Itinerary and inclusions" hint={q.days.length + ' days'} open={!!item.id}>
        <div className="formGrid" key={copied}>
          <Lines full rows={7} label="Itinerary, one line per day" value={q.days} set={set('days')} />
          <Lines rows={5} label="Included, one per line" value={q.inclusions} set={set('inclusions')} />
          <Lines rows={5} label="Not included, one per line" value={q.exclusions} set={set('exclusions')} />
          <Picker label="Photo" optional value={q.photo} onChange={set('photo')} />
        </div>
      </Group>
      <Group title="Terms" hint="Shown before the customer approves"><Text area rows={7} label="Booking and cancellation terms" maxLength={4000} value={q.terms} set={set('terms')} /></Group>
      <Problem text={message} />
      <SaveBar pending={pending} label={item.id ? 'Save quote' : 'Create quote link'} />
    </form>
  );
}

function TripForm({ item, save, cancel, pending, message, touch }) {
  const [t, set] = useDraft({ title: '', customer: '', intro: '', notes: '', start: '', end: '', days: [], contacts: [], ...item.data }, touch);
  const [expires, setExpires] = useState(item.expires || daysFrom(item.data?.start || indiaToday(), 60));
  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); save('trip', { id: item.id, data: t, expires }); }}>
      <Head title={item.id ? 'Edit trip' : 'New trip page'} cancel={cancel} />
      <div className="formGrid">
        <Text label="Customer name" required maxLength={90} value={t.customer} set={set('customer')} />
        <Text label="Trip title" required maxLength={120} value={t.title} set={set('title')} />
        <Text type="date" label="Starts" value={t.start} set={set('start')} />
        <Text type="date" label="Ends" min={t.start || undefined} value={t.end} set={set('end')} />
        <Text full area label="Welcome note" maxLength={800} value={t.intro} set={set('intro')} />
        <Text full type="date" label="Link works until" required min={indiaToday()} value={expires} set={(v) => { touch(); setExpires(v); }} hint="After this date the page and its documents stop opening." />
      </div>
      <Group title="Itinerary" hint={t.days.length + ' days'} open>
        <Rows items={t.days} set={set('days')} blank={{ date: '', title: '', text: '' }} add="Add day" name="day">
          {(d, up) => (
            <>
              <Text label="Heading" required maxLength={120} value={d.title} set={(title) => up({ title })} />
              <Text type="date" label="Date" value={d.date} set={(date) => up({ date })} />
              <Text full area rows={2} label="Plan" maxLength={1200} placeholder="Times, pickup points, hotel details" value={d.text} set={(text) => up({ text })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Contacts" hint="Drivers, guides, hotels and your own number">
        <Rows items={t.contacts} set={set('contacts')} blank={{ name: '', phone: '' }} add="Add contact" name="contact">
          {(c, up) => (
            <>
              <Text label="Name" required maxLength={90} value={c.name} set={(name) => up({ name })} />
              <Text type="tel" label="Phone" required maxLength={24} value={c.phone} set={(phone) => up({ phone })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Notes and photo"><div className="formGrid"><Text full area rows={5} label="Good to know" maxLength={4000} value={t.notes} set={set('notes')} /><Picker label="Photo" optional value={t.photo} onChange={set('photo')} /></div></Group>
      <Problem text={message} />
      <SaveBar pending={pending} label={item.id ? 'Save trip' : 'Create trip link'} />
    </form>
  );
}

function Documents({ trip, reload, act }) {
  const input = useRef(null), [busy, wait] = useState(false), [error, fail] = useState('');
  async function run(e) {
    const files = [...e.target.files];
    e.target.value = '';
    wait(true);
    fail('');
    const problems = [];
    for (const file of files) {
      try {
        if (file.size > 10000000) throw Error('Choose a file under 10 MB.');
        // Sent as plain bytes: the server decides the real type from the file's contents.
        await api('/document?trip=' + trip.id + '&name=' + encodeURIComponent(file.name.slice(0, 120)), 'POST', new Blob([file], { type: 'application/octet-stream' }));
      } catch (err) {
        problems.push(file.name + ': ' + err.message);
      }
    }
    await reload();
    fail(problems.join(' '));
    wait(false);
  }
  return (
    <div className="deskDocs">
      {trip.documents.length > 0 && (
        <ul className="plain">
          {trip.documents.map((d) => (
            <li key={d.id}><div className="docName"><FileText size={17} /> {d.name}</div>
              <button type="button" className="textBtn danger" onClick={() => confirm('Delete ' + d.name + '? The customer will lose access to it.') && act(() => api('/document', 'DELETE', { id: d.id }), 'Document deleted')}><Trash2 size={15} /> Delete</button></li>
          ))}
        </ul>
      )}
      <button type="button" className="textBtn" disabled={busy} onClick={() => input.current.click()}><Upload size={15} /> {busy ? 'Uploading…' : 'Add tickets or vouchers'}</button>
      <input hidden multiple ref={input} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={run} />
      <small>PDF or photo, under 10 MB. Only people with this trip’s link can open them.</small>
      <Problem text={error} />
    </div>
  );
}

function Item({ kind, x, act, begin, reload, phone, notify }) {
  const today = indiaToday(), late = x.expires < today, link = linkOf(kind, x), noun = kind === 'quote' ? 'quote' : 'trip page';
  const total = kind === 'quote' && x.data.items.reduce((sum, i) => sum + i.amount, 0);
  const state = x.revoked ? 'Link turned off' : x.approved ? 'Approved' : late ? 'Expired' : kind === 'quote' ? 'Waiting for approval' : 'Link active';
  const usable = !x.revoked && (!late || kind === 'quote');
  const message = 'Hello ' + x.data.customer + ', here is your ' + (kind === 'quote' ? 'quote' : 'trip plan') + ' for ' + x.data.title + ': ' + link;
  return (
    <article className="panel enquiryCard">
      <div className="split">
        <div><small>{kind === 'quote' ? 'Valid until ' : 'Link works until '}{longDate(x.expires)}</small><h3>{x.data.customer} · {x.data.title}</h3></div>
        <span className={'visibility ' + (x.approved || (kind === 'trip' && usable) ? 'live' : '')}>{state}</span>
      </div>
      {total > 0 && <p>{money(total)}{x.data.deposit ? ' · deposit ' + money(x.data.deposit) : ''}{x.approved ? ' · approved by ' + x.approver : ''}{x.payment && ' · practice deposit ' + x.payment}</p>}
      {usable && (
        <div className="row">
          <a className="pill whatsappBtn" href={phone ? waLink(phone, message) : 'https://wa.me/?text=' + encodeURIComponent(message)} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Send on WhatsApp</a>
          <button className="textBtn" onClick={() => navigator.clipboard.writeText(link).then(() => notify('Link copied'), () => prompt('Copy this link', link))}><Copy size={15} /> Copy link</button>
          <a className="textBtn" href={link} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open</a>
        </div>
      )}
      {kind === 'trip' && <Documents trip={x} reload={reload} act={act} />}
      <div className="row">
        {!x.approved && <button className="textBtn" onClick={() => begin({ ...x, kind })}><Pencil size={15} /> Edit</button>}
        {kind === 'quote' && <button className="textBtn" onClick={() => begin({ kind, enquiry: x.enquiry, data: x.data })}><Copy size={15} /> Make a copy</button>}
        {kind === 'quote' && x.approved && <button className="textBtn" onClick={() => begin({ kind: 'trip', data: { title: x.data.title, customer: x.data.customer, start: x.data.start, photo: x.data.photo, days: (x.data.days || []).map((text, i) => ({ ...(text.length > 120 ? { title: 'Day ' + (i + 1), text } : { title: text, text: '' }), date: x.data.start ? daysFrom(x.data.start, i) : '' })) } })}><Plus size={15} /> Create trip page</button>}
        <button className="textBtn" onClick={() => act(() => api('/' + kind + '/revoke', 'POST', { id: x.id, revoked: !x.revoked }), x.revoked ? 'Link turned on' : 'Link turned off')}>{x.revoked ? <Link2 size={15} /> : <Link2Off size={15} />} {x.revoked ? 'Turn link on' : 'Turn link off'}</button>
        <button className="textBtn" onClick={() => confirm('Make a new link? The old one stops working straight away.') && act(() => api('/' + kind + '/relink', 'POST', { id: x.id }), 'New link ready')}><RefreshCw size={15} /> New link</button>
        <button className="textBtn danger pushRight" onClick={() => confirm('Delete this ' + noun + ' for ' + x.data.customer + '? This can’t be undone.') && act(() => api('/' + kind, 'DELETE', { id: x.id }), 'Deleted')}><Trash2 size={15} /> Delete</button>
      </div>
    </article>
  );
}

export function Desk({ kind, content, requests, edit, begin, touch, clean, notify }) {
  const [desk, set] = useState(null), [error, fail] = useState(''), [busy, wait] = useState(false);
  const load = () => api('/desk').then(set, (e) => fail(e.message));
  useEffect(() => { load(); }, []);
  async function act(work, done) {
    wait(true);
    fail('');
    try {
      await work();
      await load();
      notify(done);
      return true;
    } catch (e) {
      fail(e.message);
      return false;
    } finally {
      wait(false);
    }
  }
  const save = async (k, body) => {
    if (await act(() => api('/' + k, 'PUT', body), body.id ? 'Saved' : 'Link created')) clean(k);
  };
  if (edit) {
    const Form = edit.kind === 'quote' ? QuoteForm : TripForm;
    return <Form key={edit.id || 'new'} item={edit} content={content} save={save} cancel={() => begin(null)} pending={busy} message={error} touch={touch} />;
  }
  const list = desk?.[kind + 's'] || [];
  const phoneOf = (x) => requests.find((r) => r.id === x.enquiry)?.customer.phone;
  return (
    <>
      <div className="split"><h1>{kind === 'quote' ? 'Quotes' : 'Trips'}</h1><button className="pill primary" onClick={() => begin({ kind })}><Plus size={18} /> {kind === 'quote' ? 'New quote' : 'New trip page'}</button></div>
      <p>{kind === 'quote' ? 'Send a private link. Your customer can read the quote and approve it online.' : 'A private page with the live itinerary, contacts and travel documents for one booking.'}</p>
      {kind === 'quote' && desk?.payments === 'test' && <p className="mailState off">Deposit payments are in test mode. Customers see a practice button and no money moves.</p>}
      <Problem text={error} />
      {!desk && !error && <p>Loading…</p>}
      {desk && !list.length && <div className="panel noItems"><FileText size={34} /><h3>Nothing here yet</h3><p>{kind === 'quote' ? 'Create one here, or choose “Create quote” on an enquiry.' : 'Create one here, or from an approved quote.'}</p></div>}
      {list.map((x) => <Item key={x.id} kind={kind} x={x} act={act} begin={begin} reload={load} phone={phoneOf(x)} notify={notify} />)}
    </>
  );
}
