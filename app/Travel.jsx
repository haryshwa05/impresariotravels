'use client';
import { useState, useEffect, useRef, useId } from 'react';
import {
  Building2, Fish, Landmark, Layers, Sailboat, Umbrella, Waves,
  CalendarDays,
  Heart,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  MapPin,
  Search,
  Send,
  Map,
  Compass,
  Clock3,
  Footprints,
  Mountain,
  MountainSnow,
  Plane,
  BedDouble,
  CarFront,
  BookOpenCheck,
  BadgeCheck,
  Phone,
  CircleCheck,
  SlidersHorizontal,
  Globe2,
  Backpack,
  Share2,
  Check,
} from 'lucide-react';
import { defaults, imagePath, thumb, regions, servicePhoto } from './content';
import './travel.css';

const weeks = ['1–3 days', '4–6 days', '7+ days'];
const range = (t) => weeks[t.days <= 3 ? 0 : t.days <= 6 ? 1 : 2];
const empty = { place: '', kind: '', duration: '' };
const unique = (xs) => [...new Set(xs)].sort();
const duration = (t) => t.days + ' days / ' + (t.days - 1) + ' nights';
const tel = (p) => 'tel:' + p.replace(/[^\d+]/g, '');
const fileKey = 'impresario.saved.v1';

// Override the original catalogue artwork only on the homepage. Respect edits in the portal.
const homeArt = {
  manali: { hero: 'manali', photo: 'valley' },
  dubai: { hero: 'dubai', photo: 'dubai' },
};
function homeImage(t, field) {
  return t[field] && homeArt[t.id]?.[field] === t[field] ? 'home-' + t.id : t[field];
}

function Photo({ name, alt = '', large = false, eager = false, ...props }) {
  if (!name) return null;
  const responsive = large && (name === 'home-manali' || name === 'home-dubai');
  return (
    <picture {...props}>
      {large && !responsive && <source media="(max-width: 740px)" srcSet={thumb(name)} />}
      <img
        src={large ? imagePath(name) : thumb(name)}
        srcSet={responsive ? [thumb(name) + ' 1000w', imagePath(name + '-md') + ' 1680w',
          imagePath(name) + ' 2480w'].join(', ') : undefined}
        sizes={responsive ? '(max-width: 900px) 900px, 100vw' : undefined}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
        decoding="async"
      />
    </picture>
  );
}

function Header({ page, plan, count, showSaved }) {
  const [menu, setMenu] = useState(false),
    [drop, setDrop] = useState(false);
  const nav = useRef(null);
  useEffect(() => {
    const away = (e) => {
      if (!nav.current?.contains(e.target) || e.key === 'Escape') {
        setMenu(false);
        setDrop(false);
      }
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', away);
    };
  }, []);
  function close() {
    setDrop(false);
    setMenu(false);
  }
  return (
    <header ref={nav} className="mast">
      <div className="bar wrap">
        <a href="/" aria-label="Impresario home" className="logo">
          <img src="/impresario.webp" alt="Impresario Tours & Travels" width="1280" height="290" />
        </a>
        <nav className={'nav ' + (menu ? 'visible' : '')} id="nav" aria-label="Main">
          <a href="/" className={page === 'home' ? 'current' : ''} onClick={close}>
            Home
          </a>
          <div className="navdrop">
            <button
              type="button"
              className={page === 'destinations' ? 'current' : ''}
              aria-expanded={drop}
              onClick={() => setDrop(!drop)}
            >
              Destinations <ChevronDown size={15} />
            </button>
            {drop && (
              <div className="submenu">
                <a href="/destinations/" onClick={close}>
                  <Compass /> All destinations
                </a>
                <a href="/destinations/?region=India" onClick={close}>
                  <MapPin /> Within India
                </a>
                <a href="/destinations/?region=International" onClick={close}>
                  <Globe2 /> International
                </a>
              </div>
            )}
          </div>
          <a href="/adventure-tours/" className={page === 'adventure' ? 'current' : ''} onClick={close}>
            Adventure Tours
          </a>
          <a href="/#services" onClick={close}>
            Services
          </a>
          <a href="/#about" onClick={close}>
            About Us
          </a>
          <a href="#contact" onClick={close}>
            Contact
          </a>
        </nav>
        <div className="tools">
          <button
            aria-label={'Saved trips, ' + count}
            className="heart"
            onClick={() => {
              close();
              showSaved();
            }}
          >
            <Heart size={22} />
            {count > 0 && <span>{count}</span>}
          </button>
          <button
            className="pill action"
            onClick={() => {
              close();
              plan();
            }}
          >
            Plan a Trip <Send size={17} />
          </button>
          <button
            className="hamburger round"
            aria-label={menu ? 'Close menu' : 'Open menu'}
            aria-expanded={menu}
            aria-controls="nav"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Trail() {
  return (
    <svg className="trail" viewBox="0 0 146 54" aria-hidden="true" fill="none">
      <path
        d="M2 43C30 54 78 50 79 25C80 4 48 17 62 31C73 43 106 32 122 15"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeDasharray="4 5.4"
        strokeLinecap="round"
      />
      <path
        d="M143 3c-2-1-4 0-6 2l-5 5-13-2-2 2 10 5-5 6-5-1-1.5 1.5 6 3 3 6 1.7-1.7-1-5 6-5 5 10 2-2-2-13 5-5c2-2 3-4 1.8-5.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

function Hero({ tours, open, plan }) {
  const picks = tours.filter((t) => t.hero && t.headline);
  const slides = picks.length ? picks : tours.slice(0, 4);
  const [active, set] = useState(0);
  const start = useRef(null);
  const pos = active % slides.length,
    t = slides[pos];
  if (!t)
    return (
      <div className="blank">
        <h1>Plan a tailor-made trip</h1>
        <button className="pill primary" onClick={() => plan()}>
          Talk to our team
        </button>
      </div>
    );
  const go = (n) => set((pos + n + slides.length) % slides.length);
  const title = t.headline || t.name;
  const scene = homeImage(t, 'hero') || homeImage(t, 'photo');
  return (
    <section
      aria-label="Featured holidays"
      aria-roledescription="carousel"
      className="hero"
      onTouchStart={(e) => (start.current = [e.touches[0].clientX, e.touches[0].clientY])}
      onTouchEnd={(e) => {
        if (!start.current) return;
        const dx = e.changedTouches[0].clientX - start.current[0],
          dy = e.changedTouches[0].clientY - start.current[1];
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) go(dx < 0 ? 1 : -1);
      }}
    >
      <Photo
        key={scene}
        className={'scene scene-' + t.id + (scene === 'home-' + t.id ? ' homepageArt' : '')}
        name={scene}
        large
        eager
      />
      <div className="shade" />
      <div className="heroInside wrap" aria-live="polite">
        <div className="heroCopy" key={t.id}>
          <div className="discover">
            <span>Discover</span>
            <Trail />
          </div>
          <h1 className={title.length > 13 ? 'long' : title.length > 9 ? 'mid' : ''}>{title}</h1>
          <p>{t.intro}</p>
          <button className="pill light" onClick={() => open(t)}>
            <Compass size={20} /> Explore Tour
          </button>
        </div>
        <div className="heroBottom">
          {slides.length > 1 && (
            <div className="slider">
              <button className="round" onClick={() => go(-1)} aria-label="Previous destination">
                <ChevronLeft />
              </button>
              <button className="round" onClick={() => go(1)} aria-label="Next destination">
                <ChevronRight />
              </button>
              <span>{String(pos + 1).padStart(2, '0')}</span>
              <div className="meter">
                {slides.map((s, i) => (
                  <button
                    key={s.id}
                    aria-current={i === pos}
                    onClick={() => set(i)}
                    aria-label={'Show ' + (s.headline || s.name)}
                  />
                ))}
              </div>
              <span>{String(slides.length).padStart(2, '0')}</span>
            </div>
          )}
          <div className="location">
            <MapPin size={17} />
            {t.location || t.place}
          </div>
        </div>
      </div>
    </section>
  );
}

const optionIcons = {
  Beach: Umbrella, Mountains: MountainSnow, 'City break': Building2, Culture: Landmark,
  Hiking: Footprints, Trekking: Backpack, Rafting: Waves, 'Scuba diving': Fish, Kayaking: Sailboat,
};

// Keep focus on the combobox while moving through its list. Only commit a choice on selection.
function Finder({ tours, filters, onFind, adventure, home }) {
  const [values, set] = useState(filters);
  const [expanded, expand] = useState(null);
  const [cursor, highlight] = useState(0);
  const form = useRef(null);
  const list = useRef(null);
  const typing = useRef({ text: '', time: 0 });
  const id = useId();
  const fields = [
    ['place', MapPin, 'Destination', 'Where to?', 'All destinations', unique(tours.map((t) => t.place))],
    ['kind', adventure ? Footprints : Backpack, adventure ? 'Activity' : 'Tour type',
      adventure ? 'Any activity' : 'All tour types', adventure ? 'Any activity' : 'All tour types',
      unique(tours.map((t) => t.kind))],
    ['duration', CalendarDays, 'Duration', 'Any duration', 'Any duration', weeks],
  ];
  const field = fields.find(([key]) => key === expanded);
  const choices = field ? ['', ...field[5]] : [];
  const active = Math.min(cursor, choices.length - 1);

  useEffect(() => {
    set(filters);
    expand(null);
  }, [filters]);

  useEffect(() => {
    if (!expanded) return;
    const dismiss = (event) => {
      if (!form.current?.contains(event.target)) expand(null);
    };
    document.addEventListener('pointerdown', dismiss);
    const menu = list.current;
    const bottom = menu.getBoundingClientRect().bottom;
    if (bottom > window.innerHeight - 16) {
      const top = form.current.getBoundingClientRect().top;
      const delta = Math.min(bottom - window.innerHeight + 16, top - 92);
      if (delta > 0) window.scrollBy({ top: delta });
    }
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [expanded]);

  useEffect(() => {
    const menu = list.current;
    const item = menu?.children[active];
    if (!item) return;
    const top = item.offsetTop - 6;
    const bottom = item.offsetTop + item.offsetHeight + 6;
    if (top < menu.scrollTop) menu.scrollTop = top;
    else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
  }, [active, expanded]);

  function show(key, options) {
    typing.current = { text: '', time: 0 };
    expand(key);
    highlight(Math.max(0, options.indexOf(values[key])));
  }

  function choose(value) {
    set((previous) => ({ ...previous, [expanded]: value }));
    expand(null);
  }

  function navigate(e, key, options) {
    const open = key === expanded;
    if (e.key === 'Tab') { expand(null); return; }
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      if (open) { e.preventDefault(); expand(null); }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open) choose(options[active]);
      else show(key, options);
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      if (!open) show(key, options);
      if (e.key === 'Home') highlight(0);
      else if (e.key === 'End') highlight(options.length - 1);
      else if (open) highlight(Math.max(0, Math.min(options.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))));
      return;
    }
    if (e.key.length !== 1 || e.altKey) return;
    e.preventDefault();
    if (!open) show(key, options);
    const now = Date.now();
    const prefix = (now - typing.current.time < 650 ? typing.current.text : '') + e.key.toLowerCase();
    const match = options.findIndex((v) => v.toLowerCase().startsWith(prefix));
    typing.current = { text: prefix, time: now };
    if (match !== -1) highlight(match);
  }

  return (
    <form
      ref={form}
      className="finder wrap"
      role="search"
      aria-label="Find a tour"
      onSubmit={(e) => {
        e.preventDefault();
        expand(null);
        onFind(values);
      }}
    >
      {fields.map(([key, Icon, label, placeholder, , items]) => (
        <button key={key} type="button" className="finderField" role="combobox"
          aria-label={label} aria-describedby={id + key} aria-expanded={expanded === key}
          aria-controls={expanded === key ? id + '-options' : undefined}
          aria-activedescendant={expanded === key ? id + '-item-' + active : undefined}
          onBlur={() => { if (expanded === key) expand(null); }}
          onKeyDown={(e) => navigate(e, key, ['', ...items])}
          onClick={(e) => {
            e.currentTarget.focus({ preventScroll: true });
            if (expanded === key) expand(null);
            else show(key, ['', ...items]);
          }}
        >
          <span className="finderIcon"><Icon size={21} /></span>
          <span className="selectBody">
            <strong>{label}</strong>
            <span id={id + key} className={'selectText' + (values[key] ? ' picked' : '')}>
              {values[key] || placeholder}
            </span>
          </span>
          <ChevronDown className="selectChev" size={17} />
        </button>
      ))}
      {field && (
        <div key={expanded} id={id + '-options'} ref={list} role="listbox" aria-label={field[2]}
          className={'finderList list-' + expanded} onMouseDown={(e) => e.preventDefault()}>
          {choices.map((value, index) => {
            const destination = expanded === 'place' && value && tours.find((t) => t.place === value);
            const Icon = !value ? (expanded === 'place' ? Globe2 : Layers) :
              expanded === 'kind' ? optionIcons[value] || Compass : CalendarDays;
            const selected = values[expanded] === value;
            return (
              <div key={value} role="option" id={id + '-item-' + index} aria-selected={selected}
                className={index === active ? 'highlight' : undefined}
                onClick={() => choose(value)}>
                {destination ?
                  <Photo name={home ? homeImage(destination, 'photo') : destination.photo} /> :
                  <Icon size={18} aria-hidden="true" />}
                <span>{value || field[4]}</span>
                {selected && <Check className="choiceCheck" size={18} aria-hidden="true" />}
              </div>
            );
          })}
        </div>
      )}
      <button className="pill primary search" type="submit">
        <Search size={20} />
        Search Tours
      </button>
    </form>
  );
}

function Card({ t, open, saved, toggle, homepage }) {
  return (
    <article className="card">
      <button className="cardLink" onClick={() => open(t)} aria-label={'View ' + t.name}>
        <div className="cardPhoto">
          <Photo name={homepage ? homeImage(t, 'photo') : t.photo} />
          <span className="chip">{t.kind}</span>
        </div>
        <div className="cardBody">
          <div className="fine">
            <MapPin size={15} />
            {t.place}
          </div>
          <h3>{t.name}</h3>
          <div className="fine">
            <Clock3 size={16} />
            {duration(t)}
            {t.level && (
              <>
                <i />
                <Mountain size={16} />
                {t.level}
              </>
            )}
          </div>
        </div>
      </button>
      <button
        type="button"
        className={'save round ' + (saved ? 'saved' : '')}
        onClick={() => toggle(t.id)}
        aria-pressed={saved}
        aria-label={(saved ? 'Unsave ' : 'Save ') + t.name}
      >
        <Heart size={19} fill={saved ? 'currentColor' : 'none'} />
      </button>
    </article>
  );
}

function Services({ info, services, plan }) {
  const icons = {
    'service-flights': Plane,
    'service-stays': BedDouble,
    'service-transport': CarFront,
    'service-guides': Map,
    'service-visa': BookOpenCheck,
    'service-planning': BadgeCheck,
  };
  return (
    <>
      {services.length > 0 && (
        <section id="services" className="services wrap" aria-labelledby="services-heading">
          <div className="serviceIntro">
            <div>
              <div className="kicker">Our services</div>
              <h2 id="services-heading">From takeoff to touchdown.</h2>
            </div>
            <button className="pill primary" onClick={() => plan()}>
              Plan a Trip <Send size={17} />
            </button>
          </div>
          <div className="serviceGrid">
            {services.map((s, i) => {
              const photo = servicePhoto(s);
              const Icon = icons[servicePhoto({ title: s.title })] || Compass;
              return (
                <article className="service" key={i}>
                  <Photo name={photo} />
                  <h3><Icon size={22} aria-hidden="true" />{s.title}</h3>
                  <p>{s.text}</p>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <section className="story" id="about">
        <div className="wrap about">
          <Photo name={info.aboutPhoto} large alt="A destination from our holiday collection" />
          <div>
            <div className="kicker">About Impresario</div>
            <h2>{info.title}</h2>
            <p>{info.about}</p>
            <a className="inline" href={tel(info.phone)}>
              <Phone size={19} />
              {info.phone}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}

function Footer({ info, plan }) {
  return (
    <footer id="contact">
      <div className="wrap">
        <div className="footMain">
          <div>
            <div className="kicker">Get in touch</div>
            <h2>Where to next?</h2>
            <button className="pill light" onClick={() => plan()}>
              Start planning <Send size={17} />
            </button>
          </div>
          <div>
            <h3>Talk to us</h3>
            <a href={tel(info.phone)}>{info.phone}</a>
            <a href={tel(info.second)}>{info.second}</a>
            <a href={'mailto:' + info.email}>{info.email}</a>
          </div>
          <div>
            <h3>Visit our office</h3>
            <p>{info.address}</p>
            <a
              href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(info.address)}
              target="_blank"
              rel="noreferrer"
            >
              Get directions
            </a>
          </div>
        </div>
        <div className="footBar">
          <span>© {new Date().getFullYear()} Impresario Tours & Travels</span>
          <a href="/destinations/">Destinations</a>
          <a href="/adventure-tours/">Adventure Tours</a>
          <a href="/admin/">Staff login</a>
        </div>
      </div>
    </footer>
  );
}

function Sheet({ children, label, onClose, wide = false }) {
  const d = useRef(null);
  useEffect(() => {
    const dialog = d.current;
    dialog.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <dialog
      ref={d}
      className={'sheet ' + (wide ? 'wide' : '')}
      aria-label={label}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === d.current) onClose();
      }}
    >
      <div className="sheetInner">
        <button aria-label="Close" className="round close" onClick={onClose}>
          <X size={22} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

function Tour({ t, plan, saved, toggle }) {
  const [copied, copy] = useState(false);
  const [url, manual] = useState('');
  async function share() {
    const link = location.origin + '/?tour=' + encodeURIComponent(t.id);
    try {
      await navigator.clipboard.writeText(link);
      copy(true);
    } catch {
      manual(link);
    }
  }
  return (
    <>
      <div className="gallery">
        <Photo name={t.photo} large eager />
        {t.extra && <Photo name={t.extra} large />}
      </div>
      <div className="sheetText">
        <div className="kicker">
          {t.place} · {t.kind}
        </div>
        <h2>{t.name}</h2>
        <div className="fine">
          <CalendarDays size={18} />
          {duration(t)}{' '}
          {t.level && (
            <>
              <i />
              <Mountain size={18} />
              {t.level}
            </>
          )}
        </div>
        <p>{t.intro}</p>
        {t.plan?.length > 0 && (
          <>
            <h3>Suggested itinerary</h3>
            <ol className="itinerary">
              {t.plan.map((day, i) => (
                <li key={i}>
                  <b>Day {i + 1}</b>
                  <span>{day}</span>
                </li>
              ))}
            </ol>
          </>
        )}
        <small>
          Our team will confirm the route, availability and price for your dates.
          {t.level ? ' Activities depend on local conditions, permits and operator requirements.' : ''}
        </small>
        {url && <input aria-label="Tour link" readOnly value={url} onFocus={(e) => e.target.select()} />}
      </div>
      <div className="sheetBottom">
        <button className="pill primary" onClick={() => plan(t)}>
          Enquire about this trip
        </button>
        <button
          aria-label={saved ? 'Remove from saved trips' : 'Save trip'}
          aria-pressed={saved}
          className={'round ' + (saved ? 'saved' : '')}
          onClick={() => toggle(t.id)}
        >
          <Heart fill={saved ? 'currentColor' : 'none'} size={20} />
        </button>
        <button
          title="Copy trip link"
          aria-label={copied ? 'Link copied' : 'Copy trip link'}
          className="round"
          onClick={share}
        >
          {copied ? <Check size={20} /> : <Share2 size={20} />}
        </button>
      </div>
    </>
  );
}

function Enquiry({ tour, info, tours, done }) {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    [success, ok] = useState(false),
    [start, setStart] = useState('');
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    fail('');
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw Error(data.error || 'Please check your details.');
      ok(true);
    } catch (err) {
      fail(
        err instanceof SyntaxError || err instanceof TypeError
          ? 'Couldn’t send the enquiry. Please try again or call ' + info.phone + '.'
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
        <h2>Enquiry received</h2>
        <p>Thank you. Our Chennai team will use your contact details to follow up on your trip.</p>
        <button className="pill primary" onClick={done}>
          Done
        </button>
      </div>
    );
  return (
    <div className="sheetText">
      <div className="kicker">Trip enquiry</div>
      <h2>Plan your trip</h2>
      <form onSubmit={submit} className="formGrid">
        <label>
          Full name *
          <input name="name" autoComplete="name" placeholder="Your name" maxLength={90} required />
        </label>
        <label>
          City of residence
          <input name="city" autoComplete="address-level2" placeholder="Your city" maxLength={80} />
        </label>
        <label>
          Phone / WhatsApp *
          <input
            type="tel"
            name="phone"
            placeholder="+91"
            autoComplete="tel"
            required
            minLength={7}
            maxLength={24}
          />
        </label>
        <label>
          Email *
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            maxLength={150}
          />
        </label>
        <label className="full">
          Where would you like to go? *
          <input
            name="destination"
            list="places"
            required
            defaultValue={tour?.name}
            maxLength={135}
            placeholder="Destination or tour"
          />
          <datalist id="places">
            {tours.map((t) => (
              <option key={t.id} value={t.name} />
            ))}
          </datalist>
        </label>
        <label>
          Departure date
          <input type="date" name="start" min={today} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label>
          Return date
          <input type="date" name="end" min={start || today} />
        </label>
        <label>
          Travellers *<input name="people" type="number" min="1" max="1000" defaultValue={2} required />
        </label>
        <label>
          Holiday type
          <select name="type" defaultValue={tour?.level ? 'Adventure' : ''}>
            {['', 'Family', 'Friends', 'Honeymoon', 'Solo', 'Adventure', 'Corporate', 'Other'].map((v) => (
              <option key={v} value={v}>
                {v || 'Select type'}
              </option>
            ))}
          </select>
        </label>
        <label className="full">
          Anything else?
          <textarea
            name="notes"
            rows={2}
            maxLength={1500}
            placeholder="Budget, interests or special requests"
          />
        </label>
        <small className="full">
          Impresario will use these details to respond to your enquiry. This doesn’t reserve a booking.
        </small>
        {error && (
          <div className="error full" role="alert">
            {error}
          </div>
        )}
        <button className="pill primary full" disabled={busy}>
          {busy ? 'Sending…' : 'Send enquiry'} <Send size={17} />
        </button>
      </form>
    </div>
  );
}

export default function Travel({ page }) {
  const home = page === 'home',
    adventure = page === 'adventure';
  const [data, setData] = useState(defaults),
    [saved, save] = useState([]),
    [modal, setModal] = useState(null);
  const [filters, setFilters] = useState(empty),
    [tab, setTab] = useState('All'),
    [searched, search] = useState(false);
  const [limit, setLimit] = useState(home ? 6 : 12);
  const results = useRef(null);
  const tours = data.tours.filter((t) => t.visible);
  const options = tours.filter((t) => (adventure ? !!t.level : !t.level));
  const { info } = data;
  const favourites = tours.filter((t) => saved.includes(t.id));
  const matches = (home && searched ? tours : options).filter(
    (t) =>
      (tab === 'All' || (adventure ? t.level : t.region) === tab) &&
      (!filters.place || filters.place === t.place) &&
      (!filters.duration || range(t) === filters.duration) &&
      (!filters.kind || filters.kind === t.kind),
  );
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(fileKey));
      if (Array.isArray(ids)) save(ids);
    } catch {}
    const params = new URLSearchParams(location.search);
    if (page === 'destinations' && regions.includes(params.get('region'))) setTab(params.get('region'));
    const controller = new AbortController();
    const getData = async () => {
      let source = defaults;
      try {
        const r = await fetch('/api/content', { signal: controller.signal });
        if (r.ok) {
          const body = await r.json();
          if (body.content) {
            setData(body.content);
            source = body.content;
          }
        }
      } catch {}
      if (controller.signal.aborted) return;
      const t = source.tours.find((t) => t.visible && t.id === params.get('tour'));
      if (t) setModal({ type: 'tour', tour: t });
    };
    getData();
    return () => controller.abort();
  }, [page]);
  function toggle(id) {
    const next = saved.includes(id) ? saved.filter((s) => s !== id) : [...saved, id];
    save(next);
    try {
      localStorage.setItem(fileKey, JSON.stringify(next));
    } catch {}
  }
  const open = (t) => setModal({ type: 'tour', tour: t }),
    plan = (t) => setModal({ type: 'plan', tour: t }),
    close = () => {
      setModal(null);
      if (location.search.includes('tour=')) history.replaceState(null, '', location.pathname);
    };
  function find(v) {
    setFilters(v);
    search(true);
    setTab('All');
    setLimit(12);
    requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' }));
  }
  function clear() {
    setFilters({ ...empty });
    search(false);
    setTab('All');
    setLimit(home ? 6 : 12);
  }
  const cards = (list, homepage = false) =>
    list.map((t) => <Card key={t.id} homepage={homepage} t={t} open={open} toggle={toggle} saved={saved.includes(t.id)} />);
  return (
    <>
      <a className="skip" href="#results">
        Skip to tours
      </a>
      <Header
        page={page}
        count={favourites.length}
        showSaved={() => setModal({ type: 'saved' })}
        plan={plan}
      />
      <main>
        {home ? (
          <Hero tours={tours} open={open} plan={plan} />
        ) : (
          <section className="banner">
            <Photo className="scene" name={adventure ? info.adventurePhoto : 'krabi'} large eager />
            <div className="shade" />
            <div className="wrap bannerText">
              <div className="kicker">{adventure ? 'Outdoors with Impresario' : 'Near and far'}</div>
              <h1>{adventure ? info.adventureTitle : 'Destinations'}</h1>
              <p>
                {adventure
                  ? info.adventureText
                  : 'Find your next holiday in India and beyond. Each trip can be tailored to your dates, group and pace.'}
              </p>
            </div>
          </section>
        )}
        <Finder home={home} tours={home ? tours : options} filters={filters} onFind={find} adventure={adventure} />
        <section className="catalogue wrap" ref={results} id="results">
          <div className="sectionHead">
            <div>
              <div className="kicker">
                {searched ? 'Your search' : adventure ? 'Choose your pace' : 'Handpicked for you'}
              </div>
              <h2>
                {searched
                  ? matches.length + ' ' + (matches.length === 1 ? 'tour' : 'tours') + ' found'
                  : adventure
                    ? 'Outdoor experiences'
                    : home
                      ? 'Popular destinations'
                      : 'Explore all tours'}
              </h2>
            </div>
            <div className="tabs">
              {['All', ...(adventure ? ['Easy', 'Moderate', 'Challenging'] : regions)].map((k) => (
                <button
                  key={k}
                  aria-pressed={tab === k}
                  onClick={() => {
                    setTab(k);
                    setLimit(12);
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
          {searched && (
            <div className="filters">
              <SlidersHorizontal size={16} />
              {Object.values(filters).filter(Boolean).join(' · ') || 'All tours'}
              <button onClick={clear}>Clear search</button>
            </div>
          )}
          {matches.length ? (
            <div className="cards">{cards(matches.slice(0, limit), home)}</div>
          ) : (
            <div className="blank">
              <h3>No trips match those filters.</h3>
              <p>Try another destination or ask us for a custom route.</p>
              <button className="inline" onClick={clear}>
                Clear all filters
              </button>
              <button className="pill primary" onClick={() => plan()}>
                Plan a Trip
              </button>
            </div>
          )}
          {home && !searched ? (
            <a className="pill outline more" href="/destinations/">
              View all destinations
            </a>
          ) : (
            matches.length > limit && (
              <button className="pill outline more" onClick={() => setLimit(limit + 12)}>
                Show more tours
              </button>
            )
          )}
        </section>
        {!adventure && (
          <section className="outdoors">
            <Photo name={info.adventurePhoto} className="scene" large />
            <div className="shade" />
            <div className="wrap">
              <div className="kicker">The great outdoors</div>
              <h2>{info.adventureTitle}</h2>
              <p>{info.adventureText}</p>
              <a className="pill light" href="/adventure-tours/">
                <MountainSnow size={20} />
                Explore adventures
              </a>
            </div>
          </section>
        )}
        {home && <Services {...data} plan={plan} />}
        {adventure && (
          <div className="custom wrap">
            <MountainSnow size={38} />
            <h2>Have a trail in mind?</h2>
            <p>Share your route, fitness level and group size. We can plan around them.</p>
            <button className="pill primary" onClick={() => plan()}>
              Plan an adventure
            </button>
          </div>
        )}
      </main>
      <Footer info={info} plan={plan} />
      {modal && (
        <Sheet
          key={modal.type}
          wide={modal.type !== 'plan'}
          onClose={close}
          label={modal.type === 'saved' ? 'Saved trips' : modal.tour?.name || 'Plan your trip'}
        >
          {modal.type === 'saved' ? (
            <div className="sheetText">
              <div className="kicker">Your shortlist</div>
              <h2>Saved trips</h2>
              {favourites.length ? (
                <div className="cards small">{cards(favourites)}</div>
              ) : (
                <div className="blank">
                  <Heart size={38} />
                  <h3>Your list is empty</h3>
                  <p>Tap the heart on a trip to save it on this device.</p>
                  <button className="pill primary" onClick={close}>
                    Explore tours
                  </button>
                </div>
              )}
            </div>
          ) : modal.type === 'tour' ? (
            <Tour t={modal.tour} plan={plan} saved={saved.includes(modal.tour.id)} toggle={toggle} />
          ) : (
            <Enquiry info={info} tours={tours} tour={modal.tour} done={close} />
          )}
        </Sheet>
      )}
    </>
  );
}
