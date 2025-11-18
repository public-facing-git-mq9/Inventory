import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, attemptType, success, sessionId, trackingId, deviceFingerprint } = await req.json();
    
    // Only log failed attempts
    if (success === true) {
      return new Response(JSON.stringify({ success: true, message: 'Success attempts not logged' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Input validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || typeof email !== 'string' || !emailRegex.test(email) || email.length > 255) {
      return new Response(JSON.stringify({ error: 'Invalid email format' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Hash email for privacy (GDPR compliance)
    const emailHash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(email.toLowerCase().trim())
    );
    const hashedEmail = Array.from(new Uint8Array(emailHash))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    const validAttemptTypes = ['login', 'signup'];
    if (!attemptType || !validAttemptTypes.includes(attemptType)) {
      return new Response(JSON.stringify({ error: 'Invalid attempt type' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (typeof success !== 'boolean') {
      return new Response(JSON.stringify({ error: 'Invalid success value' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (sessionId && (typeof sessionId !== 'string' || !uuidRegex.test(sessionId))) {
      return new Response(JSON.stringify({ error: 'Invalid session ID format' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Rate limiting check - limit to 10 attempts per hour per IP/session
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0] || 
                     req.headers.get('x-real-ip') || 
                     'unknown';
    
    const ipHash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(clientIp)
    );
    const hashedIp = Array.from(new Uint8Array(ipHash))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    const { data: rateLimitCheck } = await supabase
      .from('auth_attempts')
      .select('created_at')
      .eq('user_info->>ip_hash', hashedIp)
      .gte('created_at', new Date(Date.now() - 3600000).toISOString())
      .limit(10);

    if (rateLimitCheck && rateLimitCheck.length >= 10) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check recent failures for this email AND session
    const { data: recentAttempts } = await supabase
      .from('auth_attempts')
      .select('success, session_id, created_at, user_info')
      .eq('email', hashedEmail)
      .gte('created_at', new Date(Date.now() - 3600000).toISOString()) // Last hour
      .order('created_at', { ascending: false })
      .limit(10);

    const recentFailures = recentAttempts?.filter((a) => !a.success).length || 0;
    
    // Check if same session has multiple failures (bot detection)
    const sameSessionFailures = recentAttempts?.filter(
      (a) => !a.success && a.session_id === sessionId
    ).length || 0;

    // Check for multiple sessions from same tracking cookie within 45 seconds
    const { data: trackingIdAttempts } = await supabase
      .from('auth_attempts')
      .select('created_at, session_id, user_info')
      .eq('user_info->>tracking_id', trackingId)
      .gte('created_at', new Date(Date.now() - 45000).toISOString()) // Last 45 seconds
      .order('created_at', { ascending: false });

    // Count unique sessions from this tracking ID in last 45 seconds
    const uniqueSessions = new Set(trackingIdAttempts?.map(a => a.session_id) || []);
    const multipleSessionsDetected = uniqueSessions.size > 1;

    let userInfo: any = null;
    let behavioralAnalysis = null;
    let shouldLogAttempt = false;

    // TRIGGER USER INFO COLLECTION: After 2+ failed attempts from same session OR multiple sessions from same cookie
    // This implements the requirement to trigger on >2 sign-in attempts or multiple sessions within 45 seconds
    if (sameSessionFailures >= 2 || multipleSessionsDetected) {
      // Always capture MDN device fingerprint data first
      userInfo = {
        user_agent: req.headers.get('user-agent') || 'Unknown',
        ip_hash: hashedIp,
        session_failures: sameSessionFailures,
        total_recent_failures: recentFailures,
        tracking_id: trackingId,
        multiple_sessions_detected: multipleSessionsDetected,
        unique_sessions_count: uniqueSessions.size,
        device_fingerprint: deviceFingerprint || {},
        timestamp: new Date().toISOString(),
      };
      
      // Try to fetch geolocation data from ipapi (non-blocking)
      try {
        const ipResponse = await fetch('https://ipapi.co/json/');
        const ipData = await ipResponse.json();
        
        // Add geolocation data if available
        userInfo.ip_address = ipData.ip;
        userInfo.country = ipData.country_name;
        userInfo.country_code = ipData.country_code;
        userInfo.region = ipData.region;
        userInfo.city = ipData.city;
        userInfo.postal = ipData.postal;
        userInfo.latitude = ipData.latitude;
        userInfo.longitude = ipData.longitude;
        userInfo.timezone = ipData.timezone;
        userInfo.org = ipData.org;
        userInfo.asn = ipData.asn;
      } catch (geoError) {
        console.log('Geolocation API unavailable, continuing with MDN data only');
        userInfo.geolocation_unavailable = true;
      }

      // Run behavioral analysis
      try {
        const analysisResponse = await fetch(
          `${Deno.env.get('SUPABASE_URL')}/functions/v1/analyze-behavior`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ sessionId }),
          }
        );

        if (analysisResponse.ok) {
          behavioralAnalysis = await analysisResponse.json();
          userInfo.behavioral_analysis = behavioralAnalysis;
          
          // Log if risk score is 50+ (rejects null hypothesis at 85% confidence)
          // OR if there are 3+ failed attempts (automatic trigger)
          // OR if multiple sessions detected from same tracking cookie
          if (behavioralAnalysis.riskScore >= 50 || sameSessionFailures >= 3 || multipleSessionsDetected) {
            shouldLogAttempt = true;
          }
        }
      } catch (analysisError) {
        console.error('Behavioral analysis failed:', analysisError);
        // Still trigger if multiple sessions or 3+ failures
        if (sameSessionFailures >= 3 || multipleSessionsDetected) {
          shouldLogAttempt = true;
        }
      }
    }

    // Record high-risk attempts
    if (shouldLogAttempt) {
      await supabase.from('auth_attempts').insert({
        email: hashedEmail,
        attempt_type: attemptType,
        success: false,
        session_id: sessionId,
        user_info: userInfo,
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
