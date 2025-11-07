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

// Simple in-memory rate limiting (resets on function cold start)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const userLimit = rateLimitMap.get(userId);

  if (!userLimit || now > userLimit.resetTime) {
    // New hour window
    rateLimitMap.set(userId, {
      count: 1,
      resetTime: now + 3600000, // 1 hour
    });
    return true;
  }

  if (userLimit.count >= 3) {
    return false; // Rate limit exceeded
  }

  userLimit.count++;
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

    // Check rate limit
    if (!checkRateLimit(user.id)) {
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
