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
    // Set up auth state listener to detect session changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === 'SIGNED_OUT' || !session) {
          if (userId) {
            clearEncryptionKey(userId);
          }
          navigate('/auth');
          return;
        }
        if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
          setUserId(session?.user?.id || null);
        }
      }
    );

    // Check initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate('/auth');
      } else {
        setUserId(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, userId]);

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
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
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
