'use client';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useRef, useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export default function Sidebar() {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  const [role, setRole] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    setRole(localStorage.getItem('role') || '');
    setLoggedIn(!!localStorage.getItem('token'));
  }, [pathname]);

  const navItems = [
    { icon: '🏠', label: '首页', href: '/' },
    { icon: '📦', label: '资源', href: '/#resources' },
    { icon: '⬆️', label: '上传', href: '/#upload' },
    { icon: '🎆', label: '跨年下载', href: '/download' },
    ...(loggedIn ? [{ icon: '📝', label: '发文章', href: '/admin' }] : []),
    { icon: '📝', label: '注册', href: '/register' },
    { icon: '🔐', label: '登录', href: '/login' },
  ];

  const onMove = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', e.clientX - r.left + 'px');
    el.style.setProperty('--my', e.clientY - r.top + 'px');
  };

  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const ripple = document.createElement('span');
    const size = Math.max(r.width, r.height);
    ripple.className = 'ripple';
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = e.clientX - r.left - size / 2 + 'px';
    ripple.style.top = e.clientY - r.top - size / 2 + 'px';
    el.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  };

  return (
    <aside ref={ref} className="glass sidebar" onMouseMove={onMove}>
      <div className="sidebar-logo">Glass Hub</div>
      <nav className="nav-list">
        {navItems.map(item => {
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href.split('#')[0]);

          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onClick}
              className={'nav-item ' + (active ? 'active' : '')}
            >
              {active && (
                <motion.div
                  layoutId="glass-slider"
                  className="glass-slider"
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                />
              )}
              <span className="nav-icon" style={{ position: 'relative', zIndex: 1 }}>
                {item.icon}
              </span>
              <span style={{ position: 'relative', zIndex: 1 }}>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="sidebar-footer">液态玻璃 · OriginOS 7 满血动效</div>
    </aside>
  );
}
