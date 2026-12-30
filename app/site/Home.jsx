import { useEffect, useId, useRef, useState } from 'react';
import {
  Backpack, BadgeCheck, BedDouble, BookOpenCheck, Building2, CalendarDays, CarFront, Check, ChevronDown,
  ChevronLeft, ChevronRight, Compass, Fish, Footprints, Globe2, Landmark, Layers, Map, MapPin, MountainSnow,
  Pause, Phone, Plane, Play, Sailboat, Search, Send, SlidersHorizontal, Umbrella, Waves,
} from 'lucide-react';
import { regions, servicePhoto } from '../content.js';
import { Photo, WhatsAppButton } from './ui.jsx';
import { homeImage, tel, tourPath } from './helpers.js';

const weeks = ['1–3 days', '4–6 days', '7+ days'];
const range = (t) => weeks[t.days <= 3 ? 0 : t.days <= 6 ? 1 : 2];
const empty = { place: '', kind: '', duration: '' };
const unique = (xs) => [...new Set(xs)].sort();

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

// The photo always loads first and stays underneath. Video is an extra for visitors who have not
// asked for less motion or less data, and it can be paused.
function SceneVideo({ src }) {
  const [on, turn] = useState(false),
    [paused, pause] = useState(false);
  const player = useRef(null);
  useEffect(() => {
    turn(!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData);
  }, []);
  if (!on) return null;
  return (
    <>
      <video ref={player} className="scene sceneVideo" src={src} muted autoPlay loop playsInline aria-hidden="true" tabIndex={-1} />
      <button type="button" className="round videoToggle" aria-label={paused ? 'Play background video' : 'Pause background video'}
        onClick={() => {
          if (paused) player.current.play();
          else player.current.pause();
          pause(!paused);
        }}>
        {paused ? <Play size={18} /> : <Pause size={18} />}
      </button>
    </>
  );
}

export function Hero({ tours, info, plan }) {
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
      {t.video && <SceneVideo key={t.video} src={t.video} />}
      <div className="shade" />
      <div className="heroInside wrap" aria-live="polite">
        <div className="heroCopy" key={t.id}>
          <div className="discover">
            <span>Discover</span>
            <Trail />
          </div>
          <h1 className={title.length > 13 ? 'long' : title.length > 9 ? 'mid' : ''}>{title}</h1>
          <p>{t.intro}</p>
          <div className="heroActions">
            <a className="pill light" href={tourPath(t)}>
              <Compass size={20} /> Explore Tour
            </a>
            <WhatsAppButton info={info} tour={t} className="pill ghost">
              WhatsApp
            </WhatsAppButton>
          </div>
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

export function Services({ services, plan }) {
  const icons = {
    'service-flights': Plane,
    'service-stays': BedDouble,
    'service-transport': CarFront,
    'service-guides': Map,
    'service-visa': BookOpenCheck,
    'service-planning': BadgeCheck,
  };
  if (!services.length) return null;
  return (
        <section id="services" className="services wrap rise" aria-labelledby="services-heading">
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
  );
}

export function About({ info }) {
  return (
      <section className="story" id="about">
        <div className="wrap about rise">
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
  );
}

// The searchable tour list used on the homepage, destinations and adventure pages.
export function Catalogue({ page, tours, cards, plan, region = 'All' }) {
  const home = page === 'home',
    adventure = page === 'adventure';
  const [filters, setFilters] = useState(empty),
    [tab, setTab] = useState(region),
    [searched, search] = useState(false),
    [limit, setLimit] = useState(home ? 6 : 12);
  const results = useRef(null);
  const options = tours.filter((t) => (adventure ? !!t.level : !t.level));
  const matches = (home && searched ? tours : options).filter(
    (t) =>
      (tab === 'All' || (adventure ? t.level : t.region) === tab) &&
      (!filters.place || filters.place === t.place) &&
      (!filters.duration || range(t) === filters.duration) &&
      (!filters.kind || filters.kind === t.kind),
  );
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
  return (
    <>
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
    </>
  );
}
