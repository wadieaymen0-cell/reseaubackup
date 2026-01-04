"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import { useAuth } from '@/lib/auth-context';
import { useLoading } from '@/lib/loading-context';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function SignIn() {
  const router = useRouter();
  const { login, user, loading: authLoading } = useAuth();
  const { executeRecaptcha } = useGoogleReCaptcha();
  const { toast } = useToast();
  const { startLoading, stopLoading } = useLoading();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [recaptchaReady, setRecaptchaReady] = useState(false);
  const [recaptchaChecking, setRecaptchaChecking] = useState(true);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace('/feed');
    }
  }, [user, authLoading, router]);

  // Initialize and check reCAPTCHA readiness
  useEffect(() => {
    const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
    if (!siteKey) {
      console.warn('[SignIn] reCAPTCHA site key not configured - form will work without reCAPTCHA');
      setRecaptchaReady(false);
      setRecaptchaChecking(false);
      return;
    }

    setRecaptchaChecking(true);
    
    let attempts = 0;
    const maxAttempts = 30; // 15 seconds total (30 * 500ms)
    
    const checkInterval = setInterval(() => {
      attempts++;
      
      if (executeRecaptcha) {
        try {
          if (typeof executeRecaptcha === 'function') {
            console.log('[SignIn] reCAPTCHA initialized successfully');
            setRecaptchaReady(true);
            setRecaptchaChecking(false);
            clearInterval(checkInterval);
            return;
          }
        } catch (error) {
          console.error('[SignIn] Error checking reCAPTCHA:', error);
        }
      }
      
      // Timeout after max attempts - allow form to work without reCAPTCHA
      if (attempts >= maxAttempts) {
        console.warn('[SignIn] reCAPTCHA initialization timeout after', maxAttempts * 500, 'ms - allowing form to work');
        setRecaptchaReady(false); // Keep false but don't block form
        setRecaptchaChecking(false);
        clearInterval(checkInterval);
      }
    }, 500);

    return () => {
      clearInterval(checkInterval);
    };
  }, [executeRecaptcha]);

  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  if (authLoading) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-amber-500 mx-auto" />
          <p className="text-gray-400 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.email || !formData.password) {
      setError(t('auth.enterEmailPassword'));
      return;
    }

    // Try to use reCAPTCHA if available, but don't block if it's not ready
    let recaptchaToken: string | null = null;
    
    if (executeRecaptcha && typeof executeRecaptcha === 'function' && recaptchaReady && !recaptchaChecking) {
      try {
        console.log('[SignIn] Executing reCAPTCHA...');
        recaptchaToken = await executeRecaptcha('login');
        console.log('[SignIn] reCAPTCHA token obtained');
      } catch (recaptchaError: any) {
        console.warn('[SignIn] reCAPTCHA execution failed, continuing without it:', recaptchaError);
        // Continue without reCAPTCHA if it fails
      }
    } else {
      console.log('[SignIn] reCAPTCHA not available, proceeding without verification');
    }

    setLoading(true);
    startLoading(t('auth.signingIn'));
    try {
      // Verify reCAPTCHA if token was obtained
      if (recaptchaToken) {
        try {
          console.log('[SignIn] Verifying reCAPTCHA token...');
          const verifyResponse = await fetch('/api/verify-recaptcha', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: recaptchaToken }),
          });

          if (verifyResponse.ok) {
            const verifyData = await verifyResponse.json();
            if (verifyData.success) {
              console.log('[SignIn] reCAPTCHA verified successfully, score:', verifyData.score);
            } else {
              console.warn('[SignIn] reCAPTCHA verification failed:', verifyData.error);
              // For now, we'll allow login even if reCAPTCHA fails
              // In production, you might want to block it
            }
          } else {
            console.warn('[SignIn] reCAPTCHA verification HTTP error:', verifyResponse.status);
          }
        } catch (fetchError) {
          console.warn('[SignIn] Failed to verify reCAPTCHA:', fetchError);
          // Continue with login even if reCAPTCHA verification fails
        }
      }

      await login(formData.email, formData.password);

      const { data: { user: authUser } } = await (await import('@/lib/supabase')).supabase.auth.getUser();
      if (authUser) {
        const { data: profile } = await (await import('@/lib/supabase')).supabase
          .from('profiles')
          .select('profile_completed')
          .eq('id', authUser.id)
          .maybeSingle();

        if (profile && !profile.profile_completed) {
          toast({
            title: t('auth.completeProfile'),
            description: t('auth.completeProfileDesc'),
          });
          setTimeout(() => router.push('/profile/setup'), 1500);
        } else {
          toast({
            title: t('auth.welcomeBackTitle'),
            description: t('auth.welcomeBackDesc'),
          });
          setTimeout(() => router.push('/feed'), 1500);
        }
      } else {
        toast({
          title: t('auth.welcomeBackTitle'),
          description: t('auth.redirectingToFeed'),
        });
        setTimeout(() => router.push('/feed'), 1500);
      }
    } catch (err: any) {
      console.error('Sign in error:', err);
      setError(err.message || t('auth.invalidCredentials'));
      stopLoading();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center p-3 sm:p-4 no-h-scroll">
      <div className="w-full max-w-md space-y-3 sm:space-y-4">
        <Link href="/">
          <Button variant="ghost" className="gap-2 text-gray-300 hover:text-amber-400 hover:bg-gray-800">
            <ArrowLeft className="h-4 w-4" />
            {t('common.backToHome')}
          </Button>
        </Link>
        <Card className="w-full bg-gray-900/80 border-gray-800 backdrop-blur-sm">
          <CardHeader className="space-y-3 sm:space-y-4 text-center p-4 sm:p-6">
            <div className="relative w-16 h-16 mx-auto rounded-lg overflow-hidden ring-2 ring-amber-500 shadow-lg shadow-amber-500/30">
              <Image
                src="/logo_simple_square.png"
                alt="ReseautageClub Logo"
                fill
                sizes="64px"
                className="object-cover"
                priority
              />
            </div>
            <CardTitle className="text-2xl sm:text-3xl font-bold text-gray-100">{t('auth.welcomeBack')}</CardTitle>
            <CardDescription className="text-sm sm:text-base text-gray-400">
              {t('auth.signInToAccount')}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">{t('auth.email')}</Label>
              <Input
                id="email"
                type="email"
                placeholder={t('auth.emailPlaceholder')}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t('auth.password')}</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-900 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('auth.signingIn')}
                </>
              ) : (
                t('auth.signIn')
              )}
            </Button>

            <p className="text-center text-sm text-gray-400">
              {t('auth.dontHaveAccount')}{' '}
              <Link href="/sign-up" className="text-amber-400 hover:text-amber-300 hover:underline font-medium">
                {t('auth.getStarted')}
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
