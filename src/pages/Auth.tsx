import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { authSchema } from '@/lib/validation';
import { deriveKeyFromPassword, generateSalt, storeEncryptionKey, storePasswordKey } from '@/lib/encryption';
import { Shield, Lock, Eye, EyeOff } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPrivacyInfo, setShowPrivacyInfo] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  // Generate persistent session ID for fraud detection
  const sessionIdRef = useRef<string>(
    sessionStorage.getItem('auth_session_id') || crypto.randomUUID()
  );
  
  useEffect(() => {
    // Store session ID in sessionStorage
    sessionStorage.setItem('auth_session_id', sessionIdRef.current);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate input
    const validation = authSchema.safeParse({ email, password });
    if (!validation.success) {
      toast({
        title: 'Validation Error',
        description: validation.error.errors[0].message,
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        // Login
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          // Record failed attempt via edge function
          await recordAuthAttempt(email, 'login', false);
          throw error;
        }

        if (data.user) {
          // Derive encryption keys from password (double layer)
          // Use user ID as salt to ensure same password always generates same keys
          const encoder = new TextEncoder();
          const salt = encoder.encode(data.user.id + '_session');
          const encryptionKey = await deriveKeyFromPassword(password, salt);
          
          // Derive password-based key with different salt for second layer
          const passwordSalt = encoder.encode(data.user.id + '_password');
          const passwordKey = await deriveKeyFromPassword(password, passwordSalt);
          
          // Store both encryption keys in sessionStorage
          const keyData = await crypto.subtle.exportKey('jwk', encryptionKey);
          const passwordKeyData = await crypto.subtle.exportKey('jwk', passwordKey);
          storeEncryptionKey(keyData, data.user.id);
          storePasswordKey(passwordKeyData, data.user.id);

          // Record successful attempt
          await recordAuthAttempt(email, 'login', true);

          toast({
            title: 'Welcome back!',
            description: 'Successfully logged in.',
          });

          navigate('/capture');
        }
      } else {
        // Signup
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/capture`,
          },
        });

        if (error) {
          await recordAuthAttempt(email, 'signup', false);
          throw error;
        }

        if (data.user) {
          // Derive encryption keys from password (double layer)
          // Use user ID as salt to ensure same password always generates same keys
          const encoder = new TextEncoder();
          const salt = encoder.encode(data.user.id + '_session');
          const encryptionKey = await deriveKeyFromPassword(password, salt);
          
          // Derive password-based key with different salt for second layer
          const passwordSalt = encoder.encode(data.user.id + '_password');
          const passwordKey = await deriveKeyFromPassword(password, passwordSalt);
          
          // Store both encryption keys in sessionStorage
          const keyData = await crypto.subtle.exportKey('jwk', encryptionKey);
          const passwordKeyData = await crypto.subtle.exportKey('jwk', passwordKey);
          storeEncryptionKey(keyData, data.user.id);
          storePasswordKey(passwordKeyData, data.user.id);

          await recordAuthAttempt(email, 'signup', true);

          toast({
            title: 'Account created!',
            description: 'Welcome to Secure Inventory.',
          });

          navigate('/capture');
        }
      }
    } catch (error: any) {
      toast({
        title: 'Authentication Error',
        description: error.message || 'An error occurred. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const recordAuthAttempt = async (email: string, type: string, success: boolean) => {
    try {
      await supabase.functions.invoke('track-auth-attempt', {
        body: { 
          email, 
          attemptType: type, 
          success,
          sessionId: sessionIdRef.current 
        },
      });
    } catch (error) {
      console.error('Failed to record auth attempt:', error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-secondary/20 to-accent/10 p-4">
      <Card className="w-full max-w-md shadow-lg border-border/50">
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="h-6 w-6 text-primary" />
            <CardTitle className="text-2xl font-bold">Secure Inventory</CardTitle>
          </div>
          <CardDescription>
            {isLogin ? 'Sign in to your encrypted inventory' : 'Create your secure account'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                data-field-name="auth_email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  data-field-name="auth_password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loading}
              onMouseEnter={() => !isMobile && setShowPrivacyInfo(true)}
              onMouseLeave={() => !isMobile && setShowPrivacyInfo(false)}
            >
              <Lock className="mr-2 h-4 w-4" />
              {loading ? 'Processing...' : isLogin ? 'Sign In' : 'Create Account'}
            </Button>

            {(showPrivacyInfo || isMobile) && (
              <div className="mt-3 p-3 bg-muted/50 rounded-md text-sm space-y-2">
                <p className="text-muted-foreground">
                  By continuing, you agree to our{' '}
                  <a href="/privacy" className="text-primary underline hover:text-primary/80">
                    Privacy Policy
                  </a>
                  . We track authentication metrics for security purposes.
                </p>
              </div>
            )}

            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => setIsLogin(!isLogin)}
              disabled={loading}
            >
              {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-border">
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <Shield className="h-4 w-4 mt-0.5 text-success" />
              <p>
                Your data is encrypted client-side using AES-256-GCM. Your password never leaves
                your device unencrypted.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
