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

    if (sessionMetrics && sessionMetrics.length >= 10) {
      // BOOTSTRAP SAMPLING: Create 40 bootstrap samples with 10 random events each
      const bootstrapSamples: number[][] = [];
      const NUM_BOOTSTRAP_SAMPLES = 40;
      const BOOTSTRAP_SAMPLE_SIZE = 10;
      
      for (let i = 0; i < NUM_BOOTSTRAP_SAMPLES; i++) {
        const sample: number[] = [];
        for (let j = 0; j < BOOTSTRAP_SAMPLE_SIZE; j++) {
          const randomIndex = Math.floor(Math.random() * sessionMetrics.length);
          sample.push(sessionMetrics[randomIndex].focus_duration_ms);
        }
        bootstrapSamples.push(sample);
      }

      // Calculate bootstrap means for normalized distribution
      const bootstrapMeans = bootstrapSamples.map(sample => 
        sample.reduce((a, b) => a + b, 0) / sample.length
      );

      // Calculate normalized statistics from bootstrap samples
      const bootstrapMean = bootstrapMeans.reduce((a, b) => a + b, 0) / bootstrapMeans.length;
      const bootstrapVariance = bootstrapMeans.reduce((sum, val) => 
        sum + Math.pow(val - bootstrapMean, 2), 0
      ) / bootstrapMeans.length;
      const bootstrapStdDev = Math.sqrt(bootstrapVariance);

      // Calculate z-score using bootstrap normalized data
      const zScore = Math.abs((bootstrapMean - Number(baseline.mean_focus_duration)) / Number(baseline.std_dev_focus_duration));

      // Analyze session transition patterns
      const sessionTransitions: Record<string, number> = {};
      for (const metric of sessionMetrics) {
        const transition = `${metric['1']}->${metric['2']}`;
        sessionTransitions[transition] = (sessionTransitions[transition] || 0) + 1;
      }

      // Calculate anomaly score with null hypothesis testing
      // Null hypothesis: User is legitimate (regular behavior)
      // Confidence interval: 85% (z-critical ≈ 1.44 for one-tailed test)
      const CONFIDENCE_LEVEL = 0.85;
      const Z_CRITICAL = 1.44; // For 85% confidence interval
      
      let anomalyScore = 0;

      // Z-score component with 85% confidence interval (weight: 40%)
      // If z-score > 1.44, we reject null hypothesis at 85% confidence
      if (zScore > 2.5) {
        anomalyScore += 40; // Extremely significant
      } else if (zScore > Z_CRITICAL) {
        anomalyScore += 30; // Significant - rejects null hypothesis
      } else if (zScore > 1.0) {
        anomalyScore += 15; // Borderline suspicious
      }

      // Bootstrap variance test (weight: 20%)
      // High variance indicates inconsistent, potentially automated behavior
      const coefficientOfVariation = bootstrapStdDev / bootstrapMean;
      if (coefficientOfVariation > 0.5) {
        anomalyScore += 20;
      } else if (coefficientOfVariation > 0.3) {
        anomalyScore += 10;
      }

      // Pattern matching component (weight: 30%)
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
        anomalyScore += 30;
      } else if (patternMatchRate < 0.5) {
        anomalyScore += 20;
      } else if (patternMatchRate < 0.7) {
        anomalyScore += 10;
      }

      // Speed component (weight: 10%)
      // Unrealistically fast (< 100ms avg) or slow (> 30s avg)
      if (bootstrapMean < 100 || bootstrapMean > 30000) {
        anomalyScore += 10;
      } else if (bootstrapMean < 500 || bootstrapMean > 20000) {
        anomalyScore += 5;
      }

      // Calculate confidence based on bootstrap samples and baseline
      const confidence = Math.min(95, (baseline.sample_size / 100) * 85);

      // Threshold: 50+ = suspicious (rejects null hypothesis)
      const isLegitimate = anomalyScore < 50;
      const riskScore = Math.min(100, anomalyScore);

      analysis = {
        isLegitimate,
        riskScore,
        confidence,
        reason: isLegitimate
          ? `Normal behavior (z-score: ${zScore.toFixed(2)}, pattern match: ${(patternMatchRate * 100).toFixed(0)}%, bootstrap CV: ${coefficientOfVariation.toFixed(2)})`
          : `Anomalous behavior detected (z-score: ${zScore.toFixed(2)}, pattern match: ${(patternMatchRate * 100).toFixed(0)}%, bootstrap mean: ${bootstrapMean.toFixed(0)}ms, CV: ${coefficientOfVariation.toFixed(2)})`,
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
