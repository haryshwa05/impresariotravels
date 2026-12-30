import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Copy, ExternalLink, Eye, EyeOff, MountainSnow, Pencil, Plus, Search, Star, Trash2, Upload, X } from 'lucide-react';
import { kinds, levels, regions, thumb } from '../../content.js';
import { duration, indiaToday, priceText } from '../../site/helpers.js';
import { api, move, slugify } from './api.js';
import { places, readCoordinates } from './places.js';
import { FaqRows, Field, GalleryPicker, Group, Lines, Picker, Problem, Rows, SaveBar, Text, Tick } from './ui.jsx';

const suits = { honeymoon: 'Honeymoons', family: 'Families', school: 'School groups', corporate: 'Corporate trips' };
const number = (v) => (v === '' ? undefined : Number(v));

function Stop({ s, up, i }) {
  const [where, setWhere] = useState(s.lat === undefined ? '' : s.lat + ', ' + s.lng);
  return (
    <>
      <Field label={'Stop ' + (i + 1)}>
        <input list="places-known" required maxLength={60} value={s.name} onChange={(e) => {
          const known = places.find(([n]) => n === e.target.value);
          if (known) setWhere(known[1].join(', '));
          up({ name: e.target.value, ...(known && { lat: known[1][0], lng: known[1][1] }) });
        }} />
      </Field>
      <Field label="Position" hint={s.lat === undefined ? 'Pick a listed place, or paste its Google Maps link here.' : ''}>
        <input required value={where} onChange={(e) => {
          setWhere(e.target.value);
          const at = readCoordinates(e.target.value);
          up(at || { lat: undefined, lng: undefined });
        }} onBlur={() => s.lat !== undefined && setWhere(s.lat + ', ' + s.lng)} />
      </Field>
    </>
  );
}

function VideoField({ value, set }) {
  const input = useRef(null), [busy, wait] = useState(false), [error, fail] = useState('');
  async function run(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    fail('');
    if (file.type !== 'video/mp4' || file.size > 30000000) return fail('Choose an MP4 video under 30 MB.');
    wait(true);
    try {
      set((await api('/video', 'POST', file)).path);
    } catch (err) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="full">
      <b className="fieldName">Background video (optional)</b>
      <small>A short MP4 clip without sound, under 30 MB. The photo still shows first and on slow connections.</small>
      <div className="row">
        <button type="button" className="textBtn" disabled={busy} onClick={() => input.current.click()}><Upload size={15} /> {busy ? 'Uploading…' : value ? 'Replace video' : 'Upload video'}</button>
        {value && <a className="textBtn" href={value} target="_blank" rel="noreferrer">Watch</a>}
        {value && <button type="button" className="textBtn danger" onClick={() => set('')}>Remove</button>}
      </div>
      <input hidden ref={input} type="file" accept="video/mp4" onChange={run} />
      <Problem text={error} />
    </div>
  );
}

export function TourForm({ item, content, save, cancel, pending, remove, message, touch }) {
  const fresh = !content.tours.some((t) => t.id === item.id);
  const [t, edit] = useState(() => ({ inclusions: [], exclusions: [], hotels: [], departures: [], faqs: [], gallery: [], stops: [], suits: [], offer: null, ...item }));
  const [warning, warn] = useState('');
  const set = (k) => (v) => {
    touch();
    edit((prev) => ({ ...prev, [k]: v }));
  };
  function finished() {
    const next = { ...t, id: t.id || uniqueId(t.name, content.tours) };
    if (next.plan.length > next.days) throw Error('The itinerary has ' + next.plan.length + ' entries but the trip is ' + next.days + ' days. Use one line per day.');
    if (next.plan.some((d) => d.length > 650)) throw Error('Keep each day under 650 characters.');
    if (next.stops.some((s) => s.lat === undefined)) throw Error('Each map stop needs a position. Pick a listed place or paste its Google Maps link.');
    if (!next.offer?.text) next.offer = null;
    if (!next.hero) next.video = '';
    return next;
  }
  function submit(e) {
    e.preventDefault();
    warn('');
    try {
      save(finished(), fresh);
    } catch (err) {
      warn(err.message);
    }
  }
  async function preview() {
    warn('');
    // Open the tab during the click, or browsers block it as a pop-up.
    const tab = open('about:blank', '_blank');
    try {
      const next = finished();
      await api('/preview', 'POST', { tour: next });
      if (tab) tab.location = '/admin/preview/';
      else warn('Allow pop-ups for this site to see the preview.');
    } catch (err) {
      tab?.close();
      warn(err.message);
    }
  }
  const offer = t.offer || {};
  return (
    <form onSubmit={submit} className="panel editTour">
      <div className="split">
        <h2>{fresh ? 'Add a tour' : 'Edit tour'}</h2>
        <button type="button" className="round" aria-label="Cancel" onClick={cancel}><X size={20} /></button>
      </div>
      <div className="formGrid">
        <Text label="Tour name" required maxLength={90} value={t.name} set={set('name')} />
        <Text label="Destination or state" required maxLength={90} value={t.place} set={set('place')} />
        <Field label="Section">
          <select value={t.level ? 'adventure' : 'holidays'} onChange={(e) => set('level')(e.target.value === 'adventure' ? 'Moderate' : '')}>
            <option value="holidays">Destinations</option>
            <option value="adventure">Adventure Tours</option>
          </select>
        </Field>
        <Field label="Region">
          <select value={t.region} onChange={(e) => set('region')(e.target.value)}>{regions.map((r) => <option key={r}>{r}</option>)}</select>
        </Field>
        <Field label="Tour type or activity">
          <input list="activities" value={t.kind} required maxLength={45} onChange={(e) => set('kind')(e.target.value)} />
          <datalist id="activities">{[...new Set([...content.categories, ...kinds])].map((k) => <option key={k} value={k} />)}</datalist>
        </Field>
        <Text type="number" label="Duration in days" required min={2} max={120} value={t.days || ''} set={(v) => set('days')(Number(v))} />
        {t.level && (
          <Field label="Difficulty" full>
            <select value={t.level} onChange={(e) => set('level')(e.target.value)}>{levels.map((r) => <option key={r}>{r}</option>)}</select>
          </Field>
        )}
        <Text full area label="Trip introduction" required maxLength={400} value={t.intro} set={set('intro')} />
        <Lines full rows={7} label="Itinerary, one line per day" value={t.plan} set={set('plan')} placeholder={'Arrive and check in.\nExplore the old town.'} />
        <Tick label="Show on the website" value={t.visible} set={set('visible')} />
      </div>

      <Group title="Price and offer" hint={t.price ? priceText(t, indiaToday()) : 'Shows “Price on request” until you add one'} open={!!t.price}>
        <div className="formGrid">
          <Text type="number" inputMode="numeric" min={1} step={1} label="Price per person (₹)" value={t.price ?? ''} set={(v) => set('price')(number(v))} />
          <Text label="Price note" maxLength={200} placeholder="Example: twin sharing, without flights" value={t.priceNote} set={set('priceNote')} />
          <Text label="Offer label" maxLength={60} placeholder="Leave empty for no offer" value={offer.text} set={(text) => set('offer')({ ...offer, text })} />
          <Text type="number" inputMode="numeric" min={1} step={1} label="Offer price per person (₹)" value={offer.price ?? ''} set={(v) => set('offer')({ ...offer, price: number(v) })} />
          <Text type="date" label="Offer starts" value={offer.from} set={(from) => set('offer')({ ...offer, from })} />
          <Text type="date" label="Offer ends" value={offer.until} set={(until) => set('offer')({ ...offer, until })} />
        </div>
      </Group>
      <Group title="Photos" hint={new Set([t.photo, t.extra, ...t.gallery].filter(Boolean)).size + ' in the gallery'} open>
        <div className="formGrid">
          <Picker label="Main tour photo" value={t.photo} onChange={set('photo')} />
          <Picker label="Second photo" value={t.extra} onChange={set('extra')} optional />
          <GalleryPicker value={t.gallery} set={set('gallery')} />
        </div>
      </Group>
      <Group title="Included and not included" hint={t.inclusions.length + ' included, ' + t.exclusions.length + ' not included'}>
        <div className="formGrid">
          <Lines rows={6} label="Included, one per line" value={t.inclusions} set={set('inclusions')} />
          <Lines rows={6} label="Not included, one per line" value={t.exclusions} set={set('exclusions')} />
        </div>
      </Group>
      <Group title="Hotels" hint={t.hotels.length ? t.hotels.length + ' added' : 'Hidden until you add one'}>
        <Rows items={t.hotels} set={set('hotels')} blank={{ name: '', place: '', note: '' }} add="Add hotel" name="hotel">
          {(h, up) => (
            <>
              <Text label="Hotel" required maxLength={120} value={h.name} set={(name) => up({ name })} />
              <Text label="Place" maxLength={90} value={h.place} set={(place) => up({ place })} />
              <Text full label="Note" maxLength={200} placeholder="Example: or similar, 2 nights" value={h.note} set={(note) => up({ note })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Departure dates" hint={t.departures.length ? t.departures.length + ' added. Past dates hide themselves.' : 'Hidden until you add one'}>
        <Rows items={t.departures} set={set('departures')} blank={{ date: '', note: '' }} add="Add date" name="date">
          {(d, up) => (
            <>
              <Text type="date" label="Date" required value={d.date} set={(date) => up({ date })} />
              <Text label="Note" maxLength={120} placeholder="Example: 6 seats left" value={d.note} set={(note) => up({ note })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Route map" hint={t.stops.length ? t.stops.map((s) => s.name).join(' → ') : 'Hidden until you add a stop'}>
        <datalist id="places-known">{places.map(([n]) => <option key={n} value={n} />)}</datalist>
        <Rows items={t.stops} set={set('stops')} blank={{ name: '' }} add="Add stop" name="stop">
          {(s, up, i) => <Stop key={i + '-' + t.stops.length} s={s} up={up} i={i} />}
        </Rows>
      </Group>
      <Group title="Questions and answers" hint={t.faqs.length ? t.faqs.length + ' added' : 'Your general questions still appear on the page'}>
        <FaqRows items={t.faqs} set={set('faqs')} />
      </Group>
      <Group title="Who it suits" hint="Decides which landing pages show this trip">
        <div className="formGrid">
          {Object.entries(suits).map(([id, name]) => (
            <Tick key={id} label={name} value={t.suits.includes(id)} set={(on) => set('suits')(on ? [...t.suits, id] : t.suits.filter((s) => s !== id))} />
          ))}
        </div>
      </Group>
      <Group title="Homepage slideshow" hint={t.hero ? 'In the slideshow' : 'Not in the slideshow'}>
        <div className="formGrid">
          <Tick label="Feature in the homepage slideshow" value={t.hero} set={(on) => set('hero')(on ? t.photo : '')} />
          {t.hero && (
            <>
              <Text label="Slideshow headline" required maxLength={30} value={t.headline} set={set('headline')} />
              <Text label="Photo location" required maxLength={65} value={t.location} set={set('location')} />
              <Picker label="Wide homepage photo" value={t.hero} onChange={set('hero')} />
              <VideoField value={t.video} set={set('video')} />
            </>
          )}
        </div>
      </Group>
      <Group title="Search and sharing" hint="How the page looks in Google and WhatsApp">
        <SeoFields x={t} set={set} title={t.name && t.name + ' tour, ' + duration(t)} text={t.intro} />
      </Group>
      <Problem text={message || warning} />
      <SaveBar pending={pending} label="Save tour">
        {!fresh && (
          <button type="button" className="textBtn danger" onClick={() => {
            if (confirm('Remove this tour? You can hide it instead by clearing “Show on the website”. History in Settings can bring it back.')) remove(t.id);
          }}><Trash2 size={17} /> Delete</button>
        )}
        <button type="button" className="pill outline" onClick={preview}><ExternalLink size={16} /> Preview</button>
      </SaveBar>
    </form>
  );
}
export function SeoFields({ x, set, title, text }) {
  return (
    <div className="formGrid">
      <Text full label="Search title" maxLength={90} placeholder={title} hint="Leave empty to use the text shown. About 60 characters fit in Google." value={x.seoTitle} set={set('seoTitle')} />
      <Text full area rows={2} label="Search description" maxLength={220} placeholder={text} hint="About 155 characters fit in Google." value={x.seoDescription} set={set('seoDescription')} />
      <Picker label="Share image" value={x.shareImage} onChange={set('shareImage')} optional />
    </div>
  );
}
const uniqueId = (name, tours) => {
  const base = slugify(name) || 'tour';
  let id = base;
  for (let n = 2; tours.some((t) => t.id === id); n++) id = base + '-' + n;
  return id;
};

export function TourList({ content, save, begin, busy }) {
  const [query, search] = useState(''), [filter, setFilter] = useState('All');
  const shown = content.tours.filter(
    (t) => [t.name, t.place, t.kind].join(' ').toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'All' || (filter === 'Adventure' ? t.level : filter === 'Hidden' ? !t.visible : filter === 'No price' ? !t.price : !t.level)),
  );
  const blank = {
    name: '', place: '', intro: '', days: 3, photo: 'andaman', region: 'India', kind: filter === 'Adventure' ? 'Hiking' : 'Beach',
    level: filter === 'Adventure' ? 'Moderate' : '', visible: true, plan: [],
  };
  const reorder = (i, n) => save({ ...content, tours: move(content.tours, i, n) }, 'Tour order saved');
  return (
    <>
      <div className="split"><h1>Tours</h1><button className="pill primary" onClick={() => begin(blank)}><Plus size={18} /> Add tour</button></div>
      <div className="controlRow">
        <label><Search size={18} /><input type="search" aria-label="Find a tour" placeholder="Search tours or places" value={query} onChange={(e) => search(e.target.value)} /></label>
        <select aria-label="Filter tours" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {['All', 'Holidays', 'Adventure', 'Hidden', 'No price'].map((k) => <option key={k} value={k}>{k === 'All' ? 'All tours' : k}</option>)}
        </select>
      </div>
      <div className="panel list">
        {shown.map((t) => {
          const i = content.tours.indexOf(t);
          return (
            <div className="tourRow" key={t.id}>
              <img src={thumb(t.photo)} alt="" loading="lazy" />
              <button className="tourName" onClick={() => begin(t)}>
                <strong>{t.name}</strong>
                <small>{t.level ? <MountainSnow size={14} /> : <Compass size={14} />}{t.kind} · {t.days} days · {priceText(t, indiaToday()).replace(' per person', '')} {t.hero && <Star size={14} fill="currentColor" aria-label="In the slideshow" />}</small>
              </button>
              <div className="row actions">
                <button className={'visibility ' + (t.visible ? 'live' : '')} disabled={busy} title={t.visible ? 'Hide this tour' : 'Publish this tour'}
                  onClick={() => save({ ...content, tours: content.tours.map((x) => (x === t ? { ...t, visible: !t.visible } : x)) }, t.name + (t.visible ? ' hidden' : ' published'))}>
                  {t.visible ? <Eye size={16} /> : <EyeOff size={16} />}{t.visible ? 'Visible' : 'Hidden'}
                </button>
                <button className="round" aria-label={'Edit ' + t.name} onClick={() => begin(t)}><Pencil size={17} /></button>
                <button className="round" aria-label={'Duplicate ' + t.name} title="Duplicate" onClick={() => begin({ ...structuredClone(t), id: undefined, name: (t.name + ' (copy)').slice(0, 90), visible: false, hero: '', video: '' })}><Copy size={16} /></button>
                {filter === 'All' && !query && (
                  <div className="order">
                    <button aria-label={'Move ' + t.name + ' up'} disabled={busy || !i} onClick={() => reorder(i, -1)}><ChevronUp size={18} /></button>
                    <button aria-label={'Move ' + t.name + ' down'} disabled={busy || i === content.tours.length - 1} onClick={() => reorder(i, 1)}><ChevronDown size={18} /></button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {!shown.length && <div className="noItems">No tours match this search.</div>}
      </div>
      <small>Starred tours appear in the homepage slideshow. The first six holidays appear on the homepage.</small>
    </>
  );
}
