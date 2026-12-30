'use client';
import { useEffect, useState, useRef } from 'react';
import {
  Map,
  Inbox,
  Settings2,
  Plus,
  Pencil,
  Eye,
  EyeOff,
  Trash2,
  Camera,
  Upload,
  Check,
  X,
  Search,
  MountainSnow,
  Compass,
  RefreshCw,
  Mail,
  Phone,
  LockKeyhole,
  ChevronUp,
  ChevronDown,
  Globe,
  Star,
  LogOut,
} from 'lucide-react';
import { defaults, thumb, photos, servicePhoto, servicePhotos, levels, kinds, regions } from '../content';
import './portal.css';

async function api(path = '', method = 'GET', data) {
  const upload = data instanceof Blob;
  const res = await fetch('/api/admin' + path, {
    method,
    headers: {
      'Content-Type': upload ? 'image/webp' : 'application/json',
      'x-portal-action': path === '/activate' ? 'activate' : 'edit',
    },
    body: upload ? data : JSON.stringify(data),
    cache: 'no-store',
  });
  let value;
  try {
    value = await res.json();
  } catch {
    throw new Error('The portal is unavailable. Refresh to try again.');
  }
  if (!res.ok) throw Object.assign(new Error(value.error || 'Request failed.'), { status: res.status });
  return value;
}

function Picker({ label, value, onChange, optional = false, choices = photos }) {
  const [open, toggle] = useState(false),
    [error, fail] = useState(''),
    [busy, set] = useState(false);
  const input = useRef(null);
  async function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    fail('');
    set(true);
    e.target.value = '';
    try {
      if (file.size > 24000000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw Error('Choose a JPG, PNG or WebP under 24 MB.');
      const img = await createImageBitmap(file);
      const scale = Math.min(1, 2100 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
      if (!blob || blob.type !== 'image/webp')
        throw Error('Please try another photo or use a browser with WebP support.');
      const r = await api('/photos', 'POST', blob);
      onChange(r.path);
      toggle(false);
    } catch (err) {
      fail(err.message);
    } finally {
      set(false);
    }
  }
  return (
    <div className="picker full">
      <div className="photoRow">
        {value ? <img src={thumb(value)} alt={label} /> : <Camera />}
        <div>
          <b>{label}</b>
          <div className="row">
            <button type="button" className="textBtn" onClick={() => toggle(!open)}>
              {open ? 'Close gallery' : 'Choose photo'}
            </button>
            <button type="button" disabled={busy} className="textBtn" onClick={() => input.current.click()}>
              <Upload size={15} />
              {busy ? 'Uploading…' : 'Upload'}
            </button>
            {optional && value && (
              <button type="button" className="textBtn danger" onClick={() => onChange('')}>
                Remove
              </button>
            )}
          </div>
        </div>
        <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} />
      </div>
      {open && (
        <div className="photoGrid">
          {choices.map((p) => (
            <button
              type="button"
              key={p}
              title={p}
              aria-pressed={value === p}
              onClick={() => {
                onChange(p);
                toggle(false);
              }}
            >
              <img src={thumb(p)} loading="lazy" alt={p} />
            </button>
          ))}
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

function TourForm({ item, save, cancel, pending, remove, message }) {
  const [t, edit] = useState({ ...item, lines: item.plan.join('\n') });
  const [warning, warn] = useState('');
  const set = (k, v) => edit((prev) => ({ ...prev, [k]: v }));
  const text = (k, label, max = 90) => (
    <label>
      {label}
      <input required maxLength={max} value={t[k] || ''} onChange={(e) => set(k, e.target.value)} />
    </label>
  );
  const photo = (k, label, optional) => (
    <Picker label={label} value={t[k]} onChange={(v) => set(k, v)} optional={optional} />
  );
  function submit(e) {
    e.preventDefault();
    const { lines, ...updated } = t;
    updated.plan = lines
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (updated.plan.length > t.days || updated.plan.some((d) => d.length > 650)) {
      warn('Use one line per day, up to 650 characters per line. Check the duration.');
      return;
    }
    if (!updated.id) updated.id = crypto.randomUUID();
    save(updated);
  }
  return (
    <form onSubmit={submit} className="panel editTour">
      <div className="split">
        <h2>{item.id ? 'Edit tour' : 'Add a tour'}</h2>
        <button type="button" className="round" aria-label="Cancel" onClick={cancel}>
          <X size={20} />
        </button>
      </div>
      <div className="formGrid">
        {text('name', 'Tour name')}
        {text('place', 'Destination or state')}
        <label>
          Section
          <select
            value={t.level ? 'adventure' : 'holidays'}
            onChange={(e) => set('level', e.target.value === 'adventure' ? 'Moderate' : '')}
          >
            <option value="holidays">Destinations</option>
            <option value="adventure">Adventure Tours</option>
          </select>
        </label>
        <label>
          Region
          <select value={t.region} onChange={(e) => set('region', e.target.value)}>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Tour type or activity
          <input
            list="activities"
            value={t.kind}
            required
            maxLength={45}
            onChange={(e) => set('kind', e.target.value)}
          />
          <datalist id="activities">
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </datalist>
        </label>
        <label>
          Duration in days
          <input
            type="number"
            required
            min={2}
            max={120}
            value={t.days || ''}
            onChange={(e) => set('days', Number(e.target.value))}
          />
        </label>
        {t.level && (
          <label className="full">
            Difficulty
            <select value={t.level} onChange={(e) => set('level', e.target.value)}>
              {levels.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        )}
        <label className="full">
          Trip introduction
          <textarea
            required
            maxLength={400}
            rows={3}
            value={t.intro}
            onChange={(e) => set('intro', e.target.value)}
          />
        </label>
        <label className="full">
          Itinerary, one line per day
          <textarea
            rows={6}
            value={t.lines}
            onChange={(e) => set('lines', e.target.value)}
            placeholder={'Arrive and check in.\nExplore the old town.'}
          />
        </label>
        {photo('photo', 'Main tour photo')}
        {photo('extra', 'Second photo', true)}
        <label className="tick full">
          <input
            type="checkbox"
            checked={!!t.hero}
            onChange={(e) => set('hero', e.target.checked ? t.photo : '')}
          />
          Feature in the homepage slideshow
        </label>
        {t.hero && (
          <>
            {text('headline', 'Slideshow headline', 30)}
            {text('location', 'Photo location', 65)}
            {photo('hero', 'Wide homepage photo')}
          </>
        )}
        <label className="tick full">
          <input type="checkbox" checked={t.visible} onChange={(e) => set('visible', e.target.checked)} />
          Show on the website
        </label>
      </div>
      {(warning || message) && (
        <div className="error" role="alert">
          {message || warning}
        </div>
      )}
      <div className="saveBar row">
        {item.id && (
          <button
            type="button"
            className="textBtn danger"
            onClick={() => {
              if (
                confirm(
                  'Remove this tour from the catalogue? You can hide it instead by clearing “Show on the website”.',
                )
              )
                remove(item.id);
            }}
          >
            <Trash2 size={17} /> Delete
          </button>
        )}
        <button type="button" className="pill outline" onClick={cancel}>
          Cancel
        </button>
        <button className="pill primary" disabled={pending}>
          <Check size={17} />
          {pending ? 'Saving…' : 'Save tour'}
        </button>
      </div>
    </form>
  );
}

function Settings({ content, save, pending, message }) {
  const [s, set] = useState(() => ({
    ...content,
    services: content.services.map((service) => ({ ...service, photo: servicePhoto(service) })),
  }));
  const { info, services } = s;
  const field = (k, v) => set((old) => ({ ...old, info: { ...old.info, [k]: v } }));
  const photo = (k, label) => <Picker label={label} value={info[k]} onChange={(v) => field(k, v)} />;
  const update = (i, v) =>
    set((old) => ({ ...old, services: old.services.map((svc, j) => (i === j ? { ...svc, ...v } : svc)) }));
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        save(s);
      }}
    >
      <h2>Contact & website content</h2>
      <div className="formGrid">
        {[
          ['phone', 'Phone'],
          ['second', 'Second phone'],
          ['email', 'Email'],
          ['address', 'Office address'],
          ['title', 'About us heading'],
          ['about', 'About us text'],
          ['adventureTitle', 'Adventure heading'],
          ['adventureText', 'Adventure introduction'],
        ].map(([k, title], i) => (
          <label key={k} className={i >= 2 ? 'full' : ''}>
            {title}
            {i === 5 || i === 7 ? (
              <textarea
                required
                rows={4}
                maxLength={850}
                value={info[k]}
                onChange={(e) => field(k, e.target.value)}
              />
            ) : (
              <input
                required
                type={i === 2 ? 'email' : i <= 1 ? 'tel' : 'text'}
                value={info[k]}
                maxLength={i <= 1 ? 24 : i === 3 ? 250 : 110}
                onChange={(e) => field(k, e.target.value)}
              />
            )}
          </label>
        ))}
        {photo('aboutPhoto', 'About us photo')}
        {photo('adventurePhoto', 'Adventure banner')}
      </div>
      <h3>Services</h3>
      {services.map((svc, i) => (
        <div className="serviceEdit" key={i}>
          <div>
            <Picker
              label="Service photo"
              choices={[...servicePhotos, ...photos]}
              value={servicePhoto(svc)}
              onChange={(photo) => update(i, { photo })}
            />
            <input
              aria-label={'Service ' + (i + 1)}
              value={svc.title}
              required
              maxLength={80}
              onChange={(e) => update(i, { title: e.target.value })}
            />
            <textarea
              aria-label={'Service description ' + (i + 1)}
              value={svc.text}
              required
              maxLength={800}
              onChange={(e) => update(i, { text: e.target.value })}
            />
          </div>
          <button
            type="button"
            aria-label={'Remove ' + svc.title}
            className="round"
            onClick={() => set({ ...s, services: services.filter((_, j) => i !== j) })}
          >
            <Trash2 size={17} />
          </button>
        </div>
      ))}
      <button
        className="textBtn"
        type="button"
        onClick={() => set({ ...s, services: [...services, { title: '', text: '' }] })}
      >
        <Plus size={17} />
        Add service
      </button>
      {message && (
        <div className="error" role="alert">
          {message}
        </div>
      )}
      <div className="saveBar row">
        <button disabled={pending} className="pill primary">
          <Check size={17} />
          Save changes
        </button>
      </div>
    </form>
  );
}

function Enquiries({ requests, change, reload, busy, mail }) {
  const [filter, setFilter] = useState('All');
  const shown = requests.filter((r) => filter === 'All' ? r.status !== 'Spam' : r.status === filter);
  const statuses = ['New', 'Contacted', 'Quoted', 'Closed', 'Spam'];
  return (
    <>
      <div className="split">
        <h1>Enquiries</h1>
        <button className="pill outline" onClick={reload} disabled={busy}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
      <p className={'mailState' + (mail.on ? '' : ' off')}>
        {mail.on
          ? 'Email alerts are on. New enquiries are sent to ' + mail.to + '.'
          : 'Email alerts are off. New enquiries are saved here, but nobody is emailed. Your developer can connect an email provider; see the README.'}
      </p>
      <div className="row filtersAdmin">
        {['All', ...statuses].map((status) => (
          <button key={status} aria-pressed={status === filter} onClick={() => setFilter(status)}>
            {status}
          </button>
        ))}
      </div>
      {shown.length === 0 && (
        <div className="panel noItems">
          <Inbox size={35} />
          <h3>No {filter === 'All' ? '' : filter.toLowerCase()} enquiries</h3>
          <p>Trip requests submitted through the website will appear here.</p>
        </div>
      )}
      {shown.map(({ id, status, added, customer: c }) => (
        <article className="panel enquiryCard" key={id}>
          <div className="split">
            <div>
              <small>{new Date(added).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</small>
              <h3>
                {c.name} · {c.destination}
              </h3>
            </div>
            <select
              disabled={busy}
              value={status}
              aria-label={'Status for ' + c.name}
              onChange={(e) => change(id, e.target.value)}
            >
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <p>
            {[
              c.city,
              c.people + (c.people === '1' ? ' traveller' : ' travellers'),
              c.type,
              c.start && 'From ' + c.start,
              c.end && 'Until ' + c.end,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {c.notes && <p>{c.notes}</p>}
          <div className="row">
            <a className="textBtn" href={'tel:' + c.phone}>
              <Phone size={16} />
              {c.phone}
            </a>
            {c.email && (
              <a className="textBtn" href={'mailto:' + c.email}>
                <Mail size={16} />
                {c.email}
              </a>
            )}
          </div>
        </article>
      ))}
    </>
  );
}

export default function Portal() {
  const [state, setState] = useState('loading'),
    [content, setContent] = useState(defaults),
    [rev, setRev] = useState(0),
    [requests, setRequests] = useState([]),
    [mail, setMail] = useState({ on: false, to: '' });
  const [section, setSection] = useState('Tours'),
    [edit, setEdit] = useState(null),
    [query, search] = useState(''),
    [filter, setFilter] = useState('All');
  const [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [notice, setNotice] = useState('');
  const timer = useRef(null);
  function notify(text) {
    setNotice(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(''), 3300);
  }
  async function load() {
    wait(true);
    fail('');
    try {
      const r = await api();
      if (r.activate) {
        setState('activate');
        return;
      }
      setContent(r.content || defaults);
      setRequests(r.enquiries);
      setMail({ on: r.mail, to: r.recipient });
      setRev(r.revision);
      setState('ready');
    } catch (e) {
      setState(e.status === 401 ? 'login' : e.status === 403 ? 'denied' : 'failed');
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    load();
    return () => clearTimeout(timer.current);
  }, []);
  async function activate() {
    wait(true);
    try {
      await api('/activate', 'POST', {});
      await load();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  async function save(next, notice = 'Changes saved') {
    if (busy) return;
    if (!next.tours.some((t) => t.visible && !t.level)) {
      fail('Keep at least one regular holiday visible.');
      return;
    }
    wait(true);
    fail('');
    try {
      const r = await api('/content', 'PUT', { revision: rev, content: next });
      setContent(next);
      setRev(r.revision);
      setEdit(null);
      notify(notice);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  async function status(id, status) {
    wait(true);
    fail('');
    try {
      await api('/enquiry', 'PATCH', { id, status });
      setRequests(requests.map((r) => (r.id === id ? { ...r, status } : r)));
      notify('Status updated');
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function move(id, n) {
    const tours = [...content.tours],
      i = tours.findIndex((t) => t.id === id);
    if (!tours[i + n]) return;
    [tours[i + n], tours[i]] = [tours[i], tours[i + n]];
    save({ ...content, tours }, 'Tour order saved');
  }
  function begin(t) {
    setEdit(t);
    fail('');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function saveTour(t) {
    const tours = content.tours.some((s) => s.id === t.id)
      ? content.tours.map((s) => (s.id === t.id ? t : s))
      : [t, ...content.tours];
    setFilter('All');
    search('');
    return save({ ...content, tours }, t.visible ? 'Tour published' : 'Tour saved and hidden');
  }
  const shown = content.tours.filter(
    (t) =>
      [t.name, t.place, t.kind].join(' ').toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'All' ||
        (filter === 'Adventure' ? t.level : filter === 'Hidden' ? !t.visible : !t.level)),
  );
  const newItems = requests.filter((r) => r.status === 'New').length;
  return (
    <main className="portal">
      <div className="deskTop">
        <div className="deskWrap split">
          <a href="/" className="logo">
            <img width="1280" height="290" src="/impresario.webp" alt="Impresario Tours & Travels" />
          </a>
          <div className="row">
            <a href="/" target="_blank" rel="noreferrer" className="textBtn">
              <Globe size={17} />
              View site
            </a>
            {state === 'ready' && (
              <a
                className="round"
                title="Sign out"
                aria-label="Sign out"
                target="_top"
                href="/signout-with-chatgpt?return_to=%2F"
              >
                <LogOut size={18} />
              </a>
            )}
          </div>
        </div>
      </div>
      {state !== 'ready' ? (
        <section className="gate">
          <div className="gateCopy">
            <LockKeyhole size={30} />
            <h1>Travel desk</h1>
            {state === 'loading' ? (
              <p>Opening the portal…</p>
            ) : (
              <>
                {state === 'activate' && (
                  <>
                    <p>
                      Set up the admin portal with your signed-in account. Activate it while your site is
                      private. Only this account will be able to edit trips and read enquiries.
                    </p>
                    <button disabled={busy} className="pill primary" onClick={activate}>
                      Activate portal
                    </button>
                  </>
                )}
                {error && <p role="alert">{error}</p>}
                {state === 'login' && (
                  <a
                    className="pill primary"
                    target="_top"
                    href="/signin-with-chatgpt?return_to=%2Fadmin%2F"
                  >
                    Sign in with ChatGPT
                  </a>
                )}
                {state === 'failed' && (
                  <button className="pill primary" onClick={load}>
                    Retry
                  </button>
                )}
                {state === 'denied' && (
                  <a className="textBtn" target="_top" href="/signout-with-chatgpt?return_to=%2Fadmin%2F">
                    Sign out
                  </a>
                )}
              </>
            )}
          </div>
          <img alt="" src="/images/railay-sm.webp" />
        </section>
      ) : (
        <div className="deskWrap desk">
          <aside>
            <h2>Travel desk</h2>
            <nav>
              {[
                ['Tours', Map],
                ['Enquiries', Inbox],
                ['Website', Settings2],
              ].map(([s, Icon]) => (
                <button
                  key={s}
                  aria-pressed={s === section}
                  onClick={() => {
                    if (edit && !confirm('Leave this tour without saving?')) return;
                    setEdit(null);
                    fail('');
                    setSection(s);
                  }}
                >
                  <Icon size={19} />
                  {s}
                  {s === 'Enquiries' && newItems > 0 && <b>{newItems}</b>}
                </button>
              ))}
            </nav>
          </aside>
          <div className="workspace">
            {notice && (
              <div role="status" className="notice">
                <Check size={18} />
                {notice}
              </div>
            )}
            {error && !edit && section !== 'Website' && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            {section === 'Enquiries' ? (
              <Enquiries requests={requests} change={status} reload={load} busy={busy} mail={mail} />
            ) : section === 'Website' ? (
              <Settings content={content} save={(next) => save(next)} pending={busy} message={error} />
            ) : edit ? (
              <TourForm
                item={edit}
                save={saveTour}
                message={error}
                pending={busy}
                cancel={() => begin(null)}
                remove={(id) =>
                  save({ ...content, tours: content.tours.filter((s) => s.id !== id) }, 'Tour removed')
                }
              />
            ) : (
              <>
                <div className="split">
                  <h1>Tours</h1>
                  <button
                    className="pill primary"
                    onClick={() =>
                      begin({
                        name: '',
                        place: '',
                        intro: '',
                        days: 3,
                        photo: 'andaman',
                        region: 'India',
                        kind: filter === 'Adventure' ? 'Hiking' : 'Beach',
                        level: filter === 'Adventure' ? 'Moderate' : '',
                        visible: true,
                        plan: [],
                      })
                    }
                  >
                    <Plus size={18} />
                    Add tour
                  </button>
                </div>
                <div className="controlRow">
                  <label>
                    <Search size={18} />
                    <input
                      type="search"
                      aria-label="Find a tour"
                      placeholder="Search tours or places"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Filter tours"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    {['All', 'Holidays', 'Adventure', 'Hidden'].map((k) => (
                      <option key={k} value={k}>
                        {k === 'All' ? 'All tours' : k}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="panel list">
                  {shown.map((t) => {
                    const i = content.tours.findIndex((x) => x.id === t.id);
                    return (
                      <div className="tourRow" key={t.id}>
                        <img src={thumb(t.photo)} alt="" loading="lazy" />
                        <button className="tourName" onClick={() => begin(t)}>
                          <strong>{t.name}</strong>
                          <small>
                            {t.level ? <MountainSnow size={14} /> : <Compass size={14} />}
                            {t.kind} · {t.days} days {t.hero && <Star size={14} fill="currentColor" />}
                          </small>
                        </button>
                        <div className="row actions">
                          <button
                            className={'visibility ' + (t.visible ? 'live' : '')}
                            disabled={busy}
                            title={t.visible ? 'Hide this tour' : 'Publish this tour'}
                            onClick={() => saveTour({ ...t, visible: !t.visible })}
                          >
                            {t.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                            {t.visible ? 'Visible' : 'Hidden'}
                          </button>
                          <button className="round" aria-label={'Edit ' + t.name} onClick={() => begin(t)}>
                            <Pencil size={17} />
                          </button>
                          {filter === 'All' && !query && (
                            <div className="order">
                              <button title="Move up" disabled={busy || !i} onClick={() => move(t.id, -1)}>
                                <ChevronUp size={18} />
                              </button>
                              <button
                                title="Move down"
                                disabled={busy || i === content.tours.length - 1}
                                onClick={() => move(t.id, 1)}
                              >
                                <ChevronDown size={18} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {!shown.length && <div className="noItems">No tours match this search.</div>}
                </div>
                <small>
                  Starred tours appear in the homepage slideshow. Change the order with the up and down
                  controls.
                </small>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
