import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown, Clock3, Compass, Globe2, Heart, MapPin, Menu, MessageCircle, Mountain, Send, X,
} from 'lucide-react';
import { imagePath, thumb } from '../content.js';
import { pagePath, pageSections } from '../pages.js';
import { duration, homeImage, priceText, liveOffer, tel, tourPath, whatsapp } from './helpers.js';

export function Photo({ name, alt = '', large = false, eager = false, ...props }) {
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

export function Header({ page, plan, count, showSaved, pages, features }) {
  const [menu, setMenu] = useState(false),
    [drop, setDrop] = useState('');
  const nav = useRef(null);
  useEffect(() => {
    const away = (e) => {
      if (!nav.current?.contains(e.target) || e.key === 'Escape') {
        setMenu(false);
        setDrop('');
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
    setDrop('');
    setMenu(false);
  }
  const groups = ['trips', 'from-chennai'].map((s) => pages.filter((p) => p.section === s));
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
              aria-expanded={drop === 'places'}
              onClick={() => setDrop(drop === 'places' ? '' : 'places')}
            >
              Destinations <ChevronDown size={15} />
            </button>
            {drop === 'places' && (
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
          {(groups[0].length > 0 || groups[1].length > 0) && (
            <div className="navdrop">
              <button
                type="button"
                className={page === 'page' ? 'current' : ''}
                aria-expanded={drop === 'ideas'}
                onClick={() => setDrop(drop === 'ideas' ? '' : 'ideas')}
              >
                Trip ideas <ChevronDown size={15} />
              </button>
              {drop === 'ideas' && (
                <div className="submenu ideas">
                  {groups.map(
                    (list, i) =>
                      list.length > 0 && (
                        <div key={i}>
                          <b>{pageSections[list[0].section]}</b>
                          {list.map((p) => (
                            <a key={p.id} href={pagePath(p)} onClick={close}>
                              {p.title}
                            </a>
                          ))}
                        </div>
                      ),
                  )}
                </div>
              )}
            </div>
          )}
          <a href="/adventure-tours/" className={page === 'adventure' ? 'current' : ''} onClick={close}>
            Adventure Tours
          </a>
          {features.planner && (
            <a href="/plan/" className={page === 'planner' ? 'current' : ''} onClick={close}>
              Trip Planner
            </a>
          )}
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

export function Card({ t, saved, toggle, homepage, today }) {
  const offer = liveOffer(t, today);
  return (
    <article className="card">
      <a className="cardLink" href={tourPath(t)}>
        <div className="cardPhoto">
          <Photo name={homepage ? homeImage(t, 'photo') : t.photo} />
          <span className="chip">{t.kind}</span>
          {offer && <span className="chip deal">{offer.text}</span>}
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
          <p className="cardPrice">{priceText(t, today)}</p>
        </div>
      </a>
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

export function Footer({ info, plan, pages, policies, year }) {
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
            {info.whatsapp && (
              <a href={whatsapp(info)} target="_blank" rel="noreferrer">
                WhatsApp {info.whatsapp}
              </a>
            )}
            {(info.facebook || info.instagram || info.youtube) && (
              <div className="social">
                {info.facebook && <a href={info.facebook} target="_blank" rel="noreferrer">Facebook</a>}
                {info.instagram && <a href={info.instagram} target="_blank" rel="noreferrer">Instagram</a>}
                {info.youtube && <a href={info.youtube} target="_blank" rel="noreferrer">YouTube</a>}
              </div>
            )}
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
        {pages.length > 0 && (
          <nav className="footPages" aria-label="Trip ideas">
            {pages.map((p) => (
              <a key={p.id} href={pagePath(p)}>
                {p.title}
              </a>
            ))}
          </nav>
        )}
        <div className="footBar">
          <span>© {year} Impresario Tours & Travels</span>
          <a href="/destinations/">Destinations</a>
          <a href="/adventure-tours/">Adventure Tours</a>
          <a href="/privacy/">Privacy</a>
          {policies.map((p) => (
            <a key={p.id} href={'/policies/' + p.slug + '/'}>
              {p.title}
            </a>
          ))}
          <a href="/admin/">Owner login</a>
        </div>
      </div>
    </footer>
  );
}

export function Sheet({ children, label, onClose, wide = false }) {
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

export function WhatsAppButton({ info, tour, className = 'pill whatsapp', children }) {
  if (!info.whatsapp) return null;
  return (
    <a className={className} href={whatsapp(info, tour)} target="_blank" rel="noreferrer">
      <MessageCircle size={20} aria-hidden="true" /> {children || 'WhatsApp us'}
    </a>
  );
}

export function Faqs({ list, title = 'Questions people ask' }) {
  if (!list?.length) return null;
  return (
    <section className="faqs">
      <h2>{title}</h2>
      {list.map((f, i) => (
        <details key={i}>
          <summary>
            {f.q} <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <p>{f.a}</p>
        </details>
      ))}
    </section>
  );
}

// Small, safe subset of Markdown: "## heading", "- list" and paragraphs. Never injects HTML.
export function Prose({ text }) {
  const blocks = [];
  for (const line of (text || '').split('\n').map((l) => l.trim())) {
    const last = blocks.at(-1);
    if (!line) blocks.push({ type: 'gap' });
    else if (line.startsWith('## ')) blocks.push({ type: 'h', text: line.slice(3) });
    else if (/^[-*] /.test(line)) {
      if (last?.type === 'ul') last.items.push(line.slice(2));
      else blocks.push({ type: 'ul', items: [line.slice(2)] });
    } else if (last?.type === 'p') last.text += '\n' + line;
    else blocks.push({ type: 'p', text: line });
  }
  return (
    <div className="prose">
      {blocks.map((b, i) =>
        b.type === 'h' ? <h2 key={i}>{b.text}</h2>
          : b.type === 'ul' ? <ul key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
          : b.type === 'p' ? <p key={i}>{b.text}</p> : null,
      )}
    </div>
  );
}
