import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

// Get Supabase client lazily at runtime to avoid build-time errors
function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  if (!supabaseUrl || !supabaseServiceKey) {
    return null;
  }
  
  return createClient(supabaseUrl, supabaseServiceKey);
}

export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    
    const body = await request.json();
    const { errors } = body;

    if (!Array.isArray(errors) || errors.length === 0 || !supabase) {
      return NextResponse.json({ success: true }, { status: 200 });
    }

    // Insert errors into database
    const { error } = await supabase
      .from('error_logs')
      .insert(
        errors.map((err: any) => ({
          datetime: err.datetime,
          userid: err.userid,
          file: err.file,
          severity: err.severity,
          error_message: err.error_message,
          stack: err.stack,
          url: err.url,
          user_agent: err.user_agent,
          additional_data: err.additional_data,
        }))
      );

    if (error) {
      console.error('Error logging to database:', error);
      // Don't fail the request - logging errors shouldn't break the app
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error in error logging endpoint:', error);
    // Return success even on error to prevent retries
    return NextResponse.json({ success: true }, { status: 200 });
  }
}

