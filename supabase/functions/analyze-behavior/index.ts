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

const BASELINE_ID = '00000000-0000-0000-0000-000000000000';
const UPDATE_THRESHOLD = 30; // Update baseline every 30 new metrics

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Require authentication for this endpoint
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create supabase client first to verify token
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verify the token is valid (either service role or valid user JWT)
    const token = authHeader.replace('Bearer ', '');
    const isServiceRole = token === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!isServiceRole) {
      // For user tokens, verify they're valid
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user) {
        return new Response(JSON.stringify({ error: 'Invalid token' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const { sessionId } = await req.json();

    if (!sessionId) {
      return new Response(JSON.stringify({ error: 'sessionId required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get current baseline behavior (aggregate of all users)
    const { data: baseline } = await supabase
      .from('baseline_behavior')
      .select('*')
      .eq('id', BASELINE_ID)
      .single();

    if (!baseline) {
      return new Response(JSON.stringify({
        isLegitimate: true,
        riskScore: 0,
        confidence: 0,
        reason: 'No baseline data yet',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if we need to update baseline (every 30 new metrics)
    const { count: currentMetricCount } = await supabase
      .from('focus_metrics')
      .select('*', { count: 'exact', head: true });

    const newMetricsCount = (currentMetricCount || 0) - baseline.last_metric_count;

    if (newMetricsCount >= UPDATE_THRESHOLD) {
      console.log(`Updating baseline: ${newMetricsCount} new metrics since last update`);
      
      // Recalculate baseline from ALL focus metrics
      const { data: allMetrics } = await supabase
        .from('focus_metrics')
        .select('focus_duration_ms, "1", "2"');

      if (allMetrics && allMetrics.length >= 100) {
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

        // Update baseline
        await supabase
          .from('baseline_behavior')
          .update({
            mean_focus_duration: mean,
            std_dev_focus_duration: stdDev,
            field_transition_patterns: transitionCounts,
            sample_size: allMetrics.length,
            last_metric_count: allMetrics.length,
            last_updated: new Date().toISOString(),
          })
          .eq('id', BASELINE_ID);

        // Update baseline reference for this analysis
        baseline.mean_focus_duration = mean;
        baseline.std_dev_focus_duration = stdDev;
        baseline.field_transition_patterns = transitionCounts;
        baseline.sample_size = allMetrics.length;
      }
    }

    if (baseline.sample_size < 100) {
      return new Response(JSON.stringify({
        isLegitimate: true,
        riskScore: 0,
        confidence: 0,
        reason: 'Insufficient baseline data - need 100+ metrics',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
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
      // Calculate z-scores for session metrics against population baseline
      const sessionDurations = sessionMetrics.map(m => m.focus_duration_ms);
      const sessionMean = sessionDurations.reduce((a, b) => a + b, 0) / sessionDurations.length;
      const zScore = Math.abs((sessionMean - Number(baseline.mean_focus_duration)) / Number(baseline.std_dev_focus_duration));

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
      const baselineTransitions = baseline.field_transition_patterns as Record<string, number>;
      const commonTransitions = Object.keys(baselineTransitions)
        .sort((a, b) => baselineTransitions[b] - baselineTransitions[a])
        .slice(0, 5);

      const sessionTransitionList = Object.keys(sessionTransitions);
      const matchingPatterns = sessionTransitionList.filter(t => commonTransitions.includes(t));
      const patternMatchRate = sessionTransitionList.length > 0 
        ? matchingPatterns.length / sessionTransitionList.length 
        : 0;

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

      // Calculate confidence based on baseline sample size
      const confidence = Math.min(95, (baseline.sample_size / 100) * 95);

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
