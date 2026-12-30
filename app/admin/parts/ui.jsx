import { createContext, useContext, useRef, useState } from 'react';
import { Camera, Check, ChevronDown, ChevronUp, Plus, Trash2, Upload } from 'lucide-react';
import { photos, thumb } from '../../content.js';
import { move, uploadPhoto } from './api.js';

// The portal's photo library, shared by every picker.
export const Library = createContext({ list: [], add() {} });

export function Field({ label, hint, full, children, ...props }) {
  return (
    <label className={full ? 'full' : ''}>
      {label}
      {children || <input {...props} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}
// value/onChange wrapper so forms can pass plain strings around.
export function Text({ value, set, area, rows = 3, ...props }) {
  const { label, hint, full, ...rest } = props;
  const shared = { value: value ?? '', onChange: (e) => set(e.target.value), ...rest };
  return (
    <Field label={label} hint={hint} full={full}>
      {area ? <textarea rows={rows} {...shared} /> : <input {...shared} />}
    </Field>
  );
}
export function Tick({ label, value, set }) {
  return (
    <label className="tick full">
      <input type="checkbox" checked={!!value} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  );
}
export const Problem = ({ text }) => (text ? <div className="error" role="alert">{text}</div> : null);

export function Group({ title, hint, open, children }) {
  // Only the starting state: a section must not close by itself while someone is typing in it.
  const [start] = useState(open);
  return (
    <details className="group" open={start}>
      <summary><span><b>{title}</b>{hint && <small>{hint}</small>}</span><ChevronDown size={19} aria-hidden="true" /></summary>
      <div className="groupBody">{children}</div>
    </details>
  );
}

// An ordered list of anything: add, remove and reorder rows.
export function Rows({ items, set, blank, add, name, children }) {
  return (
    <div className="rows">
      {items.map((item, i) => (
        <div className="rowItem" key={i}>
          <div className="formGrid">{children(item, (patch) => set(items.map((x, j) => (j === i ? (typeof patch === 'object' && !Array.isArray(patch) ? { ...x, ...patch } : patch) : x))), i)}</div>
          <div className="rowTools">
            <button type="button" aria-label={'Move ' + name + ' ' + (i + 1) + ' up'} disabled={!i} onClick={() => set(move(items, i, -1))}><ChevronUp size={18} /></button>
            <button type="button" aria-label={'Move ' + name + ' ' + (i + 1) + ' down'} disabled={i === items.length - 1} onClick={() => set(move(items, i, 1))}><ChevronDown size={18} /></button>
            <button type="button" className="danger" aria-label={'Remove ' + name + ' ' + (i + 1)} onClick={() => set(items.filter((_, j) => j !== i))}><Trash2 size={17} /></button>
          </div>
        </div>
      ))}
      <button type="button" className="textBtn" onClick={() => set([...items, structuredClone(blank)])}><Plus size={17} /> {add}</button>
    </div>
  );
}
export function FaqRows({ items, set }) {
  return (
    <Rows items={items || []} set={set} blank={{ q: '', a: '' }} add="Add question" name="question">
      {(f, up) => (
        <>
          <Text full label="Question" required maxLength={200} value={f.q} set={(q) => up({ q })} />
          <Text full area rows={2} label="Answer" required maxLength={1500} value={f.a} set={(a) => up({ a })} />
        </>
      )}
    </Rows>
  );
}
// One item per line. Keeps the raw text while typing so blank lines and spaces behave normally.
export function Lines({ value, set, ...props }) {
  const [raw, setRaw] = useState((value || []).join('\n'));
  return (
    <Text area value={raw} {...props} set={(t) => {
      setRaw(t);
      set(t.split('\n').map((s) => s.trim()).filter(Boolean));
    }} />
  );
}

export function Uploader({ onDone, label = 'Upload', multiple = true }) {
  const input = useRef(null), library = useContext(Library);
  const [busy, setBusy] = useState(''), [error, fail] = useState('');
  async function run(e) {
    const files = [...e.target.files];
    e.target.value = '';
    fail('');
    const done = [], problems = [];
    for (const [i, file] of files.entries()) {
      setBusy('Uploading ' + (i + 1) + ' of ' + files.length + '…');
      try {
        const path = await uploadPhoto(file);
        library.add({ path, name: file.name, added: Date.now() });
        done.push(path);
      } catch (err) {
        problems.push(err.message);
      }
    }
    setBusy('');
    if (problems.length) fail(problems.join(' '));
    if (done.length) onDone(done);
  }
  return (
    <>
      <button type="button" disabled={!!busy} className="textBtn" onClick={() => input.current.click()}>
        <Upload size={15} /> <span aria-live="polite">{busy || label}</span>
      </button>
      <input hidden ref={input} type="file" multiple={multiple} accept="image/jpeg,image/png,image/webp" onChange={run} />
      <Problem text={error} />
    </>
  );
}
function PhotoGrid({ chosen, pick, choices }) {
  const { list } = useContext(Library);
  const all = [...list.map((p) => [p.path, p.name]), ...choices.map((p) => [p, p.replace(/-/g, ' ')])];
  return (
    <div className="photoGrid">
      {all.map(([p, name]) => (
        <button type="button" key={p} title={name} aria-label={name} aria-pressed={chosen.includes(p)} onClick={() => pick(p)}>
          <img src={thumb(p)} loading="lazy" alt="" />
          {chosen.includes(p) && <Check size={18} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
export function Picker({ label, value, onChange, optional = false, choices = photos }) {
  const [open, toggle] = useState(false);
  return (
    <div className="picker full">
      <div className="photoRow">
        {value ? <img src={thumb(value)} alt="" /> : <Camera />}
        <div>
          <b>{label}</b>
          <div className="row">
            <button type="button" className="textBtn" aria-expanded={open} onClick={() => toggle(!open)}>{open ? 'Close library' : 'Choose photo'}</button>
            <Uploader multiple={false} onDone={([p]) => { onChange(p); toggle(false); }} />
            {optional && value && <button type="button" className="textBtn danger" onClick={() => onChange('')}>Remove</button>}
          </div>
        </div>
      </div>
      {open && <PhotoGrid chosen={[value]} choices={choices} pick={(p) => { onChange(p); toggle(false); }} />}
    </div>
  );
}
export function GalleryPicker({ value, set }) {
  const [open, toggle] = useState(false);
  return (
    <div className="full">
      {value.length > 0 && (
        <ul className="galleryEdit">
          {value.map((p, i) => (
            <li key={p}>
              <img src={thumb(p)} alt={'Gallery photo ' + (i + 1)} />
              <div>
                <button type="button" aria-label="Move earlier" disabled={!i} onClick={() => set(move(value, i, -1))}><ChevronUp size={16} /></button>
                <button type="button" aria-label="Move later" disabled={i === value.length - 1} onClick={() => set(move(value, i, 1))}><ChevronDown size={16} /></button>
                <button type="button" className="danger" aria-label="Remove from gallery" onClick={() => set(value.filter((x) => x !== p))}><Trash2 size={15} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <button type="button" className="textBtn" aria-expanded={open} onClick={() => toggle(!open)}>{open ? 'Close library' : 'Choose from library'}</button>
        <Uploader label="Upload photos" onDone={(paths) => set([...value, ...paths].slice(0, 40))} />
      </div>
      {open && <PhotoGrid chosen={value} choices={photos} pick={(p) => set(value.includes(p) ? value.filter((x) => x !== p) : [...value, p].slice(0, 40))} />}
    </div>
  );
}
export function SaveBar({ pending, label = 'Save changes', children }) {
  return (
    <div className="saveBar row">
      {children}
      <button className="pill primary" disabled={pending}><Check size={17} /> {pending ? 'Saving…' : label}</button>
    </div>
  );
}
