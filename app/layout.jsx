import localFont from 'next/font/local';
import './base.css';

const body = localFont({
  src: '../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
  weight: '100 1000',
  display: 'swap',
  variable: '--sans',
});
const heading = localFont({
  src: '../node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2',
  weight: '400',
  display: 'swap',
  variable: '--serif',
});
const handwriting = localFont({
  src: '../node_modules/@fontsource/caveat/files/caveat-latin-600-normal.woff2',
  weight: '600',
  display: 'swap',
  variable: '--hand',
});

// Titles, descriptions and share tags for public pages come from worker/seo.js, because they
// depend on what the owner has published. Setting them here as well would duplicate them.
export const metadata = { icons: { icon: '/icon.png' } };
export const viewport = { themeColor: '#ffffff' };
export default function Layout({ children }) {
  return (
    <html lang="en-IN" className={[body.variable, heading.variable, handwriting.variable].join(' ')}>
      <body>{children}</body>
    </html>
  );
}
