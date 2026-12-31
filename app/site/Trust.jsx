import { ArrowRight, ArrowUpRight, BadgeCheck, Star } from 'lucide-react';
import { pagePath, pageSections } from '../pages.js';
import { inWindow, longDate } from './helpers.js';
import { Faqs, Photo, Prose, WhatsAppButton } from './ui.jsx';

function Stars({ value }) {
  return (
    <span className="stars" role="img" aria-label={value + ' out of 5 stars'}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className="star" aria-hidden="true">
          <Star size={20} />
          <span style={{ width: Math.max(0, Math.min(1, value - n + 1)) * 100 + '%' }}><Star size={20} fill="currentColor" /></span>
        </span>
      ))}
    </span>
  );
}
const showGoogle = (g) => g?.rating && g.count && g.url;

export function RatingLine({ google }) {
  if (!showGoogle(google)) return null;
  return (
    <a className="ratingLine wrap" href={google.url} target="_blank" rel="noreferrer">
      <Star size={18} fill="currentColor" aria-hidden="true" />
      <b>{google.rating}</b> from {google.count} reviews on Google <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  );
}

export function Reviews({ google, reviews }) {
  if (!showGoogle(google) && !reviews.length) return null;
  return (
    <section className="reviews wrap rise" aria-labelledby="reviews-heading">
      <div className={'reviewsGrid' + (reviews.length ? '' : ' alone')}>
        {showGoogle(google) && (
          <div className="googleCard">
            <h2 id="reviews-heading">Rated by travellers on Google</h2>
            <div className="score"><strong>{google.rating}</strong><div><Stars value={google.rating} /><span>{google.count} Google reviews</span></div></div>
            <a className="pill light" href={google.url} target="_blank" rel="noreferrer">
              Read all reviews on Google <ArrowUpRight size={18} />
            </a>
            {google.asOf && <small>As shown on Google on {longDate(google.asOf)}.</small>}
          </div>
        )}
        {reviews.length > 0 && (
          <div className="reviewList">
            {!showGoogle(google) && <h2 id="reviews-heading">What travellers say</h2>}
            {reviews.map((r, i) => (
              <figure key={i}>
                <blockquote>{r.text}</blockquote>
                <figcaption><b>{r.name}</b>{(r.trip || r.when) && <span>{[r.trip, r.when].filter(Boolean).join(', ')}</span>}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

const Head = ({ kicker, title }) => (
  <div className="sectionHead"><div><div className="kicker">{kicker}</div><h2>{title}</h2></div></div>
);

export function Offers({ offers, today }) {
  const live = offers.filter((o) => inWindow(o, today));
  if (!live.length) return null;
  return (
    <section className="block wrap rise">
      <Head kicker="For a limited time" title="Seasonal offers" />
      <div className="offerGrid">
        {live.map((o, i) => {
          const body = (
            <>
              {o.photo && <Photo name={o.photo} />}
              <div>
                <h3>{o.title}</h3>
                {o.text && <p>{o.text}</p>}
                {o.until && <small>Until {longDate(o.until)}</small>}
              </div>
            </>
          );
          return o.link ? <a className="offer" href={o.link} key={i}>{body}</a> : <div className="offer" key={i}>{body}</div>;
        })}
      </div>
    </section>
  );
}

export function PageCards({ pages, large }) {
  return (
    <div className={'ideaGrid' + (large ? ' large' : '')}>
      {pages.map((p) => (
        <a className="idea" href={pagePath(p)} key={p.id}>
          <Photo name={p.photo} />
          <span><strong>{p.title}</strong><ArrowRight size={20} aria-hidden="true" /></span>
        </a>
      ))}
    </div>
  );
}
export function Ideas({ pages }) {
  const trips = pages.filter((p) => p.section === 'trips'),
    local = pages.filter((p) => p.section === 'from-chennai');
  if (!trips.length && !local.length) return null;
  return (
    <section className="block wrap rise">
      <Head kicker="Trip ideas" title="Who’s coming along?" />
      {trips.length > 0 && <PageCards pages={trips.slice(0, 4)} />}
      {local.length > 0 && (
        <div className="localLinks">
          <h3>Starting from Chennai</h3>
          {local.map((p) => <a key={p.id} href={pagePath(p)}>{p.title.replace(/ from Chennai$/, '')} <ArrowRight size={16} aria-hidden="true" /></a>)}
        </div>
      )}
    </section>
  );
}

export function TripPhotos({ photos }) {
  if (!photos.length) return null;
  return (
    <section className="block wrap rise">
      <Head kicker="On the road" title="From our travellers" />
      <div className="tripPhotos">
        {photos.map((p, i) => (
          <figure key={i}><Photo name={p.photo} alt={p.caption || 'Customer trip photo'} />{p.caption && <figcaption>{p.caption}</figcaption>}</figure>
        ))}
      </div>
    </section>
  );
}

export function Team({ team }) {
  if (!team.length) return null;
  return (
    <section className="block wrap rise">
      <Head kicker="The people you’ll speak to" title="Meet the team" />
      <div className="teamGrid">
        {team.map((p, i) => (
          <article key={i}>
            {p.photo ? <Photo name={p.photo} alt={p.name} /> : <div className="initial" aria-hidden="true">{p.name.slice(0, 1)}</div>}
            <h3>{p.name}</h3><b>{p.role}</b>{p.bio && <p>{p.bio}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

export function Accreditations({ list }) {
  if (!list.length) return null;
  return (
    <section className="block wrap rise">
      <Head kicker="Registered and recognised" title="Accreditations" />
      <div className="badges">
        {list.map((a, i) => (
          <div key={i}>{a.photo ? <Photo name={a.photo} alt="" /> : <BadgeCheck size={30} aria-hidden="true" />}<div><b>{a.name}</b>{a.detail && <small>{a.detail}</small>}</div></div>
        ))}
      </div>
    </section>
  );
}

function PageHero({ photo, crumbs, title, intro, children }) {
  return (
    <section className="banner pageHero">
      <Photo className="scene" name={photo} large eager />
      <div className="shade" />
      <div className="wrap bannerText">
        <nav className="crumbs" aria-label="Breadcrumb">{crumbs}</nav>
        <h1>{title}</h1>
        <p>{intro}</p>
        {children}
      </div>
    </section>
  );
}

export function LandingPage({ p, tours, pages, info, plan, cards }) {
  const picked = tours.filter((t) => p.tours?.includes(t.id) || (p.suits && t.suits?.includes(p.suits)));
  const others = pages.filter((x) => x.section === p.section && x.id !== p.id).slice(0, 4);
  const type = { honeymoon: 'Honeymoon', family: 'Family', school: 'School group', corporate: 'Corporate' }[p.suits];
  const ask = () => plan(undefined, { ...(type && { type }) });
  return (
    <>
      <PageHero photo={p.photo} title={p.title} intro={p.intro}
        crumbs={<><a href="/">Home</a><a href={'/' + p.section + '/'}>{pageSections[p.section]}</a></>}>
        <div className="heroActions">
          <button type="button" className="pill light" onClick={ask}>Plan this with us</button>
          <WhatsAppButton info={info} className="pill ghost">WhatsApp</WhatsAppButton>
        </div>
      </PageHero>
      <div className="wrap landing" id="results">
        <Prose text={p.body} />
        <div><Faqs list={p.faqs} title="Common questions" /></div>
      </div>
      {picked.length > 0 && (
        <section className="catalogue wrap similar">
          <Head kicker="Places to start" title="Trips to consider" />
          <div className="cards">{cards(picked)}</div>
        </section>
      )}
      {others.length > 0 && (
        <section className="block wrap"><Head kicker="Keep reading" title="More ideas" /><PageCards pages={others} /></section>
      )}
    </>
  );
}

export function SectionPage({ section, pages }) {
  const intro = {
    trips: 'Planning notes for the people you’re travelling with.',
    'from-chennai': 'Where to go when your journey starts in Chennai, from a day by the sea to a week abroad.',
    guides: 'Notes from our team to help you choose and prepare.',
  }[section];
  return (
    <>
      <PageHero photo={section === 'from-chennai' ? 'trails' : 'railay'} title={pageSections[section]} intro={intro} crumbs={<a href="/">Home</a>} />
      <section className="block wrap" id="results"><PageCards large pages={pages.filter((p) => p.section === section)} /></section>
    </>
  );
}
