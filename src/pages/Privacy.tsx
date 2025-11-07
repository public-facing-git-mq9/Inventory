import { Button } from '@/components/ui/button';
import { Shield } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Privacy() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6">
          ← Back
        </Button>

        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Shield className="h-8 w-8 text-primary" />
              <h1 className="text-4xl font-bold">Privacy Policy</h1>
            </div>
            <p className="text-muted-foreground">Last updated: November 7, 2025</p>
          </div>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Introduction</h2>
            <p className="text-foreground leading-relaxed">
              Secure Inventory is committed to protecting your privacy. This policy explains what
              data we collect, how we use it, and the security measures we implement to protect
              your information.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Data Collection</h2>
            <div className="space-y-3">
              <h3 className="text-xl font-medium">Encrypted Data</h3>
              <p className="text-foreground leading-relaxed">
                We collect and store the following encrypted data:
              </p>
              <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
                <li>Item names and descriptions</li>
                <li>Item quantities</li>
                <li>Item categories</li>
                <li>Storage locations</li>
                <li>Expiration dates</li>
              </ul>
              <p className="text-foreground leading-relaxed">
                <strong>Encryption Method:</strong> All sensitive data is encrypted on your device
                using AES-256-GCM before transmission to our servers. We cannot read your encrypted
                data without your password.
              </p>
            </div>

            <div className="space-y-3 mt-6">
              <h3 className="text-xl font-medium">Unencrypted Metrics (Focus Tracking)</h3>
              <p className="text-foreground leading-relaxed">
                To improve user experience, we collect the following unencrypted analytics:
              </p>
              <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
                <li>
                  <strong>Field transition times:</strong> How long you spend on each input field
                </li>
                <li>
                  <strong>Page context:</strong> Whether you're on the capture or storing page
                </li>
                <li>
                  <strong>Session metadata:</strong> Anonymous session identifiers
                </li>
              </ul>
              <p className="text-foreground leading-relaxed">
                These metrics do <strong>not</strong> contain any personal inventory data. They only
                track interaction patterns to optimize the interface.
              </p>
            </div>

            <div className="space-y-3 mt-6">
              <h3 className="text-xl font-medium">Authentication Data</h3>
              <p className="text-foreground leading-relaxed">
                For security and fraud prevention, we collect:
              </p>
              <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
                <li>Email address (for account creation and login)</li>
                <li>Password (hashed, never stored in plain text)</li>
                <li>
                  <strong>IP address hash:</strong> SHA-256 hash of your IP (not the actual IP)
                </li>
                <li>
                  <strong>Fraud telemetry:</strong> Only collected after 3+ failed login attempts
                  <ul className="list-circle list-inside ml-6 mt-2 space-y-1">
                    <li>Country, region, city (from IP geolocation)</li>
                    <li>Timezone</li>
                    <li>
                      <strong>Note:</strong> Your actual IP address is <strong>never</strong>{' '}
                      stored
                    </li>
                  </ul>
                </li>
              </ul>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">How We Use Your Data</h2>
            <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
              <li>
                <strong>Encrypted inventory data:</strong> To provide you with inventory management
                functionality
              </li>
              <li>
                <strong>Focus metrics:</strong> To analyze user behavior patterns and improve UI/UX
              </li>
              <li>
                <strong>Authentication data:</strong> To verify your identity and prevent
                unauthorized access
              </li>
              <li>
                <strong>Fraud telemetry:</strong> To detect and prevent account compromise attempts
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Security Measures</h2>
            <div className="bg-card border border-border rounded-lg p-6 space-y-3">
              <div className="flex items-start gap-2">
                <span className="text-success font-bold">✓</span>
                <div>
                  <strong>Client-Side Encryption:</strong> Data encrypted on your device using
                  AES-256-GCM
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-success font-bold">✓</span>
                <div>
                  <strong>Key Derivation:</strong> Encryption keys derived from your password using
                  PBKDF2 (100,000 iterations)
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-success font-bold">✓</span>
                <div>
                  <strong>Ephemeral Keys:</strong> Encryption keys stored in sessionStorage only
                  (cleared on browser close)
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-success font-bold">✓</span>
                <div>
                  <strong>Rate Limiting:</strong> Protection against brute-force attacks
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-success font-bold">✓</span>
                <div>
                  <strong>Input Validation:</strong> All inputs validated with Zod schemas to
                  prevent injection attacks
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-success font-bold">✓</span>
                <div>
                  <strong>IP Privacy:</strong> IP addresses hashed (SHA-256), never stored in plain
                  text
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Data Retention</h2>
            <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
              <li>
                <strong>Encrypted inventory data:</strong> Retained until you delete your account
              </li>
              <li>
                <strong>Focus metrics:</strong> Retained for up to 12 months for analytics
              </li>
              <li>
                <strong>Authentication logs:</strong> Retained for 90 days for security purposes
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Your Rights</h2>
            <p className="text-foreground leading-relaxed">You have the right to:</p>
            <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
              <li>Access your data</li>
              <li>Request data deletion</li>
              <li>Export your encrypted data</li>
              <li>Opt out of focus tracking (contact support)</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Third-Party Services</h2>
            <p className="text-foreground leading-relaxed">
              We use the following third-party services:
            </p>
            <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
              <li>
                <strong>ipapi.co:</strong> For IP geolocation (only triggered after 3+ failed login
                attempts)
              </li>
              <li>
                <strong>Cloud hosting provider:</strong> For encrypted data storage
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Changes to This Policy</h2>
            <p className="text-foreground leading-relaxed">
              We may update this privacy policy from time to time. We will notify you of any
              changes by updating the "Last updated" date at the top of this policy.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Contact Us</h2>
            <p className="text-foreground leading-relaxed">
              If you have any questions about this privacy policy, please contact us at:
            </p>
            <p className="text-primary font-medium">privacy@secureinventory.example</p>
          </section>

          <div className="pt-8 border-t border-border">
            <Button onClick={() => navigate('/auth')} className="mr-4">
              Get Started
            </Button>
            <Button variant="outline" onClick={() => navigate('/')}>
              Back to Home
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
