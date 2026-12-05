import '../styles.css';
import './auth.css';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/next';

export const metadata = {
  title: 'OTGWardrobe — a better kind of getting dressed',
  description: 'A thoughtful home for everything in your wardrobe.',
};

export default function RootLayout({ children }) {
  return <html lang="en"><body><Script src="/login.js" strategy="beforeInteractive" />{children}<Analytics /></body></html>;
}
