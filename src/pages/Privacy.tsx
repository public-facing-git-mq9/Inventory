import { Button } from '@/components/ui/button';
import { FileText } from 'lucide-react';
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
              <FileText className="h-8 w-8 text-primary" />
              <h1 className="text-4xl font-bold">Terms of Service</h1>
            </div>
            <p className="text-muted-foreground">Last updated: November 7, 2025</p>
          </div>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Introduction</h2>
            <p className="text-foreground leading-relaxed">
              Welcome to our inventory management application. This service allows you to track items you need and items you have stored. By using this service, you agree to these terms.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">What We Collect</h2>
            <div className="space-y-3">
              <h3 className="text-xl font-medium">Your Inventory Data</h3>
              <p className="text-foreground leading-relaxed">
                We store the information you provide about your inventory items:
              </p>
              <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
                <li>Item names and descriptions</li>
                <li>Quantities and stock levels</li>
                <li>Categories and locations</li>
                <li>Expiration dates (if provided)</li>
                <li>Whether items are marked as obtained or crossed out</li>
              </ul>
              <p className="text-foreground leading-relaxed">
                Your data is stored privately and is only accessible to you when logged in.
              </p>
            </div>

            <div className="space-y-3 mt-6">
              <h3 className="text-xl font-medium">Account Information</h3>
              <p className="text-foreground leading-relaxed">
                To create and access your account, we collect:
              </p>
              <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
                <li>Email address</li>
                <li>Password (stored securely, never in plain text)</li>
              </ul>
            </div>

            <div className="space-y-3 mt-6">
              <h3 className="text-xl font-medium">Usage Analytics</h3>
              <p className="text-foreground leading-relaxed">
                To improve the application, we collect anonymous usage data:
              </p>
              <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
                <li>Which features you use most often</li>
                <li>How you navigate between capture and storing views</li>
                <li>Session duration and interaction patterns</li>
              </ul>
              <p className="text-foreground leading-relaxed">
                This data does not include your actual inventory items or personal information.
              </p>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">How We Use Your Data</h2>
            <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
              <li>To provide inventory tracking functionality</li>
              <li>To sync your data across devices</li>
              <li>To improve the user interface and experience</li>
              <li>To send account-related notifications (if enabled)</li>
              <li>To prevent unauthorized access to your account</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Data Protection</h2>
            <p className="text-foreground leading-relaxed">
              We take reasonable measures to protect your data from unauthorized access, loss, or misuse. Your password is hashed and your data is stored on secure servers.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Data Retention</h2>
            <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
              <li>
                <strong>Inventory data:</strong> Retained until you delete your account or manually delete items
              </li>
              <li>
                <strong>Usage analytics:</strong> Retained for up to 12 months for service improvement
              </li>
              <li>
                <strong>Account information:</strong> Retained until you request account deletion
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Your Rights</h2>
            <p className="text-foreground leading-relaxed">You have the right to:</p>
            <ul className="list-disc list-inside space-y-2 text-foreground ml-4">
              <li>Access your data at any time through the application</li>
              <li>Delete individual items or your entire inventory</li>
              <li>Request complete account deletion (contact support)</li>
              <li>Export your data (contact support)</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Third-Party Services</h2>
            <p className="text-foreground leading-relaxed">
              This application uses cloud hosting services to store your data and authentication services to manage your account. We do not sell or share your personal data with third parties for marketing purposes.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Changes to These Terms</h2>
            <p className="text-foreground leading-relaxed">
              We may update these terms from time to time. Significant changes will be communicated through the application or via email. Continued use of the service after changes constitutes acceptance of the updated terms.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-semibold">Contact</h2>
            <p className="text-foreground leading-relaxed">
              If you have questions about these terms or your data, please contact us at:
            </p>
            <p className="text-primary font-medium">support@inventory-app.example</p>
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
