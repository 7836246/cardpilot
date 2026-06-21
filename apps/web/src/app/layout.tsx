import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CardPilot',
  description: 'AI-native open-source virtual-goods delivery system',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
