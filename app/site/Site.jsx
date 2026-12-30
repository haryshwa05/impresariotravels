import { useEffect, useState } from 'react';
import { Heart, MountainSnow } from 'lucide-react';
import { normalise } from '../content.js';
import { Card, Faqs, Footer, Header, Photo, Prose, Sheet, WhatsAppButton } from './ui.jsx';
import { About, Catalogue, Hero, Services } from './Home.jsx';
import { TourPage } from './TourPage.jsx';
import { Enquiry } from './Enquiry.jsx';
import { Planner } from './Planner.jsx';
import { Ended, QuotePage, TripPage } from './Private.jsx';
import { Privacy } from './Privacy.jsx';
import {
  Accreditations, Ideas, LandingPage, Offers, RatingLine, Reviews, SectionPage, Team, TripPhotos,
} from './Trust.jsx';
import { indiaToday } from './helpers.js';

const fileKey = 'impresario.saved.v1';

// The Worker embeds the page's data as JSON in <head>. The browser reads that same data, so
// hydration starts from exactly what the server rendered. `next dev` has no Worker, so it falls
// back to the starter catalogue.
let cached;
export function readBoot() {
  if (cached) return cached;
  const el = typeof document !== 'undefined' && document.getElementById('boot');
  cached = el ? JSON.parse(el.textContent) : fallbackBoot();
  return cached;
}
const fallbackBoot = () => ({ route: { page: 'home' }, content: normalise(null), today: indiaToday(), features: {} });

function Outdoors({ info }) {
  return (
    <section className="outdoors rise">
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
  );
}

function Banner({ photo, kicker, title, text }) {
  return (
    <section className="banner">
      <Photo className="scene" name={photo} large eager />
      <div className="shade" />
      <div className="wrap bannerText">
        <div className="kicker">{kicker}</div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </section>
  );
}

export default function Site({ boot: given }) {
  const { route, content, today, features, extra } = given || readBoot();
  const { page } = route;
  const [saved, save] = useState([]),
    [modal, setModal] = useState(null);
  const tours = content.tours.filter((t) => t.visible);
  const { info } = content;
  const favourites = tours.filter((t) => saved.includes(t.id));
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(fileKey));
      if (Array.isArray(ids)) save(ids);
    } catch {}
  }, []);
  function toggle(id) {
    const next = saved.includes(id) ? saved.filter((s) => s !== id) : [...saved, id];
    save(next);
    try {
      localStorage.setItem(fileKey, JSON.stringify(next));
    } catch {}
  }
  const plan = (tour, preset) => setModal({ type: 'plan', tour, preset }),
    close = () => setModal(null);
  const cards = (list, homepage = false) =>
    list.map((t) => (
      <Card key={t.id} homepage={homepage} t={t} today={today} toggle={toggle} saved={saved.includes(t.id)} />
    ));
  const catalogue = (
    <Catalogue key="tours" page={page} tours={tours} cards={cards} plan={plan} region={route.region} />
  );
  const sections = {
    tours: <div key="tours">{catalogue}<RatingLine google={content.google} /></div>,
    offers: <Offers key="offers" offers={content.offers} today={today} />,
    ideas: <Ideas key="ideas" pages={content.pages} />,
    adventure: <Outdoors key="adventure" info={info} />,
    reviews: <Reviews key="reviews" google={content.google} reviews={content.reviews} />,
    services: <Services key="services" services={content.services} plan={plan} />,
    tripPhotos: <TripPhotos key="tripPhotos" photos={content.tripPhotos} />,
    about: <About key="about" info={info} />,
    team: <Team key="team" team={content.team} />,
    accreditations: <Accreditations key="accreditations" list={content.accreditations} />,
    faqs: content.faqs.length > 0 && <div key="faqs" className="block wrap narrow"><Faqs list={content.faqs} /></div>,
  };
  const landing = page === 'page' && content.pages.find((p) => p.id === route.id);
  const policy = page === 'policy' && content.policies.find((p) => p.id === route.id);
  const tour = page === 'tour' && content.tours.find((t) => t.id === route.id);
  const pages = content.pages;
  return (
    <>
      {route.preview && <div className="topBanner">Preview only. Visitors can’t see this until you save it.</div>}
      {content.banner && (
        <div className="topBanner">
          {content.banner.link ? <a href={content.banner.link}>{content.banner.text}</a> : content.banner.text}
        </div>
      )}
      <a className="skip" href="#results">Skip to content</a>
      <Header page={page} count={favourites.length} showSaved={() => setModal({ type: 'saved' })}
        plan={() => plan(tour || undefined)} pages={pages} features={features} />
      <main className={'page-' + page}>
        {page === 'home' && (
          <>
            <Hero tours={tours} info={info} plan={plan} />
            {content.sections.filter((s) => s.show || s.id === 'tours').map((s) => sections[s.id])}
          </>
        )}
        {page === 'destinations' && (
          <>
            <Banner photo="krabi" kicker="Near and far" title="Destinations"
              text="Find your next holiday in India and beyond. Each trip can be tailored to your dates, group and pace." />
            {catalogue}
            <Outdoors info={info} />
          </>
        )}
        {page === 'adventure' && (
          <>
            <Banner photo={info.adventurePhoto} kicker="Outdoors with Impresario" title={info.adventureTitle} text={info.adventureText} />
            {catalogue}
            <div className="custom wrap">
              <MountainSnow size={38} />
              <h2>Have a trail in mind?</h2>
              <p>Share your route, fitness level and group size. We can plan around them.</p>
              <button className="pill primary" onClick={() => plan()}>Plan an adventure</button>
            </div>
          </>
        )}
        {tour && (
          <TourPage t={tour} tours={tours} info={info} faqs={content.faqs} today={today} plan={plan}
            saved={saved.includes(tour.id)} toggle={toggle} cards={cards} preview={route.preview} />
        )}
        {landing && <LandingPage p={landing} tours={tours} pages={content.pages} info={info} plan={plan} cards={cards} />}
        {page === 'section' && <SectionPage section={route.section} pages={content.pages} />}
        {policy && (
          <article className="wrap textPage" id="results"><h1>{policy.title}</h1><Prose text={policy.body} /></article>
        )}
        {page === 'privacy' && <Privacy info={info} features={features} />}
        {page === 'planner' && <Planner tours={tours} info={info} plan={plan} cards={cards} />}
        {route.ended && <Ended info={info} />}
        {page === 'quote' && extra && <QuotePage first={extra} info={info} />}
        {page === 'trip' && extra && <TripPage first={extra} info={info} today={today} />}
        {page === 'missing' && (
          <div className="blank wrap missing" id="results">
            <h1>We can’t find that page</h1>
            <p>The trip may have ended or the link may be old. Here are some others to look at.</p>
            <a className="pill primary" href="/destinations/">See all destinations</a>
          </div>
        )}
      </main>
      <Footer info={info} plan={() => plan()} pages={pages} policies={content.policies} year={today.slice(0, 4)} />
      {!tour && !extra && <WhatsAppButton info={info} className="waFloat"><span className="srOnly">Chat on WhatsApp</span></WhatsAppButton>}
      {modal && (
        <Sheet key={modal.type} wide={modal.type === 'saved'} onClose={close}
          label={modal.type === 'saved' ? 'Saved trips' : 'Plan your trip'}>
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
                  <button className="pill primary" onClick={close}>Explore tours</button>
                </div>
              )}
            </div>
          ) : (
            <Enquiry info={info} tours={tours} tour={modal.tour} preset={modal.preset} done={close} />
          )}
        </Sheet>
      )}
    </>
  );
}
