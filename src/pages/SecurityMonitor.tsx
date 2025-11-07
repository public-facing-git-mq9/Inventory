import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { LogOut, AlertTriangle, Shield, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';

interface AuthAttempt {
  id: string;
  email: string;
  attempt_type: string;
  success: boolean;
  created_at: string;
  session_id: string | null;
  fraud_telemetry: {
    user_agent?: string;
    ip_address?: string;
    country?: string;
    city?: string;
    session_failures?: number;
    total_recent_failures?: number;
    behavioral_analysis?: {
      isLegitimate: boolean;
      riskScore: number;
      confidence: number;
      reason: string;
    };
  } | null;
}

export default function SecurityMonitor() {
  const navigate = useNavigate();
  const [attempts, setAttempts] = useState<AuthAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
    fetchAuthAttempts();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate('/auth');
    }
  };

  const fetchAuthAttempts = async () => {
    try {
      const { data, error } = await supabase
        .from('auth_attempts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setAttempts((data as AuthAttempt[]) || []);
    } catch (error) {
      console.error('Error fetching auth attempts:', error);
      toast.error('Failed to load security data');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  const getRiskBadge = (riskScore: number) => {
    if (riskScore >= 70) {
      return <Badge variant="destructive" className="flex items-center gap-1">
        <AlertTriangle className="h-3 w-3" />
        High Risk ({riskScore})
      </Badge>;
    } else if (riskScore >= 50) {
      return <Badge variant="default" className="bg-orange-500 flex items-center gap-1">
        <TrendingUp className="h-3 w-3" />
        Medium Risk ({riskScore})
      </Badge>;
    } else if (riskScore > 0) {
      return <Badge variant="secondary" className="flex items-center gap-1">
        <Shield className="h-3 w-3" />
        Low Risk ({riskScore})
      </Badge>;
    }
    return null;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  return (
    <div className="min-h-screen p-8 bg-gradient-to-br from-background via-primary/5 to-background">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold mb-2">Security Monitor</h1>
            <p className="text-muted-foreground">Track authentication attempts and fraud detection</p>
          </div>
          <Button onClick={handleSignOut} variant="outline">
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Authentication Attempts</CardTitle>
            <CardDescription>
              Failed login attempts with fraud telemetry and behavioral risk scoring
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : attempts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No authentication attempts recorded yet
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Email (Hashed)</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Risk Score</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Failures</TableHead>
                      <TableHead>Analysis</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attempts.map((attempt) => {
                      const telemetry = attempt.fraud_telemetry;
                      const analysis = telemetry?.behavioral_analysis;
                      
                      return (
                        <TableRow key={attempt.id}>
                          <TableCell className="text-xs">
                            {formatDate(attempt.created_at)}
                          </TableCell>
                          <TableCell className="font-mono text-xs max-w-[150px] truncate">
                            {attempt.email.substring(0, 16)}...
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{attempt.attempt_type}</Badge>
                          </TableCell>
                          <TableCell>
                            {analysis ? (
                              <div className="space-y-1">
                                {getRiskBadge(analysis.riskScore)}
                                <div className="text-xs text-muted-foreground">
                                  Confidence: {analysis.confidence.toFixed(0)}%
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">No analysis</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            {telemetry?.city && telemetry?.country ? (
                              <div>
                                {telemetry.city}, {telemetry.country}
                                <div className="text-muted-foreground">{telemetry.ip_address}</div>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">N/A</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            {telemetry ? (
                              <div>
                                <div>Session: {telemetry.session_failures || 0}</div>
                                <div className="text-muted-foreground">
                                  Total: {telemetry.total_recent_failures || 0}
                                </div>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">N/A</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs max-w-[200px]">
                            {analysis ? (
                              <div className={analysis.isLegitimate ? 'text-muted-foreground' : 'text-destructive'}>
                                {analysis.reason}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">No telemetry</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-center gap-4">
          <Button onClick={() => navigate('/capture')} variant="outline">
            Go to Capture
          </Button>
          <Button onClick={() => navigate('/storing')} variant="outline">
            Go to Storing
          </Button>
        </div>
      </div>
    </div>
  );
}
