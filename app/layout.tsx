import type { Metadata } from 'next';
import './globals.css';
import SakuraParticles from '@/components/SakuraParticles';
import Sidebar from '@/components/Sidebar';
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
        <SakuraParticles />
        <Sidebar />
        <main className="main page-enter">{children}</main>
        <BanWatch />
      </body>
    </html>
  );
}
