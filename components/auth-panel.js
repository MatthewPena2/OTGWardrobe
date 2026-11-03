export default function AuthPanel({ mode, googleEnabled }) {
  const signup = mode === 'signup';
  const action = signup ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email';

  return <>
    <main className="auth-page">
      <section className="auth-intro">
        <a className="brand auth-brand" href="/login" aria-label="OTGWardrobe home"><span className="brand-mark">o.</span><span className="brand-name">OTG<span>Wardrobe</span></span></a>
        <div className="auth-editorial">
          <span className="eyebrow">A LITTLE ROOM TO GET DRESSED</span>
          <h1>Make more of what you already own.</h1>
          <p>A thoughtful home for the things you love wearing, the combinations you discover, and the plans ahead.</p>
          <div className="auth-illustration" aria-hidden="true">
            <div className="auth-sun"></div>
            <svg viewBox="0 0 300 270" fill="none"><path d="M142 39c-2-14 9-20 18-16 9 4 9 16 0 21l-10 7-92 67c-10 7-5 19 8 19h178c13 0 18-12 8-19l-55-40" stroke="#6e795e" strokeWidth="5" strokeLinecap="round"/><path d="m113 128 37 78 37-78" fill="#87967a"/><path d="m88 130 62 18 62-18-12 97H100z" fill="#87967a"/><path d="M150 148v75m-42-91 42 37 42-37" stroke="#e7eadf" strokeWidth="3"/></svg>
          </div>
        </div>
        <p className="auth-footnote">A personal space for your wardrobe.</p>
      </section>
      <section className="auth-panel-wrap">
        <div className="auth-card">
          <span className="eyebrow">YOUR WARDROBE, IN ONE PLACE</span>
          <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
          <p className="auth-card-subtitle">{signup ? 'Start with a few pieces. Add the rest as you go.' : 'Sign in to pick up where you left off.'}</p>
          <nav className="auth-tabs" aria-label="Account access">
            <a role="tab" aria-selected={!signup} className={!signup ? 'selected' : ''} href="/login">Sign in</a>
            <a role="tab" aria-selected={signup} className={signup ? 'selected' : ''} href="/signup">Create account</a>
          </nav>
          <form className="auth-form" data-auth-form data-mode={mode} method="post" action={action}>
            {googleEnabled && <button className="button button-secondary google-button" type="button" data-google-signin><span className="google-mark">G</span>Continue with Google</button>}
            {googleEnabled && <div className="auth-divider"><span>or use email</span></div>}
            {signup && <label className="auth-field"><span>Your name</span><input autoComplete="name" name="name" placeholder="Alex Morgan" maxLength={80} required /></label>}
            <label className="auth-field"><span>Email address</span><input autoComplete="email" type="email" name="email" placeholder="you@example.com" maxLength={254} required /></label>
            <label className="auth-field"><span>Password</span><input autoComplete={signup ? 'new-password' : 'current-password'} type="password" name="password" placeholder={signup ? 'At least 10 characters' : 'Enter your password'} minLength={signup ? 10 : 1} maxLength={128} required />{signup && <small>Use at least 10 characters.</small>}</label>
            <p className="auth-error" data-auth-error role="alert" aria-live="polite" hidden></p>
            <button className="button button-primary auth-submit" type="submit" data-submit>{signup ? 'Create account' : 'Sign in'}<span aria-hidden="true">→</span></button>
          </form>
          <p className="auth-privacy">Your account and sign-in session are stored securely in MongoDB.</p>
        </div>
      </section>
    </main>
  </>;
}
