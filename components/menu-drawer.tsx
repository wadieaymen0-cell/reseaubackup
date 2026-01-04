'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Menu } from 'lucide-react';
import { prefetchRoute } from '@/lib/route-prefetch';
import { useLoading } from '@/lib/loading-context';
import { useTranslation } from '@/lib/i18n';

export function MenuDrawer() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { startLoading } = useLoading();
  const { t } = useTranslation();

  const menuItems = [
    { href: '/feed', label: t('navigation.home'), image: 'https://images.unsplash.com/photo-1501183638710-841dd1904471?w=100&h=100&fit=crop' },
    { href: '/network', label: t('navigation.network'), image: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=100&h=100&fit=crop' },
    { href: '/cofounder-match', label: t('navigation.cofounderMatch'), image: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=100&h=100&fit=crop' },
    { href: '/events', label: t('navigation.events'), image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=100&h=100&fit=crop' },
    { href: '/messages', label: t('navigation.messages'), image: 'https://images.unsplash.com/photo-1577563908411-5077b6dc7624?w=100&h=100&fit=crop' },
    { href: '/communities', label: t('navigation.communities'), image: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=100&h=100&fit=crop' },
  ];

  const isActive = (href: string) => {
    if (href === '/feed') return pathname === '/' || pathname === '/feed';
    return pathname.startsWith(href);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button id="menu-drawer-trigger" variant="ghost" size="icon" className="menu-drawer-trigger md:mr-2 text-gray-300 hover:text-amber-400 hover:bg-gray-900">
          <Menu id="menu-icon" className="menu-icon h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent id="menu-drawer-content" side="left" className="menu-drawer-content w-72 bg-gray-950 border-gray-800">
        <SheetHeader id="menu-drawer-header" className="menu-drawer-header">
          <SheetTitle id="menu-drawer-title" className="menu-drawer-title flex items-center gap-3">
            <div id="menu-drawer-logo-wrapper" className="menu-drawer-logo-wrapper relative w-10 h-10 rounded-lg overflow-hidden ring-2 ring-amber-500 flex-shrink-0">
              <Image
                src="/logo_simple_square.png"
                alt="ReseautageClub Logo"
                fill
                sizes="40px"
                className="menu-drawer-logo-image object-cover"
                priority
              />
            </div>
            <span id="menu-drawer-brand-text" className="menu-drawer-brand-text text-xl font-bold bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent">ReseautageClub</span>
          </SheetTitle>
        </SheetHeader>
        <Separator id="menu-drawer-separator" className="menu-drawer-separator my-4 bg-gray-800" />
        <nav id="menu-drawer-nav" className="menu-drawer-nav flex flex-col space-y-1">
          {menuItems.map((item) => {
            const active = isActive(item.href);
            const menuItemId = `menu-item-${item.href.replace(/\//g, '-')}`;
            return (
              <Link
                key={item.href}
                id={menuItemId}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  // Only show loading if navigating to a different page
                  if (pathname !== item.href && (item.href !== '/feed' || pathname !== '/')) {
                    startLoading(`Loading ${item.label}...`);
                  }
                  setOpen(false);
                }}
                onMouseEnter={() => prefetchRoute(router, item.href)}
                onTouchStart={() => prefetchRoute(router, item.href)}
                className={`menu-drawer-item flex items-center gap-3 px-3 py-3 rounded-lg transition-all ${
                  active
                    ? 'menu-drawer-item-active bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-amber-400 font-semibold border border-amber-500/30'
                    : 'menu-drawer-item-inactive text-gray-300 hover:bg-gray-900 hover:text-amber-400'
                }`}
              >
                <div className="menu-drawer-item-icon relative w-8 h-8 rounded-full overflow-hidden ring-2 ring-amber-500/50 flex-shrink-0">
                  <Image
                    src={item.image}
                    alt={item.label}
                    fill
                    sizes="32px"
                    className="object-cover"
                  />
                </div>
                <span className="menu-drawer-item-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}