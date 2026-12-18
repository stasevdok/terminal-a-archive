import './archive.css';
import type { Metadata, Viewport } from 'next';
import { base } from '../lib/model';
export const metadata: Metadata = {
  title: 'Архив Терминала А',
  description: 'Артефакты, люди, события и подборки ЦСИ «Терминал А»',
  icons: { icon: { url: base + '/ui/favicon.svg', type: 'image/svg+xml', sizes: 'any' } },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ebebe7' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head>
        {['NeutralFace', 'MedeoSans'].map((f) => (
          <link
            key={f}
            rel="preload"
            href={base + '/fonts/' + f + '.woff2'}
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        ))}
        <style>
          {'@font-face{font-family:Neutral;src:url("' +
            base +
            '/fonts/NeutralFace.woff2") format("woff2");font-display:swap}@font-face{font-family:Medeo;src:url("' +
            base +
            '/fonts/MedeoSans.woff2") format("woff2");font-weight:100 900;font-display:swap}'}
        </style>
      </head>
      <body>{children}</body>
    </html>
  );
}
