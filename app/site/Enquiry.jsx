import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleCheck, Send } from 'lucide-react';
import { indiaToday, whatsapp } from './helpers.js';
import { WhatsAppButton } from './ui.jsx';

const types = ['Family', 'Friends', 'Honeymoon', 'Solo', 'Adventure', 'School group', 'Corporate', 'Other'];
const steps = ['Your trip', 'Who’s going', 'Your details'];

export function Enquiry({ tour, preset = {}, info, tours, done }) {
  const [step, setStep] = useState(0),
    [v, setV] = useState({
      destination: tour?.name || '', start: '', end: '', people: '2',
      type: tour?.level ? 'Adventure' : '', notes: '', name: '', phone: '', email: '', website: '', ...preset,
    }),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    [success, ok] = useState(null);
  const form = useRef(null),
    heading = useRef(null),
    opened = useRef(0),
    moved = useRef(false);
  const today = indiaToday();
  useEffect(() => { opened.current = Date.now(); }, []);
  // Move focus with the step so keyboard and screen-reader users land on the new fields.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step, success]);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  function go(n) {
    fail('');
    moved.current = true;
    setStep(n);
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (v.start && v.end && v.end < v.start) return fail('The return date is before the departure date.');
    if (step < 2) return go(step + 1);
    setBusy(true);
    fail('');
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...v, tour: tour?.id || '', took: Date.now() - opened.current }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw Error(data.error || 'Please check your details.');
      moved.current = true;
      ok({ emailed: data.confirmation });
    } catch (err) {
      fail(
        err instanceof SyntaxError || err instanceof TypeError
          ? 'Couldn’t send the enquiry. Please try again, or call or WhatsApp ' + info.phone + '.'
          : err.message,
      );
    } finally {
      setBusy(false);
    }
  }
  if (success)
    return (
      <div className="sheetText success">
        <CircleCheck />
        <h2 ref={heading} tabIndex={-1}>Enquiry received</h2>
        <p>Thank you, {v.name}. Our Chennai team will contact you on {v.phone} to plan the details.</p>
        {success.emailed && <p>We’re also sending a confirmation to {v.email}.</p>}
        <div className="successActions">
          <button className="pill primary" onClick={done}>Done</button>
          {info.whatsapp && <WhatsAppButton info={info} tour={tour}>Chat on WhatsApp</WhatsAppButton>}
        </div>
      </div>
    );
  return (
    <div className="sheetText">
      <div className="kicker">Step {step + 1} of 3</div>
      <h2 ref={heading} tabIndex={-1}>{steps[step]}</h2>
      <div className="steps" aria-hidden="true">
        {steps.map((s, i) => <i key={s} className={i <= step ? 'on' : ''} />)}
      </div>
      <form onSubmit={submit} ref={form} className="formGrid">
        {step === 0 && (
          <>
            <label className="full">
              Where would you like to go?
              <input name="destination" list="places" required value={v.destination} maxLength={135}
                onChange={set('destination')} placeholder="Destination or tour" />
              <datalist id="places">
                {tours.map((t) => <option key={t.id} value={t.name} />)}
              </datalist>
            </label>
            <label>
              Leaving on (if you know)
              <input type="date" min={today} value={v.start} onChange={set('start')} />
            </label>
            <label>
              Back by
              <input type="date" min={v.start || today} value={v.end} onChange={set('end')} />
            </label>
          </>
        )}
        {step === 1 && (
          <>
            <label>
              Travellers
              <input type="number" inputMode="numeric" min="1" max="1000" required value={v.people} onChange={set('people')} />
            </label>
            <label>
              Type of trip
              <select value={v.type} onChange={set('type')}>
                <option value="">Not sure yet</option>
                {types.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="full">
              Anything we should know? (optional)
              <textarea rows={3} maxLength={1500} value={v.notes} onChange={set('notes')}
                placeholder="Budget, ages, food, interests or special requests" />
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <label className="full">
              Your name
              <input name="name" autoComplete="name" maxLength={90} required value={v.name} onChange={set('name')} />
            </label>
            <label>
              Phone or WhatsApp
              <input type="tel" name="phone" autoComplete="tel" placeholder="+91" required minLength={7} maxLength={24}
                value={v.phone} onChange={set('phone')} />
            </label>
            <label>
              Email (optional)
              <input type="email" name="email" autoComplete="email" maxLength={150} value={v.email} onChange={set('email')} />
            </label>
            {/* Hidden from people. Bots that fill every field reveal themselves here. */}
            <div className="trap" aria-hidden="true">
              <label>
                Leave this empty
                <input name="website" tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} />
              </label>
            </div>
            <small className="full">
              We use these details to reply to your enquiry. This doesn’t reserve a booking.{' '}
              <a href="/privacy/" target="_blank">Privacy</a>
            </small>
          </>
        )}
        {error && <div className="error full" role="alert">{error}</div>}
        <div className="stepBar full">
          {step > 0 && (
            <button type="button" className="pill outline" onClick={() => go(step - 1)}>
              <ArrowLeft size={17} /> Back
            </button>
          )}
          <button className="pill primary" disabled={busy}>
            {step < 2 ? <>Next <ArrowRight size={17} /></> : <>{busy ? 'Sending…' : 'Send enquiry'} <Send size={17} /></>}
          </button>
        </div>
      </form>
      {step === 0 && info.whatsapp && (
        <p className="orChat">
          In a hurry? <a href={whatsapp(info, tour)} target="_blank" rel="noreferrer">Message us on WhatsApp</a>
        </p>
      )}
    </div>
  );
}
