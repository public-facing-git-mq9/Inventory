import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Package, Clock, ListChecks, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Homepage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/10 to-accent/5">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full text-primary text-sm font-medium">
            <Package className="h-4 w-4" />
            Simple & Fast
          </div>

          <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
            Inventory Made
            <span className="block text-primary mt-2">Ridiculously Simple</span>
          </h1>

          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Track what you need, where you need it, and when you need it. 
            No complicated setup. No learning curve. Just simple inventory management.
          </p>

          <div className="flex gap-4 justify-center pt-4">
            <Button size="lg" onClick={() => navigate('/auth')} className="text-lg px-8">
              Get Started Free
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate('/terms')}
              className="text-lg px-8"
            >
              Learn More
            </Button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-20 max-w-6xl mx-auto">
          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <Zap className="h-10 w-10 text-primary mb-4" />
              <h3 className="font-semibold text-lg mb-2">Lightning Fast</h3>
              <p className="text-sm text-muted-foreground">
                Add items in seconds. No complex forms or unnecessary fields.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <Package className="h-10 w-10 text-accent mb-4" />
              <h3 className="font-semibold text-lg mb-2">Two Simple Views</h3>
              <p className="text-sm text-muted-foreground">
                Capture items you need. Store items you have. That's it.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <Clock className="h-10 w-10 text-success mb-4" />
              <h3 className="font-semibold text-lg mb-2">Track Expiration</h3>
              <p className="text-sm text-muted-foreground">
                Never waste food or supplies. Optional expiration tracking built in.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <ListChecks className="h-10 w-10 text-warning mb-4" />
              <h3 className="font-semibold text-lg mb-2">Smart Organization</h3>
              <p className="text-sm text-muted-foreground">
                Items automatically organized. Find what you need instantly.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* How It Works */}
        <div className="max-w-3xl mx-auto mt-20 p-6 bg-card border border-border/50 rounded-lg shadow-sm">
          <h2 className="text-2xl font-semibold mb-6 text-center">How It Works</h2>
          <div className="space-y-4 text-muted-foreground">
            <div className="flex items-start gap-3">
              <span className="text-2xl font-bold text-primary">1</span>
              <div>
                <h3 className="font-semibold text-foreground mb-1">Capture What You Need</h3>
                <p>Running low on something? Add it to your capture list. Simple as that.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-2xl font-bold text-primary">2</span>
              <div>
                <h3 className="font-semibold text-foreground mb-1">Store What You Have</h3>
                <p>Track items you've purchased or stored. Mark items as obtained with one click.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-2xl font-bold text-primary">3</span>
              <div>
                <h3 className="font-semibold text-foreground mb-1">Stay Organized</h3>
                <p>See everything at a glance. Cross items off. Repeat. That's the whole system.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border/50 mt-20 py-8">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>© 2025 Simple Inventory. Keep it simple.</p>
        </div>
      </footer>
    </div>
  );
}
