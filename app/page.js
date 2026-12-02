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
        <a className="brand" href="#today" aria-label="OTGWardrobe home"><span className="brand-mark">o.</span><span className="brand-name">OTG<span>Wardrobe</span></span></a>
        <p className="nav-caption">YOUR SPACE</p>
        <nav className="primary-nav" aria-label="Main navigation">
          <button className="nav-link active" data-page="today"><span className="nav-icon">⌂</span><span>Today</span></button>
          <button className="nav-link" data-page="wardrobe"><span className="nav-icon">▧</span><span>My Wardrobe</span><span className="nav-count" id="wardrobe-count">0</span></button>
          <button className="nav-link" data-page="outfits"><span className="nav-icon">◈</span><span>Outfits</span><span className="nav-count" id="outfit-count">0</span></button>
          <button className="nav-link" data-page="online-search"><span className="nav-icon">⌕</span><span>Online search</span></button>
        </nav>
        <div className="sidebar-bottom"><div className="sidebar-note"><span className="note-spark">✳</span><p>Good style starts with loving what you already own.</p></div><button className="profile-button" id="profile-button"><span className="avatar" id="avatar">A</span><span className="profile-copy"><strong id="profile-name">{session.user.name}</strong><small>My account</small></span><span className="profile-menu">···</span></button></div>
      </aside>
      <main className="main-content">
        <header className="topbar"><button className="mobile-menu" id="mobile-menu" aria-label="Open navigation">☰</button><div className="breadcrumbs"><span>MY SPACE</span><span className="crumb-separator">/</span><strong id="current-section">Today</strong></div><div className="topbar-actions"><span className="date-display" id="date-display"></span><button className="icon-button" id="help-button" aria-label="Help">?</button><span className="avatar small-avatar">A</span></div></header>
        <div className="page-wrap">
          <section className="page active-page" id="page-today"></section>
          <section className="page" id="page-wardrobe"></section>
          <section className="page" id="page-outfits"></section>
          <section className="page" id="page-online-search"></section>
        </div>
      </main>
    </div>
    <div className="toast" id="toast" role="status" aria-live="polite"></div>
    <div className="modal-root" id="modal-root"></div>
    <Script src="/app.js" strategy="afterInteractive" />
  </>;
}
