import { useRef, useState } from 'react';
import { RotateCcw, Send, Sparkles } from 'lucide-react';
import { WhatsAppButton } from './ui.jsx';

const groups = ['Couple', 'Family with children', 'Family with older parents', 'Friends', 'Solo', 'School or college group', 'Colleagues'];
const budgets = ['Keep it simple', 'Comfortable', 'Something special'];
const months = 'January February March April May June July August September October November December'.split(' ');

export function Planner({ tours, info, plan, cards }) {
  const [v, setV] = useState({ destination: '', days: '5', people: '2', group: '', budget: '', month: '', interests: '' });
  const [busy, wait] = useState(false), [error, fail] = useState(''), [draft, setDraft] = useState(null);
  const result = useRef(null);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    fail('');
    try {
      const res = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setDraft(data);
      setTimeout(() => result.current?.focus(), 0);
    } catch (err) {
      fail(err instanceof SyntaxError || err instanceof TypeError ? 'The planner couldn’t be reached. Please try again, or call ' + info.phone + '.' : err.message);
    } finally {
      wait(false);
    }
  }
  const notes = () => ['AI draft: ' + draft.title, v.budget && 'Budget: ' + v.budget, 'Interests: ' + v.interests, ...draft.days.map((d, i) => 'Day ' + (i + 1) + ': ' + d.title)].filter(Boolean).join('\n').slice(0, 1500);
  const matches = draft ? tours.filter((t) => draft.tours.includes(t.id)) : [];
  return (
    <div className="planner wrap" id="results">
      <div className="plannerIntro">
        <div className="kicker">AI trip planner</div>
        <h1>Start with a rough idea</h1>
        <p className="lead">Tell us how long you have and what you enjoy. AI drafts a day-by-day plan, then our Chennai team checks it, prices it and makes it work.</p>
      </div>
      <form className="formGrid plannerForm" onSubmit={submit}>
        <label className="full">Where to? (optional)<input value={v.destination} maxLength={90} onChange={set('destination')} list="plan-places" placeholder="Leave empty for ideas" /></label>
        <datalist id="plan-places">{[...new Set(tours.map((t) => t.place))].map((p) => <option key={p} value={p} />)}</datalist>
        <label>Days<input type="number" inputMode="numeric" min={2} max={21} required value={v.days} onChange={set('days')} /></label>
        <label>Travellers<input type="number" inputMode="numeric" min={1} max={100} required value={v.people} onChange={set('people')} /></label>
        <label>Who’s going?<select value={v.group} onChange={set('group')}><option value="">Choose</option>{groups.map((g) => <option key={g}>{g}</option>)}</select></label>
        <label>Month<select value={v.month} onChange={set('month')}><option value="">Not sure yet</option>{months.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className="full">Budget style<select value={v.budget} onChange={set('budget')}><option value="">Not sure yet</option>{budgets.map((b) => <option key={b}>{b}</option>)}</select></label>
        <label className="full">What do you enjoy?<textarea rows={3} required maxLength={400} value={v.interests} onChange={set('interests')} placeholder="Beaches, temples, easy walks, good vegetarian food…" /></label>
        <small className="full">Your answers are sent to Anthropic, our AI provider, to write the draft. Please leave out names and phone numbers. <a href="/privacy/">Privacy</a></small>
        {error && <div className="error full" role="alert">{error}</div>}
        <button className="pill primary full" disabled={busy}><Sparkles size={18} /> {busy ? 'Drafting your trip…' : draft ? 'Draft again' : 'Draft my trip'}</button>
        <div role="status" className="full">{busy && <small>This can take up to a minute.</small>}</div>
      </form>
      {draft && (
        <section className="draft" aria-busy={busy}>
          <div className="draftFlag"><Sparkles size={18} /> AI draft. Nothing here is booked, priced or confirmed until our team checks it.</div>
          <h2 ref={result} tabIndex={-1}>{draft.title}</h2>
          <p className="lead">{draft.summary}</p>
          <ol className="days">{draft.days.map((d, i) => <li key={i}><b>Day {i + 1}</b><h3>{d.title}</h3><p>{d.plan}</p></li>)}</ol>
          {draft.check.length > 0 && <div className="draftCheck"><h3>We’ll check for you</h3><ul>{draft.check.map((c, i) => <li key={i}>{c}</li>)}</ul></div>}
          <div className="successActions">
            <button type="button" className="pill primary" onClick={() => plan(undefined, { destination: (v.destination || draft.title).slice(0, 135), people: v.people, notes: notes() })}>Send to our team <Send size={17} /></button>
            <WhatsAppButton info={info} />
            <button type="button" className="pill outline" onClick={() => { setDraft(null); scrollTo({ top: 0 }); }}><RotateCcw size={17} /> Start over</button>
          </div>
        </section>
      )}
      {matches.length > 0 && <section className="similar"><h2>Similar trips on our website</h2><div className="cards">{cards(matches)}</div></section>}
    </div>
  );
}
