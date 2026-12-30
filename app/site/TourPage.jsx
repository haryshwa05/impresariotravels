import { useState } from 'react';
import {
  BedDouble, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Heart, Images, MapPin, Mountain, Phone,
  Send, Share2, X,
} from 'lucide-react';
import { duration, liveOffer, longDate, money, photosOf, priceText, similar, tel, tourPath, waLink } from './helpers.js';
import { Faqs, Photo, Sheet, WhatsAppButton } from './ui.jsx';

function Gallery({ t }) {
  const photos = photosOf(t);
  const [shown, show] = useState(null);
  const step = (n) => show((shown + n + photos.length) % photos.length);
  return (
    <>
      <div className={'mosaic count' + Math.min(photos.length, 5)}>
        {photos.slice(0, 5).map((p, i) => (
          <button key={p} type="button" onClick={() => show(i)} aria-label={'Open photo ' + (i + 1) + ' of ' + photos.length}>
            <Photo name={p} large={i === 0} eager={i < 2} alt={i === 0 ? t.name + ', ' + t.place : ''} />
          </button>
        ))}
        {photos.length > 1 && (
          <button type="button" className="pill light allPhotos" onClick={() => show(0)}>
            <Images size={18} /> {photos.length} photos
          </button>
        )}
      </div>
      {shown !== null && (
        <Sheet wide label={'Photos of ' + t.name} onClose={() => show(null)}>
          <div className="viewer" onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') step(-1);
            if (e.key === 'ArrowRight') step(1);
          }}>
            <Photo key={photos[shown]} name={photos[shown]} large eager alt={t.name + ', photo ' + (shown + 1)} />
            {photos.length > 1 && (
              <div className="viewerBar">
                <button type="button" className="round" aria-label="Previous photo" onClick={() => step(-1)}><ChevronLeft /></button>
                <span aria-live="polite">{shown + 1} of {photos.length}</span>
                <button type="button" className="round" aria-label="Next photo" onClick={() => step(1)}><ChevronRight /></button>
              </div>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}

function RouteMap({ t, preview }) {
  if (!t.stops?.length) return null;
  const names = t.stops.map((s) => s.name);
  const src = (preview ? '/admin/preview-map.svg?v=' : '/maps/' + t.id + '.svg?v=') + mapVersion(t);
  const pin = (s) => s.lat + ',' + s.lng;
  const link = t.stops.length > 1
    ? 'https://www.google.com/maps/dir/' + t.stops.map(pin).join('/')
    : 'https://www.google.com/maps/search/?api=1&query=' + pin(t.stops[0]);
  return (
    <section>
      <h2>{t.stops.length > 1 ? 'Your route' : 'Where it is'}</h2>
      <figure className="routeMap">
        <picture>
          <source media="(max-width: 650px)" srcSet={src + '&small'} width="420" height="440" />
          <img src={src} width="800" height="460" loading="lazy" alt={'Map showing ' + names.join(', then ')} />
        </picture>
        <figcaption>
          <ol>{names.map((n, i) => <li key={i}>{n}</li>)}</ol>
          <a className="inline" href={link} target="_blank" rel="noreferrer"><MapPin size={17} /> Open in Google Maps</a>
        </figcaption>
      </figure>
      <small>The map shows the order of stops. The actual road, ferry or flight path may differ.</small>
    </section>
  );
}
// Changes whenever a stop moves, so an edited map is never served from a stale cache.
function mapVersion(t) {
  let h = 7;
  for (const c of JSON.stringify(t.stops)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

export function PriceBlock({ t, today }) {
  const offer = liveOffer(t, today);
  const cut = offer?.price && offer.price < t.price;
  return (
    <div className="priceBlock">
      {offer && <span className="offerTag">{offer.text}{offer.until && ' · until ' + longDate(offer.until)}</span>}
      {t.price ? (
        <p><small>From</small> {cut && <s>{money(t.price)}</s>} <strong>{money(cut ? offer.price : t.price)}</strong> <small>per person</small></p>
      ) : (
        <p><strong>Price on request</strong></p>
      )}
      <small>{t.priceNote || 'We confirm the price for your dates and group before you decide.'}</small>
    </div>
  );
}

export function TourPage({ t, tours, info, faqs, today, plan, saved, toggle, cards, preview }) {
  const [copied, copy] = useState(false);
  const departures = (t.departures || []).filter((d) => d.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const more = similar(t, tours);
  async function share() {
    const url = location.origin + tourPath(t);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: t.name, url });
      else {
        await navigator.clipboard.writeText(url);
        copy(true);
        setTimeout(() => copy(false), 2500);
      }
    } catch (e) {
      if (e.name !== 'AbortError') window.open(waLink('', t.name + ' ' + url), '_blank', 'noopener');
    }
  }
  return (
    <>
      <div className="wrap tourTop">
        <nav className="crumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <a href={t.level ? '/adventure-tours/' : '/destinations/'}>{t.level ? 'Adventure Tours' : 'Destinations'}</a>
          <span aria-current="page">{t.name}</span>
        </nav>
        <div className="tourTitle">
          <div>
            <div className="kicker">{t.place} · {t.kind}</div>
            <h1>{t.name}</h1>
          </div>
          <div className="tourTools">
            <button type="button" className={'round ' + (saved ? 'saved' : '')} onClick={() => toggle(t.id)}
              aria-pressed={saved} aria-label={saved ? 'Remove from saved trips' : 'Save trip'}>
              <Heart size={20} fill={saved ? 'currentColor' : 'none'} />
            </button>
            <button type="button" className="round" onClick={share} aria-label={copied ? 'Link copied' : 'Share this trip'}>
              {copied ? <Check size={20} /> : <Share2 size={20} />}
            </button>
          </div>
        </div>
        <Gallery key={t.id} t={t} />
      </div>
      <div className="wrap tourBody" id="results">
        <div className="tourMain">
          <div className="facts">
            <span><Clock3 size={19} /> {duration(t)}</span>
            <span><MapPin size={19} /> {t.place}</span>
            {t.level && <span><Mountain size={19} /> {t.level}</span>}
          </div>
          <p className="lead">{t.intro}</p>
          {t.plan?.length > 0 && (
            <section>
              <h2>Day by day</h2>
              <ol className="days">
                {t.plan.map((d, i) => <li key={i}><b>Day {i + 1}</b><p>{d}</p></li>)}
              </ol>
              <small>
                This is a suggested route. We confirm it, along with availability and price, for your dates.
                {t.level ? ' Activities depend on local conditions, permits and operator requirements.' : ''}
              </small>
            </section>
          )}
          <RouteMap t={t} preview={preview} />
          <section>
            <h2>What’s included</h2>
            {t.inclusions?.length > 0 || t.exclusions?.length > 0 ? (
              <div className="includes">
                {t.inclusions?.length > 0 && (
                  <div><h3>Included</h3><ul>{t.inclusions.map((x, i) => <li key={i}><Check size={18} aria-hidden="true" />{x}</li>)}</ul></div>
                )}
                {t.exclusions?.length > 0 && (
                  <div className="not"><h3>Not included</h3><ul>{t.exclusions.map((x, i) => <li key={i}><X size={18} aria-hidden="true" />{x}</li>)}</ul></div>
                )}
              </div>
            ) : (
              <p>This trip is tailored to you, so we list everything that is and isn’t included in your written quote.</p>
            )}
          </section>
          {t.hotels?.length > 0 && (
            <section>
              <h2>Where you’ll stay</h2>
              <ul className="stays">
                {t.hotels.map((h, i) => (
                  <li key={i}><BedDouble size={20} aria-hidden="true" /><div><b>{h.name}</b>{h.place && <span>{h.place}</span>}{h.note && <small>{h.note}</small>}</div></li>
                ))}
              </ul>
            </section>
          )}
          {departures.length > 0 && (
            <section>
              <h2>Departure dates</h2>
              <ul className="stays">
                {departures.map((d, i) => (
                  <li key={i}><CalendarDays size={20} aria-hidden="true" /><div><b>{longDate(d.date)}</b>{d.note && <small>{d.note}</small>}</div></li>
                ))}
              </ul>
            </section>
          )}
          <Faqs list={[...(t.faqs || []), ...faqs]} title="Good to know" />
        </div>
        <aside className="bookCard" aria-label="Price and enquiry">
          <PriceBlock t={t} today={today} />
          <button type="button" className="pill primary" onClick={() => plan(t)}>Enquire about this trip <Send size={17} /></button>
          <WhatsAppButton info={info} tour={t}>Ask on WhatsApp</WhatsAppButton>
          <a className="inline" href={tel(info.phone)}><Phone size={18} /> {info.phone}</a>
          <small>Sending an enquiry is free and doesn’t reserve a booking.</small>
        </aside>
      </div>
      {more.length > 0 && (
        <section className="catalogue wrap similar">
          <div className="sectionHead"><div><div className="kicker">Keep exploring</div><h2>Similar trips</h2></div></div>
          <div className="cards">{cards(more)}</div>
        </section>
      )}
      <div className="tourBar">
        <div><small>{t.days} days</small><b>{priceText(t, today).replace(' per person', '')}</b></div>
        <WhatsAppButton info={info} tour={t} className="round whatsapp"><span className="srOnly">Ask on WhatsApp</span></WhatsAppButton>
        <button type="button" className="pill primary" onClick={() => plan(t)}>Enquire</button>
      </div>
    </>
  );
}
