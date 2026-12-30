import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Eye, EyeOff, Pencil, Plus, Trash2, Undo2, X } from 'lucide-react';
import { homeSections, photos, servicePhoto, servicePhotos, thumb } from '../../content.js';
import { pagePath, pageSections } from '../../pages.js';
import { indiaToday } from '../../site/helpers.js';
import { api, move, slugify } from './api.js';
import { FaqRows, Field, Group, Lines, Picker, Problem, Rows, SaveBar, Text, Tick, Uploader } from './ui.jsx';
import { SeoFields } from './Tours.jsx';

// Keeps a draft of the whole content object and saves it in one go.
function useDraft(content, touch) {
  const [c, set] = useState(content);
  const put = (k) => (v) => {
    touch();
    set((old) => ({ ...old, [k]: v }));
  };
  const inside = (k) => (field) => (v) => {
    touch();
    set((old) => ({ ...old, [k]: { ...old[k], [field]: v } }));
  };
  return [c, put, inside];
}

export function Homepage({ content, save, pending, message, touch }) {
  const [c, put, inside] = useDraft(content, touch);
  const google = inside('google'), banner = inside('banner'), g = c.google || {}, b = c.banner || {};
  return (
    <>
    <h1>Homepage</h1>
    <form className="panel" onSubmit={(e) => {
      e.preventDefault();
      save({ ...c, banner: b.text ? b : null }, 'Homepage saved');
    }}>
      <Group title="Announcement banner" hint={b.text || 'No banner'} open={!!b.text}>
        <div className="formGrid">
          <Text full label="Banner text" maxLength={160} placeholder="Leave empty for no banner" value={b.text} set={banner('text')} />
          <Text full label="Link (optional)" maxLength={300} placeholder="/tours/krabi/ or https://…" value={b.link} set={banner('link')} />
          <Text type="date" label="Show from" value={b.from} set={banner('from')} />
          <Text type="date" label="Show until" value={b.until} set={banner('until')} />
        </div>
      </Group>
      <Group title="Seasonal offers" hint={c.offers.length ? c.offers.length + ' added' : 'Hidden until you add one'}>
        <Rows items={c.offers} set={put('offers')} blank={{ title: '', text: '', photo: '', link: '', from: '', until: '' }} add="Add offer" name="offer">
          {(o, up) => (
            <>
              <Text full label="Title" required maxLength={90} value={o.title} set={(title) => up({ title })} />
              <Text full area rows={2} label="Details" maxLength={300} value={o.text} set={(text) => up({ text })} />
              <Text full label="Link (optional)" maxLength={300} placeholder="/tours/krabi/" value={o.link} set={(link) => up({ link })} />
              <Text type="date" label="Show from" value={o.from} set={(from) => up({ from })} />
              <Text type="date" label="Show until" value={o.until} set={(until) => up({ until })} />
              <Picker label="Photo" optional value={o.photo} onChange={(photo) => up({ photo })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Section order" hint="Move or hide parts of the homepage">
        <ul className="orderList">
          {c.sections.map((s, i) => (
            <li key={s.id}>
              <span className={s.show ? '' : 'mutedText'}>{homeSections[s.id]}</span>
              {s.id !== 'tours' && (
                <button type="button" className="textBtn" onClick={() => put('sections')(c.sections.map((x) => (x === s ? { ...s, show: !s.show } : x)))}>
                  {s.show ? <><Eye size={16} /> Shown</> : <><EyeOff size={16} /> Hidden</>}
                </button>
              )}
              <div className="rowTools">
                <button type="button" aria-label={'Move ' + homeSections[s.id] + ' up'} disabled={!i} onClick={() => put('sections')(move(c.sections, i, -1))}><ChevronUp size={18} /></button>
                <button type="button" aria-label={'Move ' + homeSections[s.id] + ' down'} disabled={i === c.sections.length - 1} onClick={() => put('sections')(move(c.sections, i, 1))}><ChevronDown size={18} /></button>
              </div>
            </li>
          ))}
        </ul>
      </Group>
      <Group title="Google rating" hint={g.rating ? g.rating + ' from ' + g.count + ' reviews' : 'Hidden'} open>
        <p>Open your Google listing, copy the rating and number of reviews, and update the date. Nothing here connects to Google.</p>
        <div className="formGrid">
          <Text type="number" step="0.1" min={1} max={5} label="Rating" value={g.rating ?? ''} set={(v) => google('rating')(v === '' ? '' : Number(v))} />
          <Text type="number" min={0} step={1} label="Number of reviews" value={g.count ?? ''} set={(v) => google('count')(v === '' ? '' : Number(v))} />
          <Text full type="url" label="Link to your Google reviews" maxLength={500} value={g.url} set={google('url')} />
          <Text type="date" label="Checked on" max={indiaToday()} value={g.asOf} set={google('asOf')} />
          {g.url && <a className="textBtn" href={g.url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open the link</a>}
        </div>
      </Group>
      <Group title="Customer reviews" hint={c.reviews.length ? c.reviews.length + ' shown' : 'Hidden until you add one'}>
        <p>Paste real reviews that the customer is happy for you to show. Keep their wording.</p>
        <Rows items={c.reviews} set={put('reviews')} blank={{ name: '', text: '', trip: '', when: '' }} add="Add review" name="review">
          {(r, up) => (
            <>
              <Text full label="Customer name" required maxLength={80} value={r.name} set={(name) => up({ name })} />
              <Text full area label="Review" required maxLength={1500} value={r.text} set={(text) => up({ text })} />
              <Text label="Trip (optional)" maxLength={90} value={r.trip} set={(trip) => up({ trip })} />
              <Text label="When (optional)" maxLength={40} placeholder="May 2026" value={r.when} set={(when) => up({ when })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Customer trip photos" hint={c.tripPhotos.length ? c.tripPhotos.length + ' shown' : 'Hidden until you add one'}>
        <p>Ask before you publish a photo of someone, especially children.</p>
        <Uploader label="Upload trip photos" onDone={(paths) => put('tripPhotos')([...c.tripPhotos, ...paths.map((photo) => ({ photo, caption: '' }))].slice(0, 60))} />
        <Rows items={c.tripPhotos} set={put('tripPhotos')} blank={{ photo: '', caption: '' }} add="Add from library" name="photo">
          {(p, up) => (
            <>
              <Picker label="Photo" choices={[]} value={p.photo} onChange={(photo) => up({ photo })} />
              <Text full label="Caption" maxLength={120} value={p.caption} set={(caption) => up({ caption })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Team" hint={c.team.length ? c.team.length + ' shown' : 'Hidden until you add someone'}>
        <Rows items={c.team} set={put('team')} blank={{ name: '', role: '', bio: '', photo: '' }} add="Add person" name="person">
          {(p, up) => (
            <>
              <Text label="Name" required maxLength={80} value={p.name} set={(name) => up({ name })} />
              <Text label="Role" required maxLength={90} value={p.role} set={(role) => up({ role })} />
              <Text full area rows={2} label="Short introduction" maxLength={500} value={p.bio} set={(bio) => up({ bio })} />
              <Picker label="Photo" optional choices={[]} value={p.photo} onChange={(photo) => up({ photo })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Accreditations" hint={c.accreditations.length ? c.accreditations.length + ' shown' : 'Hidden until you add one'}>
        <p>Add only registrations and memberships that are current.</p>
        <Rows items={c.accreditations} set={put('accreditations')} blank={{ name: '', detail: '', photo: '' }} add="Add accreditation" name="accreditation">
          {(a, up) => (
            <>
              <Text label="Name" required maxLength={120} value={a.name} set={(name) => up({ name })} />
              <Text label="Registration number or detail" maxLength={200} value={a.detail} set={(detail) => up({ detail })} />
              <Picker label="Logo" optional choices={[]} value={a.photo} onChange={(photo) => up({ photo })} />
            </>
          )}
        </Rows>
      </Group>
      <Group title="Questions and answers" hint={c.faqs.length + ' shown on the homepage and every tour'}>
        <FaqRows items={c.faqs} set={put('faqs')} />
      </Group>
      <Problem text={message} />
      <SaveBar pending={pending} />
    </form>
    </>
  );
}

const freeId = (name, list) => {
  const base = slugify(name) || 'page';
  let id = base;
  for (let n = 2; list.some((x) => x.id === id || x.slug === id); n++) id = base + '-' + n;
  return id;
};
function PageForm({ item, content, save, cancel, pending, message, touch }) {
  const isPolicy = item.type === 'policy', key = isPolicy ? 'policies' : 'pages', list = content[key];
  const fresh = !item.id;
  const [p, edit] = useState(item);
  const set = (k) => (v) => {
    touch();
    edit((old) => ({ ...old, [k]: v }));
  };
  return (
    <form className="panel" onSubmit={(e) => {
      e.preventDefault();
      const { type, ...next } = p;
      if (fresh) next.id = freeId(p.title, list);
      next.slug = slugify(p.slug || p.title) || next.id;
      save({ ...content, [key]: fresh ? [...list, next] : list.map((x) => (x.id === p.id ? next : x)) }, next.title + ' saved');
    }}>
      <div className="split"><h2>{fresh ? (isPolicy ? 'Add a policy' : 'Add a guide') : 'Edit ' + item.title}</h2><button type="button" className="round" aria-label="Cancel" onClick={cancel}><X size={20} /></button></div>
      <div className="formGrid">
        <Text full label="Title" required maxLength={90} value={p.title} set={set('title')} />
        <Text label="Page address" maxLength={56} placeholder={slugify(p.title || '')} hint="Changing this breaks links people have already shared." value={p.slug} set={set('slug')} />
        {!isPolicy && (
          <Field label="Section">
            <select value={p.section} onChange={(e) => set('section')(e.target.value)}>{Object.entries(pageSections).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
        )}
        {!isPolicy && <Text full area rows={2} label="Introduction" required maxLength={400} value={p.intro} set={set('intro')} />}
        <Text full area rows={16} label="Text" required maxLength={isPolicy ? 20000 : 12000} hint="Start a line with ## for a heading or - for a bullet point." value={p.body} set={set('body')} />
        {!isPolicy && <Picker label="Main photo" value={p.photo} onChange={set('photo')} />}
        <Tick label="Show on the website" value={p.visible} set={set('visible')} />
      </div>
      {!isPolicy && (
        <>
          <Group title="Trips on this page" hint={p.suits ? 'Also shows trips marked for this group' : (p.tours || []).length + ' chosen'}>
            <div className="formGrid">{content.tours.map((t) => <Tick key={t.id} label={t.name} value={(p.tours || []).includes(t.id)} set={(on) => set('tours')(on ? [...(p.tours || []), t.id] : p.tours.filter((x) => x !== t.id))} />)}</div>
          </Group>
          <Group title="Questions and answers" hint={(p.faqs || []).length + ' added'}><FaqRows items={p.faqs} set={set('faqs')} /></Group>
          <Group title="Search and sharing"><SeoFields x={p} set={set} title={p.title} text={p.intro} /></Group>
        </>
      )}
      <Problem text={message} />
      <SaveBar pending={pending} label="Save page">
        {!fresh && <button type="button" className="textBtn danger" onClick={() => {
          if (confirm('Delete “' + p.title + '”? History in Settings can bring it back.')) save({ ...content, [key]: list.filter((x) => x.id !== p.id) }, p.title + ' deleted');
        }}><Trash2 size={17} /> Delete</button>}
      </SaveBar>
    </form>
  );
}
export function Pages({ content, edit, begin, save, pending, message, touch }) {
  if (edit) return <PageForm key={edit.id || 'new'} item={edit} content={content} save={save} cancel={() => begin(null)} pending={pending} message={message} touch={touch} />;
  const row = (p, type, path) => (
    <div className="tourRow" key={type + p.id}>
      {p.photo && <img src={thumb(p.photo)} alt="" loading="lazy" />}
      <button className="tourName" onClick={() => begin({ ...p, type })}><strong>{p.title}</strong><small>{path}</small></button>
      <div className="row actions"><span className={'visibility ' + (p.visible ? 'live' : '')}>{p.visible ? 'Visible' : 'Hidden'}</span><button className="round" aria-label={'Edit ' + p.title} onClick={() => begin({ ...p, type })}><Pencil size={17} /></button></div>
    </div>
  );
  return (
    <>
      <div className="split"><h1>Guides</h1><button className="pill primary" onClick={() => begin({ type: 'page', section: 'guides', title: '', slug: '', intro: '', body: '', photo: 'beach', visible: true, tours: [], faqs: [] })}><Plus size={18} /> Add guide</button></div>
      <p>Landing pages, “From Chennai” pages and travel guides.</p>
      <div className="panel list">{content.pages.map((p) => row(p, 'page', pagePath(p)))}</div>
      <div className="split"><h2 className="subHead">Policies</h2><button className="textBtn" onClick={() => begin({ type: 'policy', title: '', slug: '', body: '', visible: true })}><Plus size={17} /> Add policy</button></div>
      <div className="panel list">{content.policies.length ? content.policies.map((p) => row(p, 'policy', '/policies/' + p.slug + '/')) : <div className="noItems">Add your booking, payment and cancellation terms here. They’re linked at the bottom of every page.</div>}</div>
    </>
  );
}

export function PhotoLibrary({ library, notify }) {
  const [error, fail] = useState('');
  return (
    <>
      <div className="split"><h1>Photos</h1></div>
      <p>Upload several at once, then use them on any tour or page. Everything here can be seen by the public, so never add passports, tickets or other private papers.</p>
      <div className="panel"><Uploader label="Upload photos" onDone={(p) => notify(p.length + (p.length === 1 ? ' photo' : ' photos') + ' added')} /></div>
      <Problem text={error} />
      {library.list.length ? (
        <ul className="libraryGrid">
          {library.list.map((p) => (
            <li key={p.path}>
              <a href={p.path} target="_blank" rel="noreferrer"><img src={thumb(p.path)} alt={p.name} loading="lazy" /></a>
              <div><small title={p.name}>{p.name}</small>
                <button type="button" className="danger" aria-label={'Delete ' + p.name} onClick={async () => {
                  if (!confirm('Delete this photo from the library? This can’t be undone.')) return;
                  fail('');
                  try {
                    await api('/photos', 'DELETE', { path: p.path });
                    library.remove(p.path);
                  } catch (e) {
                    fail(e.message);
                  }
                }}><Trash2 size={16} /></button></div>
            </li>
          ))}
        </ul>
      ) : <div className="panel noItems">Your uploaded photos will appear here.</div>}
    </>
  );
}

function Security({ notify }) {
  const [error, fail] = useState(''), [busy, wait] = useState(false);
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget, v = Object.fromEntries(new FormData(form));
      if (v.password !== v.again) return fail('The two new passwords don’t match.');
      wait(true);
      fail('');
      try {
        await api('/password', 'POST', { current: v.current, password: v.password });
        form.reset();
        notify('Password changed. Other devices are signed out.');
      } catch (err) {
        fail(err.message);
      } finally {
        wait(false);
      }
    }}>
      <div className="formGrid">
        <Field full label="Current password" name="current" type="password" required autoComplete="current-password" maxLength={200} />
        <Field label="New password" name="password" type="password" required minLength={12} maxLength={200} autoComplete="new-password" />
        <Field label="Type it again" name="again" type="password" required minLength={12} maxLength={200} autoComplete="new-password" />
      </div>
      <Problem text={error} />
      <button className="pill primary" disabled={busy}>{busy ? 'Changing…' : 'Change password'}</button>
    </form>
  );
}
function Alerts({ mail, setMail, notify }) {
  const [to, setTo] = useState(mail.to), [error, fail] = useState(''), [busy, wait] = useState(false);
  const run = async (work) => {
    wait(true);
    fail('');
    try {
      await work();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  };
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      run(async () => {
        const r = await api('/settings', 'PUT', { alertTo: to.trim() });
        setMail({ ...mail, to: r.recipient });
        setTo(r.recipient);
        notify('Alert address saved');
      });
    }}>
      <p className={'mailState' + (mail.on ? '' : ' off')}>{mail.on ? 'Email is connected.' : 'Alerts are off because no email provider is connected. You can still set the address now.'}</p>
      <div className="formGrid"><Text full type="email" label="Send new enquiry alerts to" maxLength={150} value={to} set={setTo} hint="Leave empty to use your website email." /></div>
      <Problem text={error} />
      <div className="row">
        <button className="pill primary" disabled={busy}>Save address</button>
        {mail.on && <button type="button" className="pill outline" disabled={busy} onClick={() => run(async () => notify('Test sent to ' + (await api('/test-alert', 'POST', {})).to))}>Send a test</button>}
      </div>
    </form>
  );
}
function History({ restore, rev }) {
  const [list, set] = useState(null), [error, fail] = useState('');
  useEffect(() => {
    api('/history').then((r) => set(r.history), (e) => fail(e.message));
  }, [rev]);
  if (error) return <Problem text={error} />;
  if (!list) return <p>Loading…</p>;
  if (!list.length) return <p>Your changes will be listed here. You can undo any of them.</p>;
  return (
    <ul className="plain">
      {list.map((h) => (
        <li key={h.id}>
          <div><b>{h.label}</b><small>{new Date(h.saved).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</small></div>
          <button type="button" className="textBtn" onClick={() => {
            if (confirm('Put the website back to how it was just before “' + h.label + '”? Later changes are undone too, and you can undo this as well.')) restore(h);
          }}><Undo2 size={16} /> Go back to before this</button>
        </li>
      ))}
    </ul>
  );
}

export function Settings({ content, save, pending, message, touch, mail, setMail, notify, restore, rev }) {
  const [c, put, inside] = useDraft({ ...content, services: content.services.map((s) => ({ ...s, photo: servicePhoto(s) })) }, touch);
  const info = c.info, field = inside('info');
  return (
    <>
      <h1>Settings</h1>
      <form className="panel" onSubmit={(e) => {
        e.preventDefault();
        save(c, 'Website details saved');
      }}>
        <h2>Website details</h2>
        <Group title="Contact" hint={info.phone} open>
          <div className="formGrid">
            <Text type="tel" label="Phone" required maxLength={24} value={info.phone} set={field('phone')} />
            <Text type="tel" label="Second phone" required maxLength={24} value={info.second} set={field('second')} />
            <Text type="tel" label="WhatsApp number" maxLength={24} value={info.whatsapp} set={field('whatsapp')} hint="With country code. Leave empty to hide WhatsApp buttons." />
            <Text type="email" label="Email" required maxLength={150} value={info.email} set={field('email')} />
            <Text full label="Office address" required maxLength={250} value={info.address} set={field('address')} />
          </div>
        </Group>
        <Group title="Social links">
          <div className="formGrid">
            {['facebook', 'instagram', 'youtube'].map((k) => <Text full key={k} type="url" label={k[0].toUpperCase() + k.slice(1)} maxLength={300} placeholder="https://" value={info[k]} set={field(k)} />)}
          </div>
        </Group>
        <Group title="About us">
          <div className="formGrid">
            <Text full label="Heading" required maxLength={110} value={info.title} set={field('title')} />
            <Text full area rows={4} label="Text" required maxLength={850} value={info.about} set={field('about')} />
            <Picker label="About us photo" value={info.aboutPhoto} onChange={field('aboutPhoto')} />
          </div>
        </Group>
        <Group title="Adventure banner">
          <div className="formGrid">
            <Text full label="Heading" required maxLength={110} value={info.adventureTitle} set={field('adventureTitle')} />
            <Text full area label="Introduction" required maxLength={850} value={info.adventureText} set={field('adventureText')} />
            <Picker label="Banner photo" value={info.adventurePhoto} onChange={field('adventurePhoto')} />
          </div>
        </Group>
        <Group title="Services" hint={c.services.length + ' shown'}>
          <Rows items={c.services} set={put('services')} blank={{ title: '', text: '', photo: 'service-planning' }} add="Add service" name="service">
            {(s, up) => (
              <>
                <Text full label="Name" required maxLength={80} value={s.title} set={(title) => up({ title })} />
                <Text full area rows={2} label="Description" required maxLength={800} value={s.text} set={(text) => up({ text })} />
                <Picker label="Photo" choices={[...servicePhotos, ...photos]} value={s.photo} onChange={(photo) => up({ photo })} />
              </>
            )}
          </Rows>
        </Group>
        <Group title="Tour types" hint="Suggestions when you add a tour">
          <div className="formGrid"><Lines full rows={9} label="One type per line" value={c.categories} set={put('categories')} /></div>
        </Group>
        <Problem text={message} />
        <SaveBar pending={pending} />
      </form>
      <section className="panel"><h2>Enquiry alerts</h2><Alerts mail={mail} setMail={setMail} notify={notify} /></section>
      <section className="panel"><h2>Change history</h2><History restore={restore} rev={rev} /></section>
      <section className="panel"><h2>Password</h2><Security notify={notify} /></section>
    </>
  );
}
