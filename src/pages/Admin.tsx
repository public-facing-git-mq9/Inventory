import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function Admin() {
  const [generating, setGenerating] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const generateFakeAccounts = async () => {
    setGenerating(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('generate-fake-accounts');
      
      if (error) throw error;
      
      toast({
        title: 'Success!',
        description: data.message || 'Fake accounts created successfully',
      });
      
      console.log('Generated accounts:', data);
    } catch (error: any) {
      toast({
        title: 'Generation Error',
        description: error.message || 'Failed to generate fake accounts',
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/10 to-accent/5">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">Admin Panel</h1>
          <Button variant="outline" onClick={() => navigate('/capture')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to App
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Generate Test Accounts
            </CardTitle>
            <CardDescription>
              Create 66 fake accounts for testing purposes using randomly generated data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={generateFakeAccounts} 
              disabled={generating}
              className="w-full"
            >
              {generating ? 'Generating 66 Accounts...' : 'Generate 66 Fake Accounts'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}