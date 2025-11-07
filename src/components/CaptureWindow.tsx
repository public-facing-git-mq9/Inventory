import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { captureItemSchema, categories, type ItemCategory } from '@/lib/validation';
import { encryptData, retrieveEncryptionKey, retrievePasswordKey } from '@/lib/encryption';
import { Plus, Check, X } from 'lucide-react';
import { useFocusTracking } from '@/hooks/useFocusTracking';

interface PendingItem {
  id: string;
  itemName: string;
  amount: string;
  category: ItemCategory;
  crossedOut: boolean;
}

interface CaptureWindowProps {
  userId: string;
}

export default function CaptureWindow({ userId }: CaptureWindowProps) {
  const [itemName, setItemName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Other');
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  useFocusTracking({ page: 'capture', enabled: true });

  const addToPending = () => {
    const validation = captureItemSchema.safeParse({ itemName, amount, category });
    
    if (!validation.success) {
      toast({
        title: 'Validation Error',
        description: validation.error.errors[0].message,
        variant: 'destructive',
      });
      return;
    }

    const newItem: PendingItem = {
      id: crypto.randomUUID(),
      itemName,
      amount,
      category,
      crossedOut: false,
    };

    setPendingItems([...pendingItems, newItem]);
    setItemName('');
    setAmount('');
    toast({
      title: 'Item Added',
      description: 'Item added to pending list',
    });
  };

  const toggleCrossOut = (id: string) => {
    setPendingItems(
      pendingItems.map((item) =>
        item.id === id ? { ...item, crossedOut: !item.crossedOut } : item
      )
    );
  };

  const removeItem = (id: string) => {
    setPendingItems(pendingItems.filter((item) => item.id !== id));
  };

  const batchSubmit = async () => {
    console.log('[CaptureWindow] Batch submit clicked');
    
    if (pendingItems.length === 0) {
      toast({
        title: 'No Items',
        description: 'Add items to the list before submitting',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);

    try {
      console.log('[CaptureWindow] UserId:', userId);
      console.log('[CaptureWindow] Pending items count:', pendingItems.length);
      console.log('[CaptureWindow] SessionStorage keys:', Object.keys(sessionStorage));
      
      const encryptionKey = await retrieveEncryptionKey(userId);
      const passwordKey = await retrievePasswordKey(userId);
      
      console.log('[CaptureWindow] Encryption key exists:', !!encryptionKey);
      console.log('[CaptureWindow] Password key exists:', !!passwordKey);
      
      if (!encryptionKey) {
        console.error('[CaptureWindow] No encryption key found - user needs to re-login');
        toast({
          title: 'Session Error',
          description: 'Please log out and log back in to continue',
          variant: 'destructive',
        });
        setSubmitting(false);
        return;
      }

      console.log('[CaptureWindow] Starting encryption...');
      const insertData = await Promise.all(
        pendingItems.map(async (item, index) => {
          console.log(`[CaptureWindow] Processing item ${index + 1}:`, item.itemName);
          
          const dataToEncrypt = JSON.stringify({
            itemName: item.itemName,
            amount: item.amount,
            category: item.category,
          });

          const { encrypted, iv, passwordIv } = await encryptData(
            dataToEncrypt, 
            encryptionKey, 
            passwordKey || undefined
          );

          const itemData = {
            user_id: userId,
            encrypted_data: encrypted,
            encryption_iv: iv,
            password_iv: passwordIv || null,
            obtained: item.crossedOut,
            crossed_out: item.crossedOut,
          };
          
          console.log(`[CaptureWindow] Item ${index + 1} prepared:`, {
            ...itemData,
            encrypted_data: encrypted.substring(0, 20) + '...',
          });

          return itemData;
        })
      );

      console.log('[CaptureWindow] All items encrypted, inserting to database...');
      console.log('[CaptureWindow] Insert data count:', insertData.length);

      const { data: insertResult, error } = await supabase
        .from('inventory_items')
        .insert(insertData)
        .select();

      console.log('[CaptureWindow] Database response:', { insertResult, error });

      if (error) {
        console.error('[CaptureWindow] Database insert error:', error);
        throw error;
      }

      console.log('[CaptureWindow] Successfully inserted items:', insertResult);

      toast({
        title: 'Success!',
        description: `${pendingItems.length} item(s) captured securely`,
      });

      setPendingItems([]);
    } catch (error: any) {
      console.error('[CaptureWindow] Batch submit error:', error);
      console.error('[CaptureWindow] Error stack:', error.stack);
      toast({
        title: 'Submission Error',
        description: error.message || 'Failed to submit items',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="h-full border-border/50 shadow-sm">
      <CardHeader className="border-b border-border/50">
        <CardTitle className="flex items-center gap-2">
          <Plus className="h-5 w-5 text-primary" />
          Capture Incoming Materials
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6 space-y-6">
        {/* Input Form */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="itemName">Item Name</Label>
            <Input
              id="itemName"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Tomatoes"
              data-field-name="item_name"
              onKeyDown={(e) => e.key === 'Enter' && addToPending()}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>
            <Input
              id="amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g., 2kg"
              data-field-name="amount"
              onKeyDown={(e) => e.key === 'Enter' && addToPending()}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Select value={category} onValueChange={(val) => setCategory(val as ItemCategory)}>
              <SelectTrigger id="category" data-field-name="category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button onClick={addToPending} className="w-full" disabled={submitting}>
            <Plus className="mr-2 h-4 w-4" />
            Add to List
          </Button>
        </div>

        {/* Pending Items List */}
        {pendingItems.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Pending Items ({pendingItems.length})</h3>
              <Button
                onClick={batchSubmit}
                disabled={submitting}
                size="sm"
                className="bg-success hover:bg-success/90"
              >
                {submitting ? 'Submitting...' : 'Batch Submit'}
              </Button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {pendingItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between p-3 bg-card border border-border rounded-lg cursor-pointer hover:bg-accent/5 transition-colors ${
                    item.crossedOut ? 'opacity-60' : ''
                  }`}
                  onClick={() => toggleCrossOut(item.id)}
                >
                  <div className={item.crossedOut ? 'line-through' : ''}>
                    <p className="font-medium">{item.itemName}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.amount} • {item.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.crossedOut && <Check className="h-4 w-4 text-success" />}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeItem(item.id);
                      }}
                      className="text-destructive hover:text-destructive/80"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
