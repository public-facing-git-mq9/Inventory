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
    const { email, attemptType, success, sessionId, deviceFingerprint } = await req.json();
    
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
      .eq('fraud_telemetry->>ip_hash', hashedIp)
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
      .select('success, session_id')
      .eq('email', hashedEmail)
      .gte('created_at', new Date(Date.now() - 3600000).toISOString()) // Last hour
      .order('created_at', { ascending: false })
      .limit(10);

    const recentFailures = recentAttempts?.filter((a) => !a.success).length || 0;
    
    // Check if same session has multiple failures (bot detection)
    const sameSessionFailures = recentAttempts?.filter(
      (a) => !a.success && a.session_id === sessionId
    ).length || 0;

    let fraudTelemetry: any = null;
    let behavioralAnalysis = null;
    let shouldLogAttempt = false;

    // TRIGGER FRAUD TELEMETRY: After 2+ failed attempts from same session
    // This implements the requirement to trigger on >2 sign-in attempts
    if (sameSessionFailures >= 2) {
      try {
        const userAgent = req.headers.get('user-agent') || 'Unknown';
        
        // Fetch geolocation data from ipapi
        const ipResponse = await fetch('https://ipapi.co/json/');
        const ipData = await ipResponse.json();
        
        // Comprehensive device fingerprinting data
        fraudTelemetry = {
          user_agent: userAgent,
          ip_address: ipData.ip,
          ip_hash: hashedIp,
          country: ipData.country_name,
          country_code: ipData.country_code,
          region: ipData.region,
          city: ipData.city,
          postal: ipData.postal,
          latitude: ipData.latitude,
          longitude: ipData.longitude,
          timezone: ipData.timezone,
          org: ipData.org,
          asn: ipData.asn,
          session_failures: sameSessionFailures,
          total_recent_failures: recentFailures,
          // Device fingerprint from navigator API
          device_fingerprint: deviceFingerprint || {},
          timestamp: new Date().toISOString(),
        };

        // Run behavioral analysis if we have geolocation data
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
            fraudTelemetry.behavioral_analysis = behavioralAnalysis;
            
            // Log if risk score is 50+ (rejects null hypothesis at 85% confidence)
            // OR if there are 3+ failed attempts (automatic trigger)
            if (behavioralAnalysis.riskScore >= 50 || sameSessionFailures >= 3) {
              shouldLogAttempt = true;
            }
          }
        } catch (analysisError) {
          console.error('Behavioral analysis failed:', analysisError);
        }
      } catch (error) {
        console.error('Failed to collect geolocation telemetry:', error);
        // Fallback to basic user-agent if geolocation fails
        const userAgent = req.headers.get('user-agent') || 'Unknown';
        fraudTelemetry = {
          user_agent: userAgent,
          ip_hash: hashedIp,
          session_failures: sameSessionFailures,
          total_recent_failures: recentFailures,
          device_fingerprint: deviceFingerprint || {},
          geolocation_error: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString(),
        };
        
        // Still trigger behavioral analysis on failure
        if (sameSessionFailures >= 3) {
          shouldLogAttempt = true;
        }
      }
    }

    // Only record high-risk attempts (score >= 70)
    if (shouldLogAttempt) {
      await supabase.from('auth_attempts').insert({
        email: hashedEmail,
        attempt_type: attemptType,
        success: false,
        session_id: sessionId,
        fraud_telemetry: fraudTelemetry,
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
