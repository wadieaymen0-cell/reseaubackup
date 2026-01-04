"use client";

import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoading } from '@/lib/loading-context';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { User, LogOut, Settings, CreditCard, UserCircle } from 'lucide-react';
import { StorageAvatar } from '@/components/storage-avatar';
import { useTranslation } from '@/lib/i18n';

export function UserMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const { startLoading } = useLoading();
  const { t } = useTranslation();

  const handleLogout = () => {
    startLoading(t('userMenu.signingOut'));
    logout();
    router.push('/');
  };

  if (!user) return null;

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          id="user-menu-trigger"
          variant="outline"
          className="user-menu-trigger flex items-center gap-2 cursor-pointer hover:bg-gray-900 hover:text-amber-400 border-gray-800"
          onClick={() => {
            startLoading(t('userMenu.loadingProfile'));
            router.push('/profile');
          }}
        >
          <StorageAvatar
            src={user.avatarUrl}
            alt={user.fullName}
            fallback={getInitials(user.fullName)}
            className="user-menu-avatar h-8 w-8 border-2 border-amber-500"
          />
          <span id="user-menu-name" className="user-menu-name hidden sm:inline font-medium text-gray-300 capitalize">{user.fullName}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent id="user-menu-content" align="end" className="user-menu-content w-56">
        <DropdownMenuItem id="user-menu-profile" onClick={() => {
          startLoading(t('userMenu.loadingProfile'));
          router.push('/profile');
        }} className="user-menu-item user-menu-profile cursor-pointer">
          <UserCircle className="user-menu-item-icon mr-2 h-4 w-4" />
          <span className="user-menu-item-text">{t('userMenu.profile')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem id="user-menu-settings" onClick={() => {
          startLoading(t('userMenu.loadingSettings'));
          router.push('/settings');
        }} className="user-menu-item user-menu-settings cursor-pointer">
          <Settings className="user-menu-item-icon mr-2 h-4 w-4" />
          <span className="user-menu-item-text">{t('userMenu.settings')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem id="user-menu-membership" onClick={() => {
          startLoading(t('userMenu.loadingMembership'));
          router.push('/membership');
        }} className="user-menu-item user-menu-membership cursor-pointer">
          <CreditCard className="user-menu-item-icon mr-2 h-4 w-4" />
          <span className="user-menu-item-text">{t('userMenu.membership')}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator id="user-menu-separator" className="user-menu-separator" />
        <DropdownMenuItem id="user-menu-logout" onClick={handleLogout} className="user-menu-item user-menu-logout text-red-600 cursor-pointer">
          <LogOut className="user-menu-item-icon mr-2 h-4 w-4" />
          <span className="user-menu-item-text">{t('userMenu.logout')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
