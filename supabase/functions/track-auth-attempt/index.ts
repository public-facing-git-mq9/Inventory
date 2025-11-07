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
    const { email, attemptType, success } = await req.json();

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Hash email
    const encoder = new TextEncoder();
    const emailData = encoder.encode(email);
    const hashBuffer = await crypto.subtle.digest('SHA-256', emailData);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const emailHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

    // Check recent failures for this email hash
    const { data: recentAttempts } = await supabase
      .from('auth_attempts')
      .select('success')
      .eq('email_hash', emailHash)
      .gte('created_at', new Date(Date.now() - 3600000).toISOString()) // Last hour
      .order('created_at', { ascending: false })
      .limit(10);

    const recentFailures = recentAttempts?.filter((a) => !a.success).length || 0;

    let fraudTelemetry = null;

    // Collect fraud telemetry after 3+ failures (no IP collection)
    if (!success && recentFailures >= 3) {
      try {
        const ipResponse = await fetch('https://ipapi.co/json/');
        const ipData = await ipResponse.json();

        fraudTelemetry = {
          country: ipData.country_name,
          region: ipData.region,
          city: ipData.city,
          timezone: ipData.timezone,
        };
      } catch (error) {
        console.error('Failed to collect fraud telemetry:', error);
      }
    }

    // Record attempt with hashed email
    await supabase.from('auth_attempts').insert({
      email_hash: emailHash,
      attempt_type: attemptType,
      success,
      fraud_telemetry: fraudTelemetry,
    });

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
