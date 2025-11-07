import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { contactSchema, type ContactFormData } from '@/lib/validation';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Mail, Shield, Clock } from 'lucide-react';

export default function Contact() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const form = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      method: '',
      issue: '',
      statement: '',
    },
  });

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsAuthenticated(!!session);
      setCheckingAuth(false);
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(!!session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const onSubmit = async (data: ContactFormData) => {
    if (!isAuthenticated) {
      toast({
        title: 'Authentication Required',
        description: 'Please sign in to submit a contact request.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke('submit-contact', {
        body: data,
      });

      if (error) throw error;

      toast({
        title: 'Message Sent',
        description: 'Your contact request has been submitted successfully.',
      });
      
      form.reset();
    } catch (error: any) {
      if (error.message?.includes('rate limit')) {
        toast({
          title: 'Rate Limit Exceeded',
          description: 'Please wait before submitting another request.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Submission Failed',
          description: 'Unable to submit your request. Please try again.',
          variant: 'destructive',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-12 max-w-2xl">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6">
          ← Back
        </Button>

        <Card className="p-8">
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3 mb-4">
                <Mail className="h-8 w-8 text-primary" />
                <h1 className="text-3xl font-bold">Contact Us</h1>
              </div>
              
              <div className="flex items-start gap-2 p-4 bg-muted rounded-lg">
                <Shield className="h-5 w-5 text-primary mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">Secure & Validated Form</p>
                  <p className="text-xs text-muted-foreground">
                    All inputs are validated and sanitized. Rate limiting applied.
                  </p>
                </div>
              </div>
            </div>

            {!isAuthenticated ? (
              <div className="space-y-4 py-8">
                <div className="text-center space-y-4">
                  <Shield className="h-16 w-16 text-muted-foreground mx-auto" />
                  <div>
                    <h2 className="text-xl font-semibold mb-2">Authentication Required</h2>
                    <p className="text-muted-foreground mb-6">
                      You must be signed in to access the contact form.
                    </p>
                    <Button onClick={() => navigate('/auth')}>
                      Sign In
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="method"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred Contact Method</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Email, Phone"
                            maxLength={30}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="issue"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Issue Type</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Bug Report, Feature Request"
                            maxLength={50}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="statement"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Brief Statement (One Sentence)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Concise description of your issue or request (max 30 words)"
                            maxLength={150}
                            rows={3}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                        <p className="text-xs text-muted-foreground">
                          {field.value.split(' ').filter(w => w).length} / 30 words
                        </p>
                      </FormItem>
                    )}
                  />

                  <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted p-3 rounded-md">
                    <Clock className="h-4 w-4" />
                    <span>Rate limited: Max 3 submissions per hour</span>
                  </div>

                  <Button type="submit" disabled={loading} className="w-full">
                    {loading ? 'Submitting...' : 'Submit Contact Request'}
                  </Button>
                </form>
              </Form>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
