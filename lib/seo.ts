import type { Metadata } from 'next';

export interface SEOConfig {
  title: string;
  description: string;
  keywords?: string[];
  image?: string;
  url?: string;
  type?: 'website' | 'article' | 'profile';
  locale?: string;
  siteName?: string;
}

export function generateMetadata(config: SEOConfig, locale: string = 'en'): Metadata {
  const {
    title,
    description,
    keywords = [],
    image,
    url,
    type = 'website',
    siteName = 'ReseautageClub',
  } = config;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://reseautageclub.com';
  const fullUrl = url ? `${siteUrl}${url}` : siteUrl;
  const imageUrl = image
    ? (image.startsWith('http') ? image : `${siteUrl}${image}`)
    : `${siteUrl}/og-image.png`;

  const keywordsString = keywords.length > 0 ? keywords.join(', ') : undefined;

  return {
    title: `${title} | ${siteName}`,
    description,
    keywords: keywordsString,
    authors: [{ name: siteName }],
    creator: siteName,
    publisher: siteName,
    metadataBase: new URL(siteUrl),
    alternates: {
      canonical: fullUrl,
      languages: {
        'en': `${siteUrl}/en${url || ''}`,
        'fr': `${siteUrl}/fr${url || ''}`,
      },
    },
    openGraph: {
      type,
      url: fullUrl,
      title,
      description,
      siteName,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      locale: locale === 'fr' ? 'fr_FR' : 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
      creator: '@reseautageclub',
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION,
    },
  };
}

// Structured data helpers
export function generateStructuredData(config: {
  type: 'Organization' | 'WebSite' | 'Article' | 'Person';
  data: Record<string, any>;
}): object {
  const base = {
    '@context': 'https://schema.org',
    '@type': config.type,
    ...config.data,
  };

  return base;
}

export function generateOrganizationStructuredData(): object {
  return generateStructuredData({
    type: 'Organization',
    data: {
      name: 'ReseautageClub',
      url: process.env.NEXT_PUBLIC_SITE_URL || 'https://reseautageclub.com',
      logo: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://reseautageclub.com'}/logo.png`,
      description: 'A community of founders, innovators, and dreamers building the future together.',
      sameAs: [
        // Add social media links here
      ],
    },
  });
}

export function generateWebSiteStructuredData(): object {
  return generateStructuredData({
    type: 'WebSite',
    data: {
      name: 'ReseautageClub',
      url: process.env.NEXT_PUBLIC_SITE_URL || 'https://reseautageclub.com',
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://reseautageclub.com'}/search?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  });
}

