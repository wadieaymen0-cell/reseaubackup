"use client";

import { memo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/lib/auth-context';
import { useLoading } from '@/lib/loading-context';
import { Button } from '@/components/ui/button';
import { MenuDrawer } from '@/components/menu-drawer';
import { UserMenu } from '@/components/user-menu';
import { NotificationBell } from '@/components/notification-bell';
import { usePrefetchRoutes } from '@/lib/route-prefetch';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useTranslation } from '@/lib/i18n';

export const Navigation = memo(function Navigation() {
  const { user } = useAuth();
  const { startLoading } = useLoading();
  const { t } = useTranslation();

  usePrefetchRoutes();

  return (
    <nav id="main-navigation" className="main-navigation sticky top-0 z-50 bg-gray-950 border-b-2 border-gray-800 shadow-lg safe-top">
      <div id="nav-container" className="nav-container max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div id="nav-content" className="nav-content flex justify-between items-center h-14 sm:h-16">
          <div id="nav-left" className="nav-left flex items-center space-x-1 sm:space-x-2 min-w-0 flex-1">
            {user && <MenuDrawer />}
            <Link
              id="nav-logo-link"
              href={user ? "/feed" : "/"}
              className="nav-logo-link flex items-center space-x-1.5 sm:space-x-2 group min-w-0"
              onClick={() => startLoading('Loading...')}
            >
              <div id="nav-logo-wrapper" className="nav-logo-wrapper relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg overflow-hidden ring-2 ring-amber-500 group-hover:ring-amber-400 transition-all flex-shrink-0">
                <Image
                  src="/logo_simple_square.png"
                  alt="ReseautageClub Logo"
                  fill
                  sizes="(max-width: 640px) 32px, 40px"
                  className="nav-logo-image object-cover"
                  priority
                />
              </div>
              <div className="flex flex-col items-start hidden sm:block">
                <div className="flex items-baseline gap-1.5">
                  <span id="nav-brand-text" className="nav-brand-text text-base sm:text-xl font-bold bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent truncate">ReseautageClub</span>
                  <span className="text-[10px] text-gray-500 font-medium">v0.1.0</span>
                </div>
                {process.env.NEXT_PUBLIC_ENV !== 'production' && (
                  <span className="text-[9px] text-amber-400/70 font-mono uppercase tracking-wider">
                    {process.env.NEXT_PUBLIC_ENV || 'dev'}
                  </span>
                )}
              </div>
            </Link>
          </div>

          <div id="nav-right" className="nav-right flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <LanguageSwitcher />
            {user ? (
              <div id="nav-auth-section" className="nav-auth-section flex items-center gap-1 sm:gap-2">
                <NotificationBell />
                <UserMenu />
              </div>
            ) : (
              <div id="nav-guest-section" className="nav-guest-section flex items-center space-x-2 sm:space-x-4">
                <Link id="nav-signin-link" href="/sign-in" onClick={() => startLoading(t('common.loading'))}>
                  <Button id="nav-signin-button" variant="ghost" size="sm" className="nav-signin-button text-gray-300 hover:bg-gray-900 hover:text-amber-400 h-9 px-3 text-sm">{t('auth.signIn')}</Button>
                </Link>
                <Link id="nav-signup-link" href="/sign-up" onClick={() => startLoading(t('common.loading'))}>
                  <Button id="nav-signup-button" size="sm" className="nav-signup-button bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-900 font-semibold shadow-md hover:shadow-lg transition-all h-9 px-3 text-sm">{t('auth.createAccount')}</Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
});
