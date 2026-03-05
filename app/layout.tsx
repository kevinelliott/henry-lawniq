import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LawnIQ — Seasonal Revenue Intelligence for Landscaping Businesses',
  description: 'Know your cash flow 6 months ahead. Price every property right. Never underbid again. $19/mo.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white text-gray-900 antialiased">{children}</body>
    </html>
  );
}
