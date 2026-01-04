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
import { toast } from 'sonner';

export default function SignUp() {
  const router = useRouter();
  const { signup, user, loading: authLoading } = useAuth();
  const { executeRecaptcha } = useGoogleReCaptcha();
  const { startLoading, stopLoading } = useLoading();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [recaptchaReady, setRecaptchaReady] = useState(false);
  const [recaptchaChecking, setRecaptchaChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && user) {
      router.replace('/feed');
    }
  }, [user, authLoading, router]);

  // Initialize and check reCAPTCHA readiness
  useEffect(() => {
    const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
    if (!siteKey) {
      console.warn('[SignUp] reCAPTCHA site key not configured - form will work without reCAPTCHA');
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
            console.log('[SignUp] reCAPTCHA initialized successfully');
            setRecaptchaReady(true);
            setRecaptchaChecking(false);
            clearInterval(checkInterval);
            return;
          }
        } catch (error) {
          console.error('[SignUp] Error checking reCAPTCHA:', error);
        }
      }
      
      // Timeout after max attempts - allow form to work without reCAPTCHA
      if (attempts >= maxAttempts) {
        console.warn('[SignUp] reCAPTCHA initialization timeout after', maxAttempts * 500, 'ms - allowing form to work');
        setRecaptchaReady(false); // Keep false but don't block form
        setRecaptchaChecking(false);
        clearInterval(checkInterval);
      }
    }, 500);

    return () => {
      clearInterval(checkInterval);
    };
  }, [executeRecaptcha]);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const getPasswordStrength = (password: string) => {
    if (password.length === 0) return { strength: 0, label: '', color: '' };
    if (password.length < 8) return { strength: 25, label: t('auth.passwordStrength.weak'), color: 'bg-red-500' };
    if (password.length < 12) return { strength: 50, label: t('auth.passwordStrength.fair'), color: 'bg-yellow-500' };
    if (password.length < 16) return { strength: 75, label: t('auth.passwordStrength.good'), color: 'bg-blue-500' };
    return { strength: 100, label: t('auth.passwordStrength.strong'), color: 'bg-green-500' };
  };

  const passwordStrength = getPasswordStrength(formData.password);

  const validateForm = () => {
    if (!formData.fullName.trim()) {
      setError(t('auth.fullNameRequired'));
      return false;
    }
    if (!formData.email.trim()) {
      setError(t('auth.emailRequired'));
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError(t('auth.validEmail'));
      return false;
    }
    if (formData.password.length < 8) {
      setError(t('auth.passwordMinLength'));
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError(t('auth.passwordsMatch'));
      return false;
    }
    return true;
  };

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

    if (!validateForm()) return;

    // Try to use reCAPTCHA if available, but don't block if it's not ready
    let recaptchaToken: string | null = null;
    
    if (executeRecaptcha && typeof executeRecaptcha === 'function' && recaptchaReady && !recaptchaChecking) {
      try {
        console.log('[SignUp] Executing reCAPTCHA...');
        recaptchaToken = await executeRecaptcha('signup');
        console.log('[SignUp] reCAPTCHA token obtained');
      } catch (recaptchaError: any) {
        console.warn('[SignUp] reCAPTCHA execution failed, continuing without it:', recaptchaError);
        // Continue without reCAPTCHA if it fails
      }
    } else {
      console.log('[SignUp] reCAPTCHA not available, proceeding without verification');
    }

    setLoading(true);
    startLoading(t('common.loading'));
    try {
      // Verify reCAPTCHA if token was obtained
      if (recaptchaToken) {
        try {
          console.log('[SignUp] Verifying reCAPTCHA token...');
          const verifyResponse = await fetch('/api/verify-recaptcha', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: recaptchaToken }),
          });

          if (verifyResponse.ok) {
            const verifyData = await verifyResponse.json();
            if (verifyData.success) {
              console.log('[SignUp] reCAPTCHA verified successfully, score:', verifyData.score);
            } else {
              console.warn('[SignUp] reCAPTCHA verification failed:', verifyData.error);
              // For now, we'll allow signup even if reCAPTCHA fails
              // In production, you might want to block it
            }
          } else {
            console.warn('[SignUp] reCAPTCHA verification HTTP error:', verifyResponse.status);
          }
        } catch (fetchError) {
          console.warn('[SignUp] Failed to verify reCAPTCHA:', fetchError);
          // Continue with signup even if reCAPTCHA verification fails
        }
      }

      await signup(formData.email, formData.password, formData.fullName);
      toast.success(t('auth.accountCreatedSuccess'));
      setTimeout(() => router.push('/profile/setup'), 1500);
    } catch (err: any) {
      console.error('Signup error:', err);
      const errorMessage = err.message || t('auth.failedToCreateAccount');
      if (errorMessage.includes('duplicate') || errorMessage.includes('already registered')) {
        setError(t('auth.emailRegistered'));
      } else if (errorMessage.includes('profiles')) {
        setError(t('auth.databaseError'));
      } else {
        setError(errorMessage);
      }
    } finally {
      setLoading(false);
      stopLoading();
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <Link href="/">
          <Button variant="ghost" className="gap-2 text-gray-300 hover:text-amber-400 hover:bg-gray-800">
            <ArrowLeft className="h-4 w-4" />
            {t('common.backToHome')}
          </Button>
        </Link>
        <Card className="w-full bg-gray-900/80 border-gray-800 backdrop-blur-sm">
          <CardHeader className="space-y-4 text-center">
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
            <CardTitle className="text-3xl font-bold text-gray-100">{t('auth.createYourAccount')}</CardTitle>
            <CardDescription className="text-base text-gray-400">
              {t('auth.joinCommunity')}
            </CardDescription>
          </CardHeader>
          <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="fullName">{t('auth.fullName')}</Label>
              <Input
                id="fullName"
                type="text"
                placeholder={t('auth.namePlaceholder')}
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">{t('auth.email')}</Label>
              <Input
                id="email"
                type="email"
                placeholder="john@example.com"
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
              {formData.password && (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${passwordStrength.color}`}
                        style={{ width: `${passwordStrength.strength}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-400">{passwordStrength.label}</span>
                  </div>
                  <p className="text-xs text-gray-500">Minimum 8 characters</p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{t('auth.confirmPassword')}</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="••••••••"
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                required
              />
              {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                <p className="text-xs text-red-500">Passwords do not match</p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-900 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('common.loading')}
                </>
              ) : (
                t('auth.createAccount')
              )}
            </Button>

            <p className="text-center text-sm text-gray-400">
              {t('auth.alreadyHaveAccount')}{' '}
              <Link href="/sign-in" className="text-amber-400 hover:text-amber-300 hover:underline font-medium">
                {t('auth.signIn')}
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
