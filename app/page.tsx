"use client";

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowRight, AlertCircle } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
// SEO functions - only use in useEffect to avoid SSR issues
// Test deployment - 2025-11-25

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();
  const [redirectTimeout, setRedirectTimeout] = useState(false);
  const redirectAttemptedRef = useRef(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  // Check if we're already on a different page (shouldn't happen, but safety check)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      // Already navigated away, don't show redirecting state
      return;
    }
  }, []);

  useEffect(() => {
    // Don't redirect if still loading or no user
    if (loading || !user) {
      return;
    }

    // Check if we're already on feed page
    if (typeof window !== 'undefined' && window.location.pathname === '/feed') {
      return;
    }

    // Prevent multiple redirect attempts
    if (redirectAttemptedRef.current) {
      return;
    }

    redirectAttemptedRef.current = true;
    setIsRedirecting(true);
    
    // Immediate redirect attempt - don't wait
    const performRedirect = () => {
      try {
        // Try router.replace first (faster, no page reload)
        router.replace('/feed');
        
        // Verify redirect worked after a short delay
        const verifyTimer = setTimeout(() => {
          if (typeof window !== 'undefined' && window.location.pathname === '/') {
            // Router.replace didn't work, use window.location
            console.warn('[Home] router.replace failed, using window.location');
            window.location.href = '/feed';
          }
        }, 500);
        
        return verifyTimer;
      } catch (error) {
        console.error('[Home] Router replace error:', error);
        // Fallback to window.location immediately
        if (typeof window !== 'undefined') {
          window.location.href = '/feed';
        }
        return null;
      }
    };

    // Immediate redirect
    const verifyTimer = performRedirect();
    
    // Fallback: force redirect if still on home page after 1 second
    const fallbackTimer = setTimeout(() => {
      if (typeof window !== 'undefined' && window.location.pathname === '/') {
        console.warn('[Home] Redirect taking too long, forcing window.location');
        window.location.href = '/feed';
      }
    }, 1000);
    
    // Maximum timeout: if still on home page after 3 seconds, show error
    const maxTimeout = setTimeout(() => {
      if (typeof window !== 'undefined' && window.location.pathname === '/') {
        console.error('[Home] Redirect timeout - still on home page after 3 seconds');
        setRedirectTimeout(true);
        setIsRedirecting(false);
      }
    }, 3000);
    
    return () => {
      if (verifyTimer) clearTimeout(verifyTimer);
      clearTimeout(fallbackTimer);
      clearTimeout(maxTimeout);
    };
  }, [user, loading, router]);

  // Add structured data
  useEffect(() => {
    if (typeof document === 'undefined') return;

    // Dynamically import to avoid SSR issues
    import('@/lib/seo').then(({ generateOrganizationStructuredData, generateWebSiteStructuredData }) => {
      const organizationData = generateOrganizationStructuredData();
      const websiteData = generateWebSiteStructuredData();

      // Add structured data to page
      const scriptOrg = document.createElement('script');
      scriptOrg.type = 'application/ld+json';
      scriptOrg.text = JSON.stringify(organizationData);
      scriptOrg.id = 'organization-structured-data';
      
      const scriptWeb = document.createElement('script');
      scriptWeb.type = 'application/ld+json';
      scriptWeb.text = JSON.stringify(websiteData);
      scriptWeb.id = 'website-structured-data';

      // Remove existing if present
      const existingOrg = document.getElementById('organization-structured-data');
      const existingWeb = document.getElementById('website-structured-data');
      if (existingOrg) existingOrg.remove();
      if (existingWeb) existingWeb.remove();

      document.head.appendChild(scriptOrg);
      document.head.appendChild(scriptWeb);
    }).catch((error) => {
      console.error('Error loading SEO functions:', error);
    });

    return () => {
      if (typeof document === 'undefined') return;
      const org = document.getElementById('organization-structured-data');
      const web = document.getElementById('website-structured-data');
      if (org) org.remove();
      if (web) web.remove();
    };
  }, []);

  // Add maximum loading timeout
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  
  useEffect(() => {
    if (loading) {
      const timeout = setTimeout(() => {
        setLoadingTimeout(true);
      }, 5000); // 5 second maximum loading time
      
      return () => clearTimeout(timeout);
    } else {
      setLoadingTimeout(false);
    }
  }, [loading]);

  if (loading && !loadingTimeout) {
    // Use consistent text to avoid hydration mismatch
    const loadingText = 'Loading...';
    return (
      <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500 mx-auto"></div>
          <p className="mt-4 text-gray-400" suppressHydrationWarning>{loadingText}</p>
        </div>
      </div>
    );
  }

  // If loading timeout occurred, show error or proceed anyway
  if (loading && loadingTimeout) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center p-4">
        <div className="text-center max-w-md space-y-4">
          <AlertCircle className="h-16 w-16 text-amber-500 mx-auto" />
          <h2 className="text-2xl font-bold text-gray-100">Loading Timeout</h2>
          <p className="text-gray-400">
            The app is taking longer than expected to load. This might be due to a slow connection.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              onClick={() => {
                setLoadingTimeout(false);
                if (typeof window !== 'undefined') {
                  window.location.reload();
                }
              }}
              className="bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-900 font-semibold"
            >
              Retry
            </Button>
            <Button
              onClick={() => {
                setLoadingTimeout(false);
                // Force proceed even if loading
              }}
              variant="outline"
              className="border-2 border-amber-500 text-amber-400 hover:bg-amber-500 hover:text-gray-900"
            >
              Continue Anyway
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (user) {
    // If redirect timeout occurred, show error with manual navigation option
    if (redirectTimeout) {
      return (
        <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center p-4">
          <div className="text-center max-w-md space-y-4">
            <AlertCircle className="h-16 w-16 text-amber-500 mx-auto" />
            <h2 className="text-2xl font-bold text-gray-100">Redirect Timeout</h2>
            <p className="text-gray-400">
              The redirect is taking longer than expected. Please try navigating manually.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.location.href = '/feed';
                  }
                }}
                className="bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-900 font-semibold"
              >
                Go to Feed
              </Button>
              <Button
                onClick={() => {
                  setRedirectTimeout(false);
                  redirectAttemptedRef.current = false;
                  setIsRedirecting(false);
                  if (typeof window !== 'undefined') {
                    window.location.reload();
                  }
                }}
                variant="outline"
                className="border-2 border-amber-500 text-amber-400 hover:bg-amber-500 hover:text-gray-900"
              >
                Retry
              </Button>
            </div>
          </div>
        </div>
      );
    }

    // Only show redirecting state if we're actually redirecting
    if (isRedirecting) {
      const redirectingText = 'Redirecting...';
      return (
        <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500 mx-auto"></div>
            <p className="mt-4 text-gray-400" suppressHydrationWarning>{redirectingText}</p>
            <p className="mt-2 text-sm text-gray-500">This should only take a moment...</p>
          </div>
        </div>
      );
    }

    // If user exists but not redirecting, show home page content
    // This should rarely happen, but prevents blank screen
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900">

        <section className="relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div className="space-y-8">
                <h1 className="text-5xl lg:text-6xl font-bold text-gray-100 leading-tight">
                  {t('home.connectWithEntrepreneurs')}{' '}
                  <span className="bg-gradient-to-r from-amber-500 to-yellow-500 bg-clip-text text-transparent">
                    {t('home.shareIdeas')}
                  </span>{' '}
                  {t('home.buildTogether')}
                </h1>
                <p className="text-xl text-gray-300 leading-relaxed">
                  {t('home.joinCommunity')}
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                  <Link href="/sign-up">
                    <Button size="lg" className="w-full sm:w-auto bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-900 font-semibold shadow-lg hover:shadow-xl transition-all">
                      {t('home.getStarted')}
                      <ArrowRight className="ml-2 h-5 w-5" />
                    </Button>
                  </Link>
                  <Button size="lg" variant="outline" className="w-full sm:w-auto border-2 border-amber-500 text-amber-400 hover:bg-amber-500 hover:text-gray-900 transition-all">
                    {t('home.learnMore')}
                  </Button>
                </div>
              </div>
              <div className="relative h-96 lg:h-[500px] rounded-2xl overflow-hidden shadow-2xl">
                <Image
                  src="https://images.pexels.com/photos/3183197/pexels-photo-3183197.jpeg?auto=compress&cs=tinysrgb&w=1200"
                  alt="Team collaboration"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                  priority
                />
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 bg-gradient-to-r from-gray-950 via-stone-950 to-gray-900">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div className="relative order-2 lg:order-1">
                <div className="relative w-full max-w-md mx-auto">
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-500 to-yellow-500 rounded-2xl blur-2xl opacity-20"></div>
                  <div className="relative rounded-2xl overflow-hidden shadow-2xl border-4 border-amber-500/30 h-[600px]">
                    <Image
                      src="/patrice.jpg"
                      alt="Patrice Cazelais"
                      fill
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-6 order-1 lg:order-2">
                <div className="space-y-2">
                  <h3 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent">
                    PATRICE CAZELAIS
                  </h3>
                  <p className="text-xl text-amber-500 font-semibold tracking-wide">
                    FOUNDER
                  </p>
                </div>

                <div className="space-y-4 text-gray-300 leading-relaxed text-lg">
                  <p>
                    Driven by conviction and passion, creating this networking company was an obvious choice for me. The goal? To share my expertise and help entrepreneurs and self-employed workers achieve their dreams and reach their full potential.
                  </p>
                  <p>
                    Training is the key to success, and I have developed a unique way to pass on knowledge to our members with the help of experts from various fields. The project has been growing across several regions of Quebec and internationally since 2018.
                  </p>
                  <p>
                    Today, the community of entrepreneurs includes more than 2,500 members striving to reach their full potential.
                  </p>
                </div>

                <div className="pt-4">
                  <div className="inline-flex items-center space-x-2 text-amber-400">
                    <div className="w-12 h-0.5 bg-gradient-to-r from-amber-500 to-yellow-500"></div>
                    <span className="text-sm font-semibold tracking-wider">SINCE 2018</span>
                  </div>
                  <p className="mt-2 text-2xl font-bold text-gray-100">
                    2,500+ <span className="text-amber-400">Members</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 bg-gradient-to-b from-gray-900 to-stone-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-4xl font-bold text-gray-100 mb-4">
                {t('home.whyJoin')}
              </h2>
              <p className="text-xl text-gray-400">
                {t('home.everythingYouNeed')}
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              <Card className="group hover:shadow-2xl transition-all duration-300 border-2 border-gray-800 hover:border-amber-500 bg-gray-900/50">
                <CardContent className="p-8 text-center space-y-4">
                  <div className="w-20 h-20 mx-auto rounded-full overflow-hidden ring-4 ring-amber-500/50 group-hover:ring-amber-500 transition-all duration-300">
                    <Image
                      src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=200&h=200&fit=crop"
                      alt="People networking"
                      width={80}
                      height={80}
                      className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-300"
                    />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-100">{t('home.connect')}</h3>
                  <p className="text-gray-400">
                    {t('home.connectWithFounders')}
                  </p>
                </CardContent>
              </Card>

              <Card className="group hover:shadow-2xl transition-all duration-300 border-2 border-gray-800 hover:border-amber-500 bg-gray-900/50">
                <CardContent className="p-8 text-center space-y-4">
                  <div className="w-20 h-20 mx-auto rounded-full overflow-hidden ring-4 ring-amber-500/50 group-hover:ring-amber-500 transition-all duration-300">
                    <Image
                      src="https://images.unsplash.com/photo-1552664730-d307ca884978?w=200&h=200&fit=crop"
                      alt="Team brainstorming ideas"
                      width={80}
                      height={80}
                      className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-300"
                    />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-100">{t('home.collaborate')}</h3>
                  <p className="text-gray-400">
                    {t('home.exchangeIdeas')}
                  </p>
                </CardContent>
              </Card>

              <Card className="group hover:shadow-2xl transition-all duration-300 border-2 border-gray-800 hover:border-amber-500 bg-gray-900/50">
                <CardContent className="p-8 text-center space-y-4">
                  <div className="w-20 h-20 mx-auto rounded-full overflow-hidden ring-4 ring-amber-500/50 group-hover:ring-amber-500 transition-all duration-300">
                    <Image
                      src="https://images.unsplash.com/photo-1533750349088-cd871a92f312?w=200&h=200&fit=crop"
                      alt="Business growth and success"
                      width={80}
                      height={80}
                      className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-300"
                    />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-100">{t('home.grow')}</h3>
                  <p className="text-gray-400">
                    {t('home.findCofounders')}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="py-20 bg-gradient-to-br from-stone-950 to-gray-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-4xl font-bold text-gray-100 mb-4">
                {t('home.getStartedInSteps')}
              </h2>
            </div>
            <div className="grid md:grid-cols-3 gap-8 relative">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto bg-gradient-to-br from-amber-500 to-yellow-500 rounded-full flex items-center justify-center shadow-lg">
                  <span className="text-gray-900 text-2xl font-bold">1</span>
                </div>
                <h3 className="text-xl font-bold text-gray-100">{t('home.createYourProfile')}</h3>
                <p className="text-gray-400">
                  {t('home.shareYourStory')}
                </p>
              </div>

              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto bg-gradient-to-br from-amber-500 to-yellow-500 rounded-full flex items-center justify-center shadow-lg">
                  <span className="text-gray-900 text-2xl font-bold">2</span>
                </div>
                <h3 className="text-xl font-bold text-gray-100">{t('home.connectAndShare')}</h3>
                <p className="text-gray-400">
                  {t('home.buildYourNetwork')}
                </p>
              </div>

              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto bg-gradient-to-br from-amber-500 to-yellow-500 rounded-full flex items-center justify-center shadow-lg">
                  <span className="text-gray-900 text-2xl font-bold">3</span>
                </div>
                <h3 className="text-xl font-bold text-gray-100">{t('home.growTogether')}</h3>
                <p className="text-gray-400">
                  {t('home.collaborateOnProjects')}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 bg-gradient-to-r from-gray-950 to-stone-950">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-500 mb-6">
              {t('home.readyToStart')}
            </h2>
            <p className="text-xl text-gray-300 mb-8">
              {t('home.joinThousands')}
            </p>
            <Link href="/sign-up">
              <Button size="lg" className="bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-900 hover:from-amber-600 hover:to-yellow-600 font-semibold shadow-xl hover:shadow-2xl transition-all">
                {t('home.joinNow')}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </section>

        <footer className="bg-gray-950 text-white py-12 border-t-4 border-amber-500">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid md:grid-cols-4 gap-8 mb-8">
              <div>
                <div className="flex items-center space-x-2 mb-4">
                  <div className="w-8 h-8 bg-gradient-to-br from-amber-600 to-yellow-600 rounded-lg flex items-center justify-center">
                    <span className="text-gray-900 font-bold text-xl">R</span>
                  </div>
                  <span className="text-xl font-bold text-amber-400">ReseautageClub</span>
                </div>
                <p className="text-gray-400">
                  Building the future together
                </p>
              </div>
              <div>
                <h3 className="font-bold mb-4 text-amber-400">Company</h3>
                <ul className="space-y-2 text-gray-400">
                  <li><Link href="#" className="hover:text-amber-400 transition-colors">About</Link></li>
                  <li><Link href="#" className="hover:text-amber-400 transition-colors">Contact</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold mb-4 text-amber-400">Legal</h3>
                <ul className="space-y-2 text-gray-400">
                  <li><Link href="#" className="hover:text-amber-400 transition-colors">Privacy</Link></li>
                  <li><Link href="#" className="hover:text-amber-400 transition-colors">Terms</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold mb-4 text-amber-400">Connect</h3>
                <div className="flex space-x-4 text-gray-400">
                  <span className="hover:text-amber-400 transition-colors cursor-pointer">Twitter</span>
                  <span className="hover:text-amber-400 transition-colors cursor-pointer">LinkedIn</span>
                </div>
              </div>
            </div>
            <div className="border-t border-gray-800 pt-8 text-center text-gray-400">
              <p>&copy; 2025 ReseautageClub. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
  );
}
