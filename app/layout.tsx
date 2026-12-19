import type { Metadata } from 'next';
import './globals.css';
import AppShell from '@/components/AppShell';
import BanWatch from '@/components/BanWatch';

export const metadata: Metadata = {
  title: 'Glass Hub · 资源总管',
  description: '液态玻璃风格的个人资源站',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>
        <AppShell>{children}</AppShell>
        <BanWatch />
      </body>
    </html>
  );
}
