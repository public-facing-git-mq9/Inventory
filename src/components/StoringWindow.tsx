import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { locationSchema } from '@/lib/validation';
import { decryptData, encryptData, retrieveEncryptionKey, retrievePasswordKey } from '@/lib/encryption';
import { Package, Calendar, AlertCircle } from 'lucide-react';
import { useFocusTracking } from '@/hooks/useFocusTracking';
import { format } from 'date-fns';
import { getOrCreateUnsortedBatch, getBatchByType } from '@/lib/batchManager';

interface InventoryItem {
  id: string;
  encrypted_data: string;
  encryption_iv: string;
  password_iv: string | null;
  encrypted_location: string | null;
  location_iv: string | null;
  location_password_iv: string | null;
  has_expiration: boolean | null;
  expiry_date: string | null;
  stock_level: number | null;
  obtained: boolean;
}

interface DecryptedItem extends InventoryItem {
  itemName: string;
  amount: string;
  category: string;
  location?: string;
}

interface StoringWindowProps {
  userId: string;
}

export default function StoringWindow({ userId }: StoringWindowProps) {
  const [items, setItems] = useState<DecryptedItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<DecryptedItem | null>(null);
  const [location, setLocation] = useState('');
  const [hasExpiration, setHasExpiration] = useState(false);
  const [expiryDate, setExpiryDate] = useState('');
  const [stockLevel, setStockLevel] = useState<0 | 1>(1);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<string>('Unsorted');
  const { toast } = useToast();

  useFocusTracking({ enabled: true });

  useEffect(() => {
    loadItems();
  }, [userId]);

  const loadItems = async () => {
    try {
      console.log('[StoringWindow] Starting to load items...');
      const encryptionKey = await retrieveEncryptionKey(userId);
      const passwordKey = await retrievePasswordKey(userId);
      
      console.log('[StoringWindow] Encryption key exists:', !!encryptionKey);
      console.log('[StoringWindow] Password key exists:', !!passwordKey);
      
      if (!encryptionKey) {
        throw new Error('Encryption key not found');
      }

      const { id: batchId, hash } = getOrCreateUnsortedBatch();
      console.log('[StoringWindow] Unsorted Batch ID:', batchId);
      console.log('[StoringWindow] Unsorted Batch hash:', hash);

      const { data, error } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('batch_id', batchId)
        .eq('obtained', true)
        .order('created_at', { ascending: false });

      console.log('[StoringWindow] Query result - items count:', data?.length || 0);
      if (error) {
        console.error('[StoringWindow] Database error:', error);
      }

      if (error) throw error;

      if (!data || data.length === 0) {
        console.log('[StoringWindow] No items found for unsorted batch');
        setItems([]);
        setLoading(false);
        return;
      }

      console.log('[StoringWindow] Starting decryption of', data.length, 'items...');
      const decryptedItems = [];
      const failedItemIds = [];

      for (let i = 0; i < data.length; i++) {
        const item = data[i];
        try {
          console.log(`[StoringWindow] Decrypting item ${i + 1}/${data.length}`);
          
          // Decrypt with double layer if password_iv exists
          const decryptedData = await decryptData(
            item.encrypted_data,
            item.encryption_iv,
            encryptionKey,
            passwordKey || undefined,
            item.password_iv || undefined
          );
          const parsed = JSON.parse(decryptedData);

          let location = undefined;
          if (item.encrypted_location && item.location_iv) {
            try {
              location = await decryptData(
                item.encrypted_location, 
                item.location_iv, 
                encryptionKey,
                passwordKey || undefined,
                item.location_password_iv || undefined
              );
            } catch (locationError) {
              console.warn(`[StoringWindow] Failed to decrypt location for item ${item.id}`);
              // Continue without location
            }
          }

          decryptedItems.push({
            ...item,
            itemName: parsed.itemName,
            amount: parsed.amount,
            category: parsed.category,
            location,
          });
        } catch (decryptError: any) {
          console.error(`[StoringWindow] Failed to decrypt item ${item.id}:`, decryptError);
          failedItemIds.push(item.id);
        }
      }

      if (failedItemIds.length > 0) {
        console.warn('[StoringWindow] Some items could not be decrypted:', failedItemIds);
        toast({
          title: 'Corrupted Items Found',
          description: `${failedItemIds.length} item(s) in storage were encrypted with old keys and cannot be read. Delete them to continue.`,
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
                  description: 'You can now continue managing storage.',
                });
                await loadItems();
              }}
            >
              Delete Them
            </Button>
          ),
        });
      }

      console.log('[StoringWindow] Successfully decrypted', decryptedItems.length, 'items');
      setItems(decryptedItems);
    } catch (error: any) {
      toast({
        title: 'Load Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const selectItem = (item: DecryptedItem) => {
    setSelectedItem(item);
    setLocation(item.location || '');
    setHasExpiration(item.has_expiration || false);
    setExpiryDate(item.expiry_date || '');
    setStockLevel(item.stock_level === 0 ? 0 : 1);
  };

  const updateItem = async () => {
    if (!selectedItem) return;

    const validation = locationSchema.safeParse(location);
    if (!validation.success) {
      toast({
        title: 'Validation Error',
        description: validation.error.errors[0].message,
        variant: 'destructive',
      });
      return;
    }

    setUpdating(true);

    try {
      const encryptionKey = await retrieveEncryptionKey(userId);
      const passwordKey = await retrievePasswordKey(userId);
      
      if (!encryptionKey) {
        throw new Error('Encryption key not found');
      }

      // Use double encryption for location
      const { encrypted, iv, passwordIv } = await encryptData(
        location, 
        encryptionKey,
        passwordKey || undefined
      );

      // Generate new obfuscated owner with current timestamp
      const timestamp = Date.now();
      function obfuscateUserIdSimple(userId: string, timestamp: number): string {
        const seed = timestamp;
        let obfuscated = '';
        for (let i = 0; i < userId.length; i++) {
          const char = userId.charCodeAt(i);
          const offset = (seed >> (i % 16)) & 0xFF;
          obfuscated += String.fromCharCode(char ^ offset);
        }
        return btoa(obfuscated);
      }
      const obfuscatedOwner = obfuscateUserIdSimple(userId, timestamp);

      const { error } = await supabase
        .from('inventory_items')
        .update({
          encrypted_location: encrypted,
          location_iv: iv,
          location_password_iv: passwordIv || null,
          has_expiration: hasExpiration,
          expiry_date: hasExpiration ? expiryDate : null,
          stock_level: stockLevel,
          obfuscated_owner: obfuscatedOwner,
        })
        .eq('id', selectedItem.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: 'Storage information updated',
      });

      loadItems();
      setSelectedItem(null);
    } catch (error: any) {
      toast({
        title: 'Update Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <Card className="h-full border-border/50 shadow-sm">
        <CardContent className="flex items-center justify-center h-full">
          <p className="text-muted-foreground">Loading items...</p>
        </CardContent>
      </Card>
    );
  }

  // Get category emoji
  const getCategoryEmoji = (category: string) => {
    const categoryLower = category.toLowerCase();
    if (categoryLower.includes('fruit')) return '🍎';
    if (categoryLower.includes('vegetable') || categoryLower.includes('veggie')) return '🥕';
    if (categoryLower.includes('dairy')) return '🥛';
    if (categoryLower.includes('meat') || categoryLower.includes('protein')) return '🍖';
    if (categoryLower.includes('grain') || categoryLower.includes('bread')) return '🍞';
    if (categoryLower.includes('snack') || categoryLower.includes('sweet')) return '🍪';
    if (categoryLower.includes('beverage') || categoryLower.includes('drink')) return '🥤';
    if (categoryLower.includes('frozen')) return '🧊';
    if (categoryLower.includes('canned')) return '🥫';
    return '📦';
  };

  // Organize items by location
  const unsortedItems = items.filter(item => !item.location);
  const sortedByLocation = items
    .filter(item => item.location)
    .reduce((acc, item) => {
      const loc = item.location!;
      if (!acc[loc]) acc[loc] = [];
      acc[loc].push(item);
      return acc;
    }, {} as Record<string, DecryptedItem[]>);

  // Get all locations
  const allLocations = ['Unsorted', ...Object.keys(sortedByLocation)];
  
  // Filter items based on selected location
  const filteredItems = selectedLocation === 'Unsorted' 
    ? unsortedItems 
    : sortedByLocation[selectedLocation] || [];

  // Auto-select: if no unsorted items, show all
  const displayItems = selectedLocation === 'Unsorted' && unsortedItems.length === 0 
    ? items 
    : filteredItems;

  return (
    <Card className="h-full border-border/50 shadow-sm">
      <CardHeader className="border-b border-border/50">
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5 text-accent" />
          Storage Management
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Items List */}
          <div className="space-y-3">
            {/* Horizontal Location Filter */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
              {allLocations.map((location) => {
                const itemCount = location === 'Unsorted' ? unsortedItems.length : (sortedByLocation[location]?.length || 0);
                return (
                  <Button
                    key={location}
                    variant={selectedLocation === location ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedLocation(location)}
                    className="whitespace-nowrap flex-shrink-0"
                  >
                    {location === 'Unsorted' ? '📋' : '📍'} {location} ({itemCount})
                  </Button>
                );
              })}
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {items.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No items ready for storage. Mark items as obtained in the capture window.
                </p>
              ) : displayItems.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No items in this location.
                </p>
              ) : (
                displayItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 bg-card border ${
                      selectedLocation === 'Unsorted' && !item.location 
                        ? 'border-warning/30' 
                        : 'border-border'
                    } rounded-lg cursor-pointer hover:bg-accent/5 transition-colors ${
                      selectedItem?.id === item.id ? 'ring-2 ring-primary' : ''
                    }`}
                    onClick={() => selectItem(item)}
                  >
                    <p className="font-medium flex items-center gap-2">
                      <span>{getCategoryEmoji(item.category)}</span>
                      {item.itemName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {item.amount} • {item.category}
                    </p>
                    {item.stock_level !== null && (
                      <div className="flex items-center gap-1 mt-1">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            item.stock_level === 1 ? 'bg-success' : 'bg-warning'
                          }`}
                        />
                        <span className="text-xs text-muted-foreground">
                          {item.stock_level === 1 ? 'Full' : 'Low'}
                        </span>
                      </div>
                    )}
                    {item.expiry_date && (
                      <p className="text-xs text-warning flex items-center gap-1 mt-1">
                        <Calendar className="h-3 w-3" />
                        Expires: {format(new Date(item.expiry_date), 'MMM dd, yyyy')}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Update Form */}
          <div className="space-y-4">
            {selectedItem ? (
              <>
                <div className="p-3 bg-muted/30 rounded-lg">
                  <p className="font-semibold">{selectedItem.itemName}</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedItem.amount} • {selectedItem.category}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="location">Storage Location</Label>
                  <Input
                    id="location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Shelf A3"
                    data-field-name="location"
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="expiration"
                    checked={hasExpiration}
                    onCheckedChange={setHasExpiration}
                  />
                  <Label htmlFor="expiration" className="cursor-pointer">
                    Has Expiration Date
                  </Label>
                </div>

                {hasExpiration && (
                  <div className="space-y-2">
                    <Label htmlFor="expiryDate">Expiry Date</Label>
                    <Input
                      id="expiryDate"
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      data-field-name="expiry_date"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="stockLevel">Stock Level</Label>
                  <div className="flex gap-2">
                    <Button
                      variant={stockLevel === 1 ? 'default' : 'outline'}
                      onClick={() => setStockLevel(1)}
                      className="flex-1"
                    >
                      Full
                    </Button>
                    <Button
                      variant={stockLevel === 0 ? 'default' : 'outline'}
                      onClick={() => setStockLevel(0)}
                      className="flex-1"
                    >
                      Low
                    </Button>
                  </div>
                </div>

                <Button onClick={updateItem} disabled={updating} className="w-full">
                  {updating ? 'Updating...' : 'Update Storage Info'}
                </Button>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-6">
                <AlertCircle className="h-12 w-12 text-muted-foreground mb-3" />
                <p className="text-muted-foreground">
                  Select an item from the list to update storage information
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
