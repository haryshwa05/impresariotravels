import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { api } from './api.js';
import { Problem } from './ui.jsx';

export function Gate({ state, code, enter, retry, message }) {
  const [reset, setReset] = useState(false), [error, fail] = useState(''), [busy, wait] = useState(false);
  const setup = state === 'setup' || reset;
  async function submit(e) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget));
    if (setup && v.password !== v.again) return fail('The two passwords don’t match.');
    wait(true);
    fail('');
    try {
      await api(setup ? '/setup' : '/login', 'POST', setup ? { code: v.code, password: v.password } : { password: v.password });
      await enter();
    } catch (err) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="gate">
      <div className="gateCopy">
        <LockKeyhole size={30} />
        <h1>Travel desk</h1>
        {state === 'loading' && <p>Opening the portal…</p>}
        {state === 'failed' && <><p role="alert">{message}</p><button className="pill primary" onClick={retry}>Try again</button></>}
        {(state === 'login' || state === 'setup') && (
          <form onSubmit={submit} key={setup ? 'setup' : 'login'}>
            {setup && !code ? (
              <p>
                {state === 'setup' ? 'The portal isn’t set up yet.' : 'To reset your password, you need a new setup code.'}{' '}
                Add a new SETUP_CODE to the hosting settings, then reload this page. The README explains how.
              </p>
            ) : (
              <>
                <p>{setup ? 'Enter the setup code from the hosting settings, then choose your password. Each code works once.' : 'Sign in to manage tours and enquiries.'}</p>
                {/* Lets password managers label the saved entry. */}
                <input type="text" name="username" autoComplete="username" value="Impresario owner" readOnly hidden />
                {setup && <label>Setup code<input name="code" required autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>}
                <label>
                  {setup ? 'New password' : 'Password'}
                  <input name="password" type="password" required minLength={setup ? 12 : 1} maxLength={200} autoComplete={setup ? 'new-password' : 'current-password'} />
                  {setup && <small>At least 12 characters. Three or four unrelated words work well.</small>}
                </label>
                {setup && <label>Type it again<input name="again" type="password" required maxLength={200} autoComplete="new-password" /></label>}
                <Problem text={error} />
                <button className="pill primary" disabled={busy}>{busy ? 'One moment…' : setup ? 'Save password and sign in' : 'Sign in'}</button>
              </>
            )}
            {state === 'login' && (
              <button type="button" className="textBtn" onClick={() => { setReset(!reset); fail(''); }}>{reset ? 'Back to sign in' : 'Forgot your password?'}</button>
            )}
          </form>
        )}
      </div>
      <img alt="" src="/images/railay-sm.webp" />
    </section>
  );
}
