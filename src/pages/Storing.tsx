import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { LogOut, ArrowLeft } from 'lucide-react';
import StoringWindow from '@/components/StoringWindow';
import { clearEncryptionKey } from '@/lib/encryption';

export default function Storing() {
  const [userId, setUserId] = useState<string | null>(null);
  const navigate = useNavigate();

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
          <h1 className="text-2xl font-bold">Secure Inventory - Storing</h1>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-4 mb-6">
          <Button variant="outline" onClick={() => navigate('/capture')}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Capture Items
          </Button>
          <Button variant="default" disabled>
            Storing
          </Button>
        </div>

        <StoringWindow userId={userId} />
      </div>
    </div>
  );
}
