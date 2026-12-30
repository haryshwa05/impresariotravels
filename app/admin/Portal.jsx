'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, FileText, Globe, House, Images, Inbox, LayoutDashboard, LogOut, Map, Newspaper, Settings2, TicketsPlane } from 'lucide-react';
import { api } from './parts/api.js';
import { Gate } from './parts/Gate.jsx';
import { Dashboard, Enquiries, isDue } from './parts/Enquiries.jsx';
import { Desk } from './parts/Desk.jsx';
import { TourForm, TourList } from './parts/Tours.jsx';
import { Homepage, Pages, PhotoLibrary, Settings } from './parts/Website.jsx';
import { Library, Problem } from './parts/ui.jsx';
import { indiaToday } from '../site/helpers.js';
import './portal.css';

const sections = { Today: LayoutDashboard, Enquiries: Inbox, Quotes: FileText, Trips: TicketsPlane, Tours: Map, Homepage: House, Guides: Newspaper, Photos: Images, Settings: Settings2 };

export default function Portal() {
  const [state, setState] = useState('loading'), [code, setCode] = useState(false);
  const [content, setContent] = useState(null), [rev, setRev] = useState(0), [requests, setRequests] = useState([]);
  const [mail, setMail] = useState({ on: false, to: '' }), [photos, setPhotos] = useState([]);
  const [section, setSection] = useState('Today'), [filter, setFilter] = useState('All'), [edit, setEdit] = useState(null);
  const [error, fail] = useState(''), [busy, wait] = useState(false), [notice, setNotice] = useState('');
  const timer = useRef(null), dirty = useRef(false);
  const touch = () => { dirty.current = true; };
  const library = useMemo(() => ({
    list: photos,
    add: (p) => setPhotos((old) => [p, ...old]),
    remove: (path) => setPhotos((old) => old.filter((p) => p.path !== path)),
  }), [photos]);

  function notify(text) {
    setNotice(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(''), 3600);
  }
  async function load() {
    wait(true);
    fail('');
    try {
      const s = await api('/state');
      setCode(s.code);
      if (s.state !== 'ready') return setState(s.state);
      const [r, p] = await Promise.all([api(), api('/photos')]);
      setContent(r.content);
      setRequests(r.enquiries);
      setRev(r.revision);
      setMail({ on: r.mail, to: r.recipient });
      setPhotos(p.photos);
      setState('ready');
    } catch (e) {
      setState((old) => (old === 'ready' ? old : 'failed'));
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const wanted = decodeURIComponent(location.hash.slice(1));
    if (sections[wanted]) setSection(wanted);
    load();
    const out = () => setState('login');
    const leaving = (e) => { if (dirty.current) e.preventDefault(); };
    addEventListener('desk:signed-out', out);
    addEventListener('beforeunload', leaving);
    return () => {
      removeEventListener('desk:signed-out', out);
      removeEventListener('beforeunload', leaving);
      clearTimeout(timer.current);
    };
  }, []);

  async function save(next, label = 'Changes saved') {
    if (busy) return false;
    wait(true);
    fail('');
    try {
      const r = await api('/content', 'PUT', { revision: rev, content: next, label: label.slice(0, 120) });
      setContent(next);
      setRev(r.revision);
      setEdit(null);
      dirty.current = false;
      notify(label);
      return true;
    } catch (e) {
      fail(e.message);
      return false;
    } finally {
      wait(false);
    }
  }
  async function restore(h) {
    if (dirty.current && !confirm('You have unsaved changes on this page. Lose them?')) return;
    wait(true);
    fail('');
    try {
      await api('/history', 'POST', { id: h.id, revision: rev });
      dirty.current = false;
      await load();
      notify('Earlier version restored');
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const leave = () => !dirty.current || confirm('Leave without saving your changes?');
  function go(name, wanted = 'All') {
    if (!leave()) return;
    dirty.current = false;
    setEdit(null);
    fail('');
    setFilter(wanted);
    setSection(name);
    history.replaceState(null, '', '#' + encodeURIComponent(name));
    scrollTo({ top: 0, behavior: 'instant' });
  }
  function begin(item) {
    if (!item && !leave()) return;
    dirty.current = false;
    setEdit(item);
    fail('');
    scrollTo({ top: 0, behavior: 'instant' });
  }
  async function logout() {
    if (!leave()) return;
    dirty.current = false;
    try {
      await api('/logout', 'POST', {});
      setContent(null);
      setRequests([]);
      setState('login');
    } catch (e) {
      fail(e.message);
    }
  }
  function quoteFor(r) {
    const c = r.customer, tour = content.tours.find((t) => t.id === c.tour);
    go('Quotes');
    setEdit({
      kind: 'quote', enquiry: r.id,
      data: {
        customer: c.name, title: c.destination, start: c.start, travellers: Number(c.people) || undefined,
        ...(tour && { title: tour.name, intro: tour.intro, photo: tour.photo, days: tour.plan, inclusions: tour.inclusions, exclusions: tour.exclusions }),
      },
    });
  }
  const desk = {
    content, requests, edit, begin, touch, notify,
    clean(kind) {
      dirty.current = false;
      setEdit(null);
      setSection(kind === 'quote' ? 'Quotes' : 'Trips');
    },
  };
  const attention = requests.filter((r) => r.status === 'New' || isDue(r, indiaToday())).length;
  const form = { content, save, pending: busy, message: error, touch };
  const view = state === 'ready' && {
    Today: () => <Dashboard requests={requests} content={content} go={go} mail={mail} />,
    Enquiries: () => <Enquiries key={filter} start={filter} requests={requests} setRequests={setRequests} reload={load} busy={busy} mail={mail} quote={quoteFor} />,
    Quotes: () => <Desk key="quote" kind="quote" {...desk} />,
    Trips: () => <Desk key="trip" kind="trip" {...desk} />,
    Tours: () => edit ? (
      <TourForm {...form} key={edit.id || 'new'} item={edit} cancel={() => begin(null)}
        save={(t, fresh) => save({ ...content, tours: fresh ? [t, ...content.tours] : content.tours.map((x) => (x.id === t.id ? t : x)) }, t.name + (t.visible ? ' saved' : ' saved and hidden'))}
        remove={(id) => save({ ...content, tours: content.tours.filter((t) => t.id !== id) }, edit.name + ' deleted')} />
    ) : <TourList content={content} save={save} begin={begin} busy={busy} />,
    Homepage: () => <Homepage {...form} key={rev} />,
    Guides: () => <Pages {...form} edit={edit} begin={begin} />,
    Photos: () => <PhotoLibrary library={library} notify={notify} />,
    Settings: () => <Settings {...form} key={rev} mail={mail} setMail={setMail} notify={notify} restore={restore} rev={rev} />,
  }[section];
  // Forms show save errors beside their own button; other sections show them at the top.
  const inForm = edit || section === 'Quotes' || section === 'Trips' || section === 'Homepage' || section === 'Settings';
  return (
    <main className="portal">
      <div className="deskTop">
        <div className="deskWrap split">
          <a href="/" className="logo"><img width="1280" height="290" src="/impresario.webp" alt="Impresario Tours & Travels" /></a>
          <div className="row">
            <a href="/" target="_blank" rel="noreferrer" className="textBtn"><Globe size={17} /> View site</a>
            {state === 'ready' && <button className="textBtn" onClick={logout}><LogOut size={17} /> Sign out</button>}
          </div>
        </div>
      </div>
      {!view ? <Gate state={state} code={code} enter={load} retry={load} message={error} /> : (
        <Library.Provider value={library}>
          <div className="deskWrap desk">
            <aside>
              <h2>Travel desk</h2>
              <nav aria-label="Travel desk">
                {Object.entries(sections).map(([s, Icon]) => (
                  <button key={s} aria-current={s === section ? 'page' : undefined} onClick={() => go(s)}>
                    <Icon size={19} /> {s}{s === 'Enquiries' && attention > 0 && <b>{attention}</b>}
                  </button>
                ))}
              </nav>
            </aside>
            <div className="workspace">
              {!inForm && <Problem text={error} />}
              {view()}
            </div>
          </div>
        </Library.Provider>
      )}
      <div role="status" className={notice ? 'notice' : 'srNotice'}>{notice && <><Check size={18} /> {notice}</>}</div>
    </main>
  );
}
