import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ContactRequest {
  method: string;
  issue: string;
  statement: string;
}

// Database-backed rate limiting (persistent across cold starts)
async function checkRateLimit(supabaseClient: any, userId: string, endpoint: string): Promise<boolean> {
  const now = new Date();
  const hourInMs = 60 * 60 * 1000;
  
  // Get or create rate limit record
  const { data: existing, error: fetchError } = await supabaseClient
    .from('rate_limits')
    .select('*')
    .eq('user_id', userId)
    .eq('endpoint', endpoint)
    .single();
  
  if (fetchError && fetchError.code !== 'PGRST116') {
    console.error('Rate limit fetch error:', fetchError);
    return false; // Fail closed on errors
  }
  
  // No existing record - create one
  if (!existing) {
    const { error: insertError } = await supabaseClient
      .from('rate_limits')
      .insert({
        user_id: userId,
        endpoint,
        request_count: 1,
        window_start: now.toISOString(),
      });
    
    if (insertError) {
      console.error('Rate limit insert error:', insertError);
      return false;
    }
    return true;
  }
  
  // Check if window has expired
  const windowStart = new Date(existing.window_start).getTime();
  const windowExpired = now.getTime() > windowStart + hourInMs;
  
  if (windowExpired) {
    // Reset window
    const { error: updateError } = await supabaseClient
      .from('rate_limits')
      .update({
        request_count: 1,
        window_start: now.toISOString(),
      })
      .eq('user_id', userId)
      .eq('endpoint', endpoint);
    
    if (updateError) {
      console.error('Rate limit reset error:', updateError);
      return false;
    }
    return true;
  }
  
  // Check if limit exceeded
  if (existing.request_count >= 3) {
    return false;
  }
  
  // Increment count
  const { error: incrementError } = await supabaseClient
    .from('rate_limits')
    .update({
      request_count: existing.request_count + 1,
    })
    .eq('user_id', userId)
    .eq('endpoint', endpoint);
  
  if (incrementError) {
    console.error('Rate limit increment error:', incrementError);
    return false;
  }
  
  return true;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    
    if (authError || !user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create service role client for rate limiting (needs write access to rate_limits table)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Check rate limit with persistent storage
    const rateLimitOk = await checkRateLimit(supabaseAdmin, user.id, 'submit-contact');
    if (!rateLimitOk) {
      console.log(`Rate limit exceeded for user: ${user.id}`);
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded. Max 3 requests per hour.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse and validate request body
    const body: ContactRequest = await req.json();
    
    // Additional server-side validation
    const { method, issue, statement } = body;
    
    if (!method || !issue || !statement) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate length constraints
    if (method.length > 30 || issue.length > 50 || statement.length > 150) {
      return new Response(
        JSON.stringify({ error: 'Input exceeds maximum length' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate characters (alphanumeric, spaces, commas, periods only)
    const allowedPattern = /^[a-zA-Z0-9\s\,\.]+$/;
    if (!allowedPattern.test(method) || !allowedPattern.test(issue) || !allowedPattern.test(statement)) {
      return new Response(
        JSON.stringify({ error: 'Invalid characters detected' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Remove any semicolons (extra security)
    const sanitizedMethod = method.replace(/;/g, '');
    const sanitizedIssue = issue.replace(/;/g, '');
    const sanitizedStatement = statement.replace(/;/g, '');

    // Log the contact request (in production, you'd store this or send an email)
    console.log('Contact request received:', {
      userId: user.id,
      userEmail: user.email,
      method: sanitizedMethod,
      issue: sanitizedIssue,
      statement: sanitizedStatement,
      timestamp: new Date().toISOString(),
    });

    // In production, you would:
    // 1. Store this in a database table
    // 2. Send an email notification to support
    // 3. Create a ticket in your support system

    return new Response(
      JSON.stringify({ 
        success: true,
        message: 'Contact request submitted successfully'
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Error processing contact request:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
