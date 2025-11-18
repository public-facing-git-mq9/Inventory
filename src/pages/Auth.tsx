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
  
  // Get or create tracking cookie ID
  const getTrackingId = () => {
    const cookieName = 'auth_tracking_id';
    const cookies = document.cookie.split(';');
    const trackingCookie = cookies.find(c => c.trim().startsWith(`${cookieName}=`));
    
    if (trackingCookie) {
      return trackingCookie.split('=')[1];
    }
    
    // Create new tracking ID
    const newTrackingId = crypto.randomUUID();
    // Set cookie for 1 year
    document.cookie = `${cookieName}=${newTrackingId}; max-age=31536000; path=/; secure; samesite=strict`;
    return newTrackingId;
  };
  
  const trackingIdRef = useRef<string>(getTrackingId());
  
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

  const collectDeviceFingerprint = () => {
    // Comprehensive MDN Navigator API calls for digital forensics
    const nav = navigator as any;
    
    return {
      // Core navigator properties
      userAgent: nav.userAgent,
      language: nav.language,
      languages: nav.languages,
      platform: nav.platform,
      hardwareConcurrency: nav.hardwareConcurrency,
      deviceMemory: nav.deviceMemory,
      maxTouchPoints: nav.maxTouchPoints,
      
      // Screen properties
      screenWidth: screen.width,
      screenHeight: screen.height,
      screenColorDepth: screen.colorDepth,
      screenPixelDepth: screen.pixelDepth,
      availWidth: screen.availWidth,
      availHeight: screen.availHeight,
      
      // Window properties
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      outerWidth: window.outerWidth,
      outerHeight: window.outerHeight,
      devicePixelRatio: window.devicePixelRatio,
      
      // Timezone and locale
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      timezoneOffset: new Date().getTimezoneOffset(),
      
      // Browser capabilities
      cookieEnabled: nav.cookieEnabled,
      doNotTrack: nav.doNotTrack,
      onLine: nav.onLine,
      
      // Connection info
      connection: nav.connection ? {
        effectiveType: nav.connection.effectiveType,
        downlink: nav.connection.downlink,
        rtt: nav.connection.rtt,
        saveData: nav.connection.saveData,
      } : null,
      
      // Battery info (if available)
      getBattery: nav.getBattery ? 'available' : 'unavailable',
      
      // Media devices
      mediaDevices: nav.mediaDevices ? 'available' : 'unavailable',
      
      // WebGL fingerprinting
      webglVendor: (() => {
        try {
          const canvas = document.createElement('canvas');
          const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
          if (gl && 'getParameter' in gl) {
            const debugInfo = (gl as any).getExtension('WEBGL_debug_renderer_info');
            return debugInfo ? (gl as any).getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : 'unknown';
          }
        } catch (e) {}
        return 'unavailable';
      })(),
      
      webglRenderer: (() => {
        try {
          const canvas = document.createElement('canvas');
          const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
          if (gl && 'getParameter' in gl) {
            const debugInfo = (gl as any).getExtension('WEBGL_debug_renderer_info');
            return debugInfo ? (gl as any).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : 'unknown';
          }
        } catch (e) {}
        return 'unavailable';
      })(),
      
      // Canvas fingerprinting
      canvasFingerprint: (() => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.textBaseline = 'top';
            ctx.font = '14px Arial';
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#f60';
            ctx.fillRect(125, 1, 62, 20);
            ctx.fillStyle = '#069';
            ctx.fillText('Device Fingerprint', 2, 15);
            ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
            ctx.fillText('Device Fingerprint', 4, 17);
            return canvas.toDataURL().slice(-50); // Last 50 chars for privacy
          }
        } catch (e) {}
        return 'unavailable';
      })(),
      
      // Permissions
      permissions: nav.permissions ? 'available' : 'unavailable',
      
      // Storage
      storageEstimate: nav.storage?.estimate ? 'available' : 'unavailable',
      
      // Additional properties
      vendor: nav.vendor,
      vendorSub: nav.vendorSub,
      productSub: nav.productSub,
      appCodeName: nav.appCodeName,
      appName: nav.appName,
      appVersion: nav.appVersion,
      
      // Plugins (limited info for privacy)
      pluginsLength: nav.plugins?.length || 0,
      mimeTypesLength: nav.mimeTypes?.length || 0,
      
      // Timestamp
      collectedAt: new Date().toISOString(),
    };
  };

  const recordAuthAttempt = async (email: string, type: string, success: boolean) => {
    // Only record failed attempts
    if (success) return;
    
    try {
      const deviceFingerprint = collectDeviceFingerprint();
      
      await supabase.functions.invoke('track-auth-attempt', {
        body: { 
          email, 
          attemptType: type, 
          success,
          sessionId: sessionIdRef.current,
          trackingId: trackingIdRef.current,
          deviceFingerprint,
        },
      });
    } catch (error) {
      // Silently fail - auth attempt tracking is non-critical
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
                  <a href="/terms" className="text-primary underline hover:text-primary/80">
                    Terms of Service
                  </a>
                  .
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
        </CardContent>
      </Card>
    </div>
  );
}
