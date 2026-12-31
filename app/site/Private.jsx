import { useEffect, useState } from 'react';
import { Check, CircleCheck, Download, FileText, Phone, Printer, X } from 'lucide-react';
import { longDate, money, tel } from './helpers.js';
import { Photo, Prose, WhatsAppButton } from './ui.jsx';

// The link's secret stays in the address bar. It is never put into the page's data.
const api = (path = '') => '/api' + location.pathname.replace(/\/$/, '') + path;
async function send(path, body) {
  let data;
  try {
    const res = await fetch(api(path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    data = await res.json();
    if (!res.ok) throw Object.assign(Error(data.error), { shown: true });
    return data;
  } catch (e) {
    throw e.shown ? e : Error('That didn’t go through. Check your connection and try again.');
  }
}
// Shown in India time by hand so the server and the browser agree.
const day = (time) => longDate(new Date(time + 19800000).toISOString().slice(0, 10));

export function Ended({ info }) {
  return (
    <div className="blank wrap missing" id="results">
      <h1>This link has ended</h1>
      <p>Private links stop working after a while. Contact us and we’ll send you a new one.</p>
      <div className="successActions centred"><WhatsAppButton info={info} /><a className="pill outline" href={tel(info.phone)}><Phone size={17} /> {info.phone}</a></div>
    </div>
  );
}
function Head({ v, kicker, facts }) {
  return (
    <div className="wrap privateHead">
      {v.photo && <Photo name={v.photo} large eager />}
      <div className="kicker">{kicker}</div>
      <h1>{v.title}</h1>
      <p className="privateFacts">{facts.filter(Boolean).join(' · ')}</p>
      {v.intro && <p className="lead">{v.intro}</p>}
    </div>
  );
}

export function QuotePage({ first, info }) {
  const [q, set] = useState(first), [name, setName] = useState(''), [agree, setAgree] = useState(false);
  const [busy, wait] = useState(false), [error, fail] = useState('');
  const run = (path, body) => async (e) => {
    e?.preventDefault();
    if (busy) return;
    wait(true);
    fail('');
    try {
      const next = await send(path, body);
      if (next.title) set(next);
      else set({ ...q, payment: next.status });
    } catch (err) {
      fail(err.message);
    } finally {
      wait(false);
    }
  };
  return (
    <article className="private">
      <Head v={q} kicker={'Your quote, ' + q.customer} facts={[q.start && 'From ' + longDate(q.start), q.travellers && q.travellers + (q.travellers === 1 ? ' traveller' : ' travellers')]} />
      <div className="wrap tourBody" id="results">
        <div className="tourMain">
          {q.days?.length > 0 && <section><h2>Day by day</h2><ol className="days">{q.days.map((d, i) => <li key={i}><b>Day {i + 1}</b><p>{d}</p></li>)}</ol></section>}
          <section>
            <h2>Price</h2>
            <table className="priceTable">
              <tbody>{q.items.map((i, n) => <tr key={n}><th scope="row">{i.label}</th><td>{i.amount < 0 ? '−' + money(-i.amount) : money(i.amount)}</td></tr>)}</tbody>
              <tfoot><tr><th scope="row">Total</th><td>{money(q.total)}</td></tr></tfoot>
            </table>
          </section>
          {(q.inclusions?.length > 0 || q.exclusions?.length > 0) && (
            <section>
              <h2>What’s included</h2>
              <div className="includes">
                {q.inclusions?.length > 0 && <div><h3>Included</h3><ul>{q.inclusions.map((x, i) => <li key={i}><Check size={18} aria-hidden="true" />{x}</li>)}</ul></div>}
                {q.exclusions?.length > 0 && <div className="not"><h3>Not included</h3><ul>{q.exclusions.map((x, i) => <li key={i}><X size={18} aria-hidden="true" />{x}</li>)}</ul></div>}
              </div>
            </section>
          )}
          {q.terms && <section><h2>Terms</h2><Prose text={q.terms} /></section>}
        </div>
        <aside className="bookCard" aria-label="Approve this quote">
          <div className="priceBlock"><small>Total</small><p><strong>{money(q.total)}</strong></p>{q.deposit > 0 && <small>Deposit to confirm: {money(q.deposit)}</small>}</div>
          {q.approved ? (
            <div className="approved" role="status"><CircleCheck size={26} /><div><b>Approved by {q.approver}</b><small>{day(q.approved)}. We’ll contact you to confirm the booking.</small></div></div>
          ) : q.late ? (
            <p className="error">This quote was valid until {longDate(q.expires)}. Ask us for an updated price.</p>
          ) : (
            <form onSubmit={run('/approve', { name, version: q.version })}>
              <small>Valid until {longDate(q.expires)}</small>
              <label>Your full name<input required maxLength={90} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="agree"><input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I approve this quote{q.terms ? ' and its terms' : ''}.</label>
              <button className="pill primary" disabled={busy}>{busy ? 'Sending…' : 'Approve quote'}</button>
              <small>Approving tells us to go ahead. It doesn’t take a payment.</small>
            </form>
          )}
          {q.canPay && (
            <div className="testPay">
              <b>Test mode: no money moves</b>
              {q.payment === 'paid' ? <p role="status">Practice deposit of {money(q.deposit)} recorded.</p>
                : q.payment === 'pending' ? <button className="pill outline" disabled={busy} onClick={run('/deposit/confirm')}>Finish practice payment</button>
                : <button className="pill outline" disabled={busy} onClick={run('/deposit')}>Try the {money(q.deposit)} deposit</button>}
            </div>
          )}
          {error && <div className="error" role="alert">{error}</div>}
          <WhatsAppButton info={info}>Ask a question</WhatsAppButton>
          <button className="inline" onClick={() => print()}><Printer size={17} /> Print or save as PDF</button>
        </aside>
      </div>
    </article>
  );
}

const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
export function TripPage({ first, info, today }) {
  const [t, set] = useState(first), [ended, end] = useState(false);
  // Keep the plan current while the page stays open on someone's phone during the trip.
  useEffect(() => {
    const refresh = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(api(), { cache: 'no-store' });
        if (res.ok) set(await res.json());
        else if (res.status === 404 || res.status === 410) end(true);
      } catch {} // offline: keep showing the last plan
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = setInterval(refresh, 300000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      clearInterval(timer);
    };
  }, []);
  if (ended) return <Ended info={info} />;
  return (
    <article className="private">
      <Head v={t} kicker={'Your trip, ' + t.customer} facts={[t.start && longDate(t.start) + (t.end ? ' to ' + longDate(t.end) : '')]} />
      <div className="wrap tourBody" id="results">
        <div className="tourMain">
          {t.days?.length > 0 && (
            <section>
              <h2>Your itinerary</h2>
              <ol className="days">
                {t.days.map((d, i) => (
                  <li key={i} className={d.date === today ? 'now' : ''}>
                    <b>{d.date ? longDate(d.date) : 'Day ' + (i + 1)}{d.date === today && ' · Today'}</b><h3>{d.title}</h3>{d.text && <p>{d.text}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}
          {t.notes && <section><h2>Good to know</h2><Prose text={t.notes} /></section>}
          <small className="updated">Last updated {day(t.updated)}. This page refreshes itself when you come back to it.</small>
        </div>
        <aside className="bookCard" aria-label="Documents and contacts">
          <h2>Documents</h2>
          {t.documents.length ? (
            <ul className="docs">
              {t.documents.map((d) => <li key={d.id}><a href={'doc/' + d.id}><FileText size={20} /><span><b>{d.name}</b><small>{size(d.size)}</small></span><Download size={18} /></a></li>)}
            </ul>
          ) : <p>We’ll add your tickets and vouchers here.</p>}
          {t.contacts?.length > 0 && (
            <>
              <h2>Contacts</h2>
              <ul className="docs">{t.contacts.map((c, i) => <li key={i}><a href={tel(c.phone)}><Phone size={19} /><span><b>{c.name}</b><small>{c.phone}</small></span></a></li>)}</ul>
            </>
          )}
          <WhatsAppButton info={info}>Message our team</WhatsAppButton>
          <small>Anyone with this link can open this page, so share it only with people on the trip. It works until {longDate(t.expires)}.</small>
        </aside>
      </div>
    </article>
  );
}
