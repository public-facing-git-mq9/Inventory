import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { decryptData } from '@/lib/encryption';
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
import { getOrCreatePendingBatch, getOrCreateUnsortedBatch, hasMaxBatches, hasUnsortedItems } from '@/lib/batchManager';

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

interface DatabaseItem {
  id: string;
  encrypted_data: string;
  encryption_iv: string;
  password_iv: string | null;
  obtained: boolean;
  created_at: string;
  updated_at: string;
}

interface DecryptedDatabaseItem extends DatabaseItem {
  itemName: string;
  amount: string;
  category: string;
}

export default function CaptureWindow({ userId }: CaptureWindowProps) {
  const [itemName, setItemName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Other');
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [databaseItems, setDatabaseItems] = useState<DecryptedDatabaseItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useFocusTracking({ page: 'capture', enabled: true });

  useEffect(() => {
    loadCapturedItems();
  }, [userId]);

  const loadCapturedItems = async () => {
    try {
      console.log('[CaptureWindow] Starting to load items...');
      const encryptionKey = await retrieveEncryptionKey(userId);
      const passwordKey = await retrievePasswordKey(userId);
      
      console.log('[CaptureWindow] Encryption key exists:', !!encryptionKey);
      console.log('[CaptureWindow] Password key exists:', !!passwordKey);
      
      if (!encryptionKey) {
        console.warn('[CaptureWindow] No encryption key found - user may need to log out and back in');
        toast({
          title: 'Session Error',
          description: 'Please log out and log back in to continue',
          variant: 'destructive',
        });
        setLoading(false);
        return;
      }

      const { id: batchId, hash } = getOrCreatePendingBatch();
      console.log('[CaptureWindow] Batch ID:', batchId);
      console.log('[CaptureWindow] Batch hash:', hash);

      const { data, error } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('batch_id', batchId)
        .eq('obtained', false)
        .order('created_at', { ascending: false });

      console.log('[CaptureWindow] Query result - items count:', data?.length || 0);
      if (error) {
        console.error('[CaptureWindow] Database error:', error);
        throw error;
      }

      if (!data || data.length === 0) {
        console.log('[CaptureWindow] No items found for this batch');
        setDatabaseItems([]);
        setLoading(false);
        return;
      }

      console.log('[CaptureWindow] Starting decryption of', data.length, 'items...');
      const decryptedItems = [];
      const failedItemIds = [];

      for (let i = 0; i < data.length; i++) {
        const item = data[i];
        try {
          console.log(`[CaptureWindow] Decrypting item ${i + 1}/${data.length}`);
          const decryptedData = await decryptData(
            item.encrypted_data,
            item.encryption_iv,
            encryptionKey,
            passwordKey || undefined,
            item.password_iv || undefined
          );
          const parsed = JSON.parse(decryptedData);

          decryptedItems.push({
            ...item,
            itemName: parsed.itemName,
            amount: parsed.amount,
            category: parsed.category,
          });
        } catch (decryptError: any) {
          console.error(`[CaptureWindow] Failed to decrypt item ${item.id}:`, decryptError);
          failedItemIds.push(item.id);
        }
      }

      if (failedItemIds.length > 0) {
        console.warn('[CaptureWindow] Some items could not be decrypted:', failedItemIds);
        toast({
          title: 'Corrupted Items Found',
          description: `${failedItemIds.length} item(s) were encrypted with old keys and cannot be read. Delete them to continue.`,
          variant: 'destructive',
          action: (
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await supabase
                  .from('inventory_items')
                  .delete()
                  .in('id', failedItemIds);
                toast({
                  title: 'Corrupted Items Deleted',
                  description: 'You can now add new items.',
                });
                await loadCapturedItems();
              }}
            >
              Delete Them
            </Button>
          ),
        });
      }

      console.log('[CaptureWindow] Successfully decrypted', decryptedItems.length, 'items');
      setDatabaseItems(decryptedItems);
    } catch (error: any) {
      console.error('[CaptureWindow] Load error:', error);
      toast({
        title: 'Error Loading Items',
        description: error.message || 'Failed to load captured items.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const markAsObtained = async (itemId: string) => {
    try {
      console.log('[CaptureWindow] Marking item as obtained:', itemId);
      
      const { error } = await supabase
        .from('inventory_items')
        .update({ obtained: true })
        .eq('id', itemId);

      if (error) throw error;

      // Get the unsorted batch to move item to
      const { id: unsortedBatchId, hash } = getOrCreateUnsortedBatch();
      console.log('[CaptureWindow] Moving item to unsorted batch:', unsortedBatchId);
      console.log('[CaptureWindow] Unsorted batch hash:', hash);
      
      // Update item to unsorted batch
      const { error: updateError } = await supabase
        .from('inventory_items')
        .update({ batch_id: unsortedBatchId })
        .eq('id', itemId);

      if (updateError) {
        console.error('[CaptureWindow] Error updating batch_id:', updateError);
        throw updateError;
      }
      
      console.log('[CaptureWindow] Successfully moved item to unsorted batch');

      toast({
        title: 'Item Obtained',
        description: 'Item moved to storing',
      });

      // Reload items to update the list
      await loadCapturedItems();
    } catch (error: any) {
      toast({
        title: 'Update Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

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

    // Check batch limits
    if (hasMaxBatches() && hasUnsortedItems()) {
      toast({
        title: 'Batch Limit Reached',
        description: 'Please complete unsorted items first',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);

    try {
      const { id: batchId } = getOrCreatePendingBatch();
      console.log('[CaptureWindow] Batch ID:', batchId);
      console.log('[CaptureWindow] Pending items count:', pendingItems.length);
      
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
            batch_id: batchId,
            encrypted_data: encrypted,
            encryption_iv: iv,
            password_iv: passwordIv || null,
            obtained: false,
            crossed_out: false,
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
        .select('id, created_at, updated_at');

      console.log('[CaptureWindow] Database response:', { insertResult, error });

      if (error) {
        console.error('[CaptureWindow] Database insert error:', error);
        throw error;
      }

      if (!insertResult || insertResult.length === 0) {
        throw new Error('No items were inserted');
      }

      console.log('[CaptureWindow] Successfully inserted items, updating obfuscated owners...');

      // Update each item with obfuscated owner
      const { obfuscateUserId } = await import('@/lib/obfuscation');
      const updatePromises = insertResult.map(async (item) => {
        const obfuscatedOwner = obfuscateUserId(userId, item.created_at, item.updated_at);
        return supabase
          .from('inventory_items')
          .update({ obfuscated_owner: obfuscatedOwner })
          .eq('id', item.id);
      });

      const updateResults = await Promise.all(updatePromises);
      const updateError = updateResults.find(r => r.error);
      if (updateError?.error) {
        console.error('[CaptureWindow] Error updating obfuscated owners:', updateError.error);
        throw updateError.error;
      }

      console.log('[CaptureWindow] Successfully set obfuscated owners');

      toast({
        title: 'Success!',
        description: `${pendingItems.length} item(s) captured securely`,
      });

      setPendingItems([]);
      await loadCapturedItems();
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

  if (loading) {
    return (
      <Card className="h-full border-border/50 shadow-sm">
        <CardContent className="flex items-center justify-center h-full min-h-[400px]">
          <p className="text-muted-foreground">Loading...</p>
        </CardContent>
      </Card>
    );
  }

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
            <h3 className="font-semibold">Pending Items ({pendingItems.length})</h3>
            
            <Button
              onClick={batchSubmit}
              disabled={submitting}
              className="w-full bg-cyan-500 hover:bg-cyan-600 text-white font-semibold"
              size="lg"
            >
              {submitting ? 'Submitting Batch...' : 'Submit Batch'}
            </Button>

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

        {/* Captured Items (from database) */}
        {databaseItems.length > 0 && (
          <div className="space-y-4 border-t border-border/50 pt-6">
            <h3 className="font-semibold">Captured Items ({databaseItems.length})</h3>
            <p className="text-sm text-muted-foreground">Click to mark as obtained and move to storing</p>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {databaseItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 bg-card border border-border rounded-lg cursor-pointer hover:bg-accent/5 transition-colors"
                  onClick={() => markAsObtained(item.id)}
                >
                  <div>
                    <p className="font-medium">{item.itemName}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.amount} • {item.category}
                    </p>
                  </div>
                  <Check className="h-4 w-4 text-muted-foreground" />
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
