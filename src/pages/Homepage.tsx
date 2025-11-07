import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Shield, Lock, Database, Activity } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Homepage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/10 to-accent/5">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full text-primary text-sm font-medium">
            <Shield className="h-4 w-4" />
            Enterprise-Grade Security
          </div>

          <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
            Secure Inventory
            <span className="block text-primary mt-2">Management System</span>
          </h1>

          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Track your inventory with military-grade encryption. Every item is protected with
            client-side AES-256-GCM encryption before it reaches our servers.
          </p>

          <div className="flex gap-4 justify-center pt-4">
            <Button size="lg" onClick={() => navigate('/auth')} className="text-lg px-8">
              Get Started
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate('/privacy')}
              className="text-lg px-8"
            >
              Privacy Policy
            </Button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-20 max-w-6xl mx-auto">
          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <Lock className="h-10 w-10 text-primary mb-4" />
              <h3 className="font-semibold text-lg mb-2">Client-Side Encryption</h3>
              <p className="text-sm text-muted-foreground">
                Data encrypted on your device using AES-256-GCM before transmission
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <Database className="h-10 w-10 text-accent mb-4" />
              <h3 className="font-semibold text-lg mb-2">Secure Storage</h3>
              <p className="text-sm text-muted-foreground">
                Encrypted inventory data with separate tracking for capture and storage
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <Activity className="h-10 w-10 text-success mb-4" />
              <h3 className="font-semibold text-lg mb-2">Focus Analytics</h3>
              <p className="text-sm text-muted-foreground">
                Privacy-respecting UX metrics to optimize your workflow
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <Shield className="h-10 w-10 text-warning mb-4" />
              <h3 className="font-semibold text-lg mb-2">Fraud Detection</h3>
              <p className="text-sm text-muted-foreground">
                Advanced auth monitoring with rate limiting and anomaly detection
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Security Notice */}
        <div className="max-w-3xl mx-auto mt-20 p-6 bg-card border border-border/50 rounded-lg shadow-sm">
          <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" />
            Your Privacy Matters
          </h2>
          <p className="text-muted-foreground mb-4">
            We implement multiple layers of security to protect your inventory data:
          </p>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="text-success mt-1">✓</span>
              <span>All sensitive data encrypted client-side before leaving your device</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-success mt-1">✓</span>
              <span>Encryption keys derived from your password using PBKDF2</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-success mt-1">✓</span>
              <span>Focus metrics collected without storing personal item data</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-success mt-1">✓</span>
              <span>Email addresses hashed (SHA-256) - never stored in plain text</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-success mt-1">✓</span>
              <span>No IP address collection - location data only after fraud detection</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border/50 mt-20 py-8">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>© 2025 Secure Inventory. Built with privacy and security in mind.</p>
        </div>
      </footer>
    </div>
  );
}
