import Script from 'next/script';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '../lib/auth';

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');

  return <>
    <div className="app-shell" data-user-id={session.user.id} data-user-name={session.user.name} data-user-email={session.user.email}>
      <aside className="sidebar" id="sidebar">
        <a className="brand" href="#wardrobe" aria-label="OTGWardrobe home"><span className="brand-mark">o.</span><span className="brand-name">OTG<span>Wardrobe</span></span></a>
        <p className="nav-caption">YOUR SPACE</p>
        <nav className="primary-nav" aria-label="Main navigation">
          <button className="nav-link active" data-page="wardrobe"><span className="nav-icon">▧</span><span>My Wardrobe</span><span className="nav-count" id="wardrobe-count">0</span></button>
        </nav>
        <div className="sidebar-tools"><p>STYLE TOOLS</p><button type="button" data-action="start-online-search"><span>⌕</span><span>Online search</span><b>↗</b></button><button type="button" data-action="quick-outfit-lookup"><span>✳</span><span>Online Outfit Search</span><b>↗</b></button></div>
        <div className="sidebar-bottom"><div className="sidebar-note"><span className="note-spark">✳</span><p>Good style starts with loving what you already own.</p></div></div>
      </aside>
      <main className="main-content">
        <header className="topbar"><button className="mobile-menu" id="mobile-menu" aria-label="Open navigation">☰</button><div className="breadcrumbs"><span>MY SPACE</span><span className="crumb-separator">/</span><strong id="current-section">My Wardrobe</strong></div><div className="topbar-actions"><span className="date-display" id="date-display"></span><button className="tutorial-button" id="help-button" aria-label="Open tutorial">Tutorial</button><button className="topbar-profile-button" id="profile-button" aria-label="Open account"><span className="avatar small-avatar" id="avatar">A</span></button></div></header>
        <div className="page-wrap">
          <section className="page active-page" id="page-wardrobe"></section>
        </div>
      </main>
    </div>
    <div className="toast" id="toast" role="status" aria-live="polite"></div>
    <div className="modal-root" id="modal-root"></div>
    <Script src="/app.js" strategy="afterInteractive" />
  </>;
}
