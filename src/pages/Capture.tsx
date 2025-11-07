import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { LogOut, ArrowRight } from 'lucide-react';
import CaptureWindow from '@/components/CaptureWindow';
import { clearEncryptionKey } from '@/lib/encryption';
import { useToast } from '@/hooks/use-toast';

export default function Capture() {
  const [userId, setUserId] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate('/auth');
      return;
    }

    setUserId(session.user.id);
  };

  const handleLogout = async () => {
    if (userId) {
      clearEncryptionKey(userId);
    }
    await supabase.auth.signOut();
    navigate('/');
  };

  if (!userId) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/10 to-accent/5">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">Secure Inventory - Capture</h1>
          <div className="flex gap-2">
            <Button 
              variant="secondary" 
              size="sm"
              onClick={async () => {
                try {
                  const { data, error } = await supabase.functions.invoke('create-test-users');
                  if (error) throw error;
                  console.log('Test users created:', data);
                  toast({ title: 'Success', description: `Created ${data.total} test users` });
                } catch (error: any) {
                  console.error('Create users error:', error);
                  toast({ title: 'Error', description: error.message, variant: 'destructive' });
                }
              }}
            >
              Create Test Users
            </Button>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-4 mb-6">
          <Button variant="default" disabled>
            Capture Items
          </Button>
          <Button variant="outline" onClick={() => navigate('/storing')}>
            Storing <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>

        <CaptureWindow userId={userId} />
      </div>
    </div>
  );
}
