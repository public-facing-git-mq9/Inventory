import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface BehavioralAnalysis {
  isLegitimate: boolean;
  riskScore: number;
  confidence: number;
  reason: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, sessionId } = await req.json();

    if (!email || !sessionId) {
      return new Response(JSON.stringify({ error: 'Email and sessionId required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Hash email to look up user
    const encoder = new TextEncoder();
    const emailData = encoder.encode(email);
    const hashBuffer = await crypto.subtle.digest('SHA-256', emailData);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const emailHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

    // Get user profile to find user_id
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email_hash', emailHash)
      .single();

    if (!profile) {
      return new Response(JSON.stringify({
        isLegitimate: true,
        riskScore: 0,
        confidence: 0,
        reason: 'New user - no behavioral data',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get all focus metrics for this user (using RLS bypass with service role)
    const { data: allMetrics } = await supabase
      .from('focus_metrics')
      .select('focus_duration_ms, "1", "2", timestamp')
      .order('timestamp', { ascending: false })
      .limit(1000);

    if (!allMetrics || allMetrics.length < 100) {
      return new Response(JSON.stringify({
        isLegitimate: true,
        riskScore: 0,
        confidence: 0,
        reason: 'Insufficient data - need 100+ metrics',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Calculate statistical metrics
    const durations = allMetrics.map(m => m.focus_duration_ms);
    const mean = durations.reduce((a, b) => a + b, 0) / durations.length;
    const variance = durations.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / durations.length;
    const stdDev = Math.sqrt(variance);

    // Analyze field transition patterns
    const transitionCounts: Record<string, number> = {};
    for (const metric of allMetrics) {
      const transition = `${metric['1']}->${metric['2']}`;
      transitionCounts[transition] = (transitionCounts[transition] || 0) + 1;
    }

    // Get current session metrics
    const { data: sessionMetrics } = await supabase
      .from('focus_metrics')
      .select('focus_duration_ms, "1", "2"')
      .eq('encrypted_session_id', sessionId)
      .order('timestamp', { ascending: false })
      .limit(20);

    let analysis: BehavioralAnalysis = {
      isLegitimate: true,
      riskScore: 0,
      confidence: 0,
      reason: 'Normal behavior',
    };

    if (sessionMetrics && sessionMetrics.length > 0) {
      // Calculate z-scores for session metrics
      const sessionDurations = sessionMetrics.map(m => m.focus_duration_ms);
      const sessionMean = sessionDurations.reduce((a, b) => a + b, 0) / sessionDurations.length;
      const zScore = Math.abs((sessionMean - mean) / stdDev);

      // Analyze session transition patterns
      const sessionTransitions: Record<string, number> = {};
      for (const metric of sessionMetrics) {
        const transition = `${metric['1']}->${metric['2']}`;
        sessionTransitions[transition] = (sessionTransitions[transition] || 0) + 1;
      }

      // Calculate anomaly score (0-100)
      let anomalyScore = 0;

      // Z-score component (weight: 40%)
      // Z-score > 3 is highly suspicious (99.7% of data is within 3 std devs)
      if (zScore > 3) {
        anomalyScore += 40;
      } else if (zScore > 2) {
        anomalyScore += 25;
      } else if (zScore > 1.5) {
        anomalyScore += 10;
      }

      // Pattern matching component (weight: 40%)
      const commonTransitions = Object.keys(transitionCounts)
        .sort((a, b) => transitionCounts[b] - transitionCounts[a])
        .slice(0, 5);

      const sessionTransitionList = Object.keys(sessionTransitions);
      const matchingPatterns = sessionTransitionList.filter(t => commonTransitions.includes(t));
      const patternMatchRate = matchingPatterns.length / sessionTransitionList.length;

      if (patternMatchRate < 0.3) {
        anomalyScore += 40;
      } else if (patternMatchRate < 0.5) {
        anomalyScore += 25;
      } else if (patternMatchRate < 0.7) {
        anomalyScore += 10;
      }

      // Speed component (weight: 20%)
      // Unrealistically fast (< 100ms avg) or slow (> 30s avg)
      if (sessionMean < 100 || sessionMean > 30000) {
        anomalyScore += 20;
      } else if (sessionMean < 500 || sessionMean > 20000) {
        anomalyScore += 10;
      }

      // Calculate confidence based on sample size
      const confidence = Math.min(95, (allMetrics.length / 100) * 95);

      // Threshold: 50+ = suspicious (targets >80% accuracy)
      const isLegitimate = anomalyScore < 50;
      const riskScore = Math.min(100, anomalyScore);

      analysis = {
        isLegitimate,
        riskScore,
        confidence,
        reason: isLegitimate
          ? `Normal behavior (z-score: ${zScore.toFixed(2)}, pattern match: ${(patternMatchRate * 100).toFixed(0)}%)`
          : `Anomalous behavior detected (z-score: ${zScore.toFixed(2)}, pattern match: ${(patternMatchRate * 100).toFixed(0)}%, avg timing: ${sessionMean.toFixed(0)}ms)`,
      };
    }

    // Store/update behavioral profile
    const { data: existingProfile } = await supabase
      .from('behavioral_profiles')
      .select('id')
      .limit(1)
      .single();

    if (existingProfile) {
      await supabase
        .from('behavioral_profiles')
        .update({
          mean_focus_duration: mean,
          std_dev_focus_duration: stdDev,
          field_transition_patterns: transitionCounts,
          sample_size: allMetrics.length,
          last_updated: new Date().toISOString(),
        })
        .eq('id', existingProfile.id);
    } else {
      await supabase
        .from('behavioral_profiles')
        .insert({
          mean_focus_duration: mean,
          std_dev_focus_duration: stdDev,
          field_transition_patterns: transitionCounts,
          sample_size: allMetrics.length,
        });
    }

    return new Response(JSON.stringify(analysis), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Behavioral analysis error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Unknown error',
        isLegitimate: true,
        riskScore: 0,
        confidence: 0,
        reason: 'Analysis failed - allowing access',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
