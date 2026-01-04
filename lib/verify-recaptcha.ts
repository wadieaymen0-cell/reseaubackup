interface RecaptchaResponse {
  success: boolean;
  challenge_ts?: string;
  hostname?: string;
  score?: number;
  action?: string;
  'error-codes'?: string[];
}

export async function verifyRecaptcha(token: string): Promise<{
  success: boolean;
  score?: number;
  error?: string;
}> {
  const secretKey = process.env.RECAPTCHA_SECRET_KEY;

  if (!secretKey) {
    console.error('[verifyRecaptcha] reCAPTCHA secret key is not configured');
    return { 
      success: false, 
      error: 'reCAPTCHA is not properly configured on the server' 
    };
  }

  if (!token || token.trim().length === 0) {
    return {
      success: false,
      error: 'reCAPTCHA token is missing',
    };
  }

  try {
    const response = await fetch(
      'https://www.google.com/recaptcha/api/siteverify',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `secret=${encodeURIComponent(secretKey)}&response=${encodeURIComponent(token)}`,
      }
    );

    if (!response.ok) {
      console.error('[verifyRecaptcha] HTTP error:', response.status, response.statusText);
      return {
        success: false,
        error: `reCAPTCHA verification service error: ${response.status}`,
      };
    }

    const data: RecaptchaResponse = await response.json();

    if (!data.success) {
      const errorCodes = data['error-codes'] || [];
      const errorMessage = errorCodes.length > 0 
        ? `reCAPTCHA verification failed: ${errorCodes.join(', ')}`
        : 'reCAPTCHA verification failed';
      
      console.warn('[verifyRecaptcha] Verification failed:', errorMessage);
      return {
        success: false,
        error: errorMessage,
      };
    }

    // For reCAPTCHA v3, check the score (0.0 to 1.0)
    // Lower scores indicate more bot-like behavior
    // We'll use 0.3 as threshold (more lenient than 0.5)
    const score = data.score ?? 1.0;

    if (score < 0.3) {
      console.warn('[verifyRecaptcha] Low score detected:', score);
      return {
        success: false,
        score,
        error: 'Security verification failed. Please try again.',
      };
    }

    console.log('[verifyRecaptcha] Verification successful, score:', score);
    return {
      success: true,
      score,
    };
  } catch (error) {
    console.error('[verifyRecaptcha] Network or parsing error:', error);
    return {
      success: false,
      error: 'Failed to verify reCAPTCHA. Please try again.',
    };
  }
}
