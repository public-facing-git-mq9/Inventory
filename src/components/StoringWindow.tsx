import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { locationSchema } from '@/lib/validation';
import { decryptData, encryptData, retrieveEncryptionKey, retrievePasswordKey } from '@/lib/encryption';
import { Package, Calendar, AlertCircle, Search, X, Trash2 } from 'lucide-react';
import { useFocusTracking } from '@/hooks/useFocusTracking';
import { format } from 'date-fns';
import { getOrCreateUnsortedBatch } from '@/lib/batchManager';

interface InventoryItem {
  id: string;
  encrypted_data: string;
  encryption_iv: string;
  password_iv: string | null;
  encrypted_location: string | null;
  location_iv: string | null;
  location_password_iv: string | null;
  expiry_date: string | null;
  expiry_date_iv: string | null;
  expiry_date_password_iv: string | null;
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
  const [expiryDate, setExpiryDate] = useState('');
  const [stockLevel, setStockLevel] = useState<0 | 1>(1);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<string>('Unsorted');
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  useFocusTracking({ enabled: true });

  useEffect(() => {
    loadItems();
  }, [userId]);

  const loadItems = async () => {
    try {
      const encryptionKey = await retrieveEncryptionKey(userId);
      const passwordKey = await retrievePasswordKey(userId);
      
      if (!encryptionKey) {
        throw new Error('Encryption key not found');
      }

      const { id: batchId } = getOrCreateUnsortedBatch();

      const { data, error } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('batch_id', batchId)
        .eq('obtained', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (!data || data.length === 0) {
        setItems([]);
        setLoading(false);
        return;
      }

      const decryptedItems = [];
      const failedItemIds = [];

      for (let i = 0; i < data.length; i++) {
        const item = data[i];
        try {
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
              // Continue without location
            }
          }

          // Try to decrypt expiry date - dates before 1990 are fake (no expiry)
          let validExpiryDate = null;
          if (item.expiry_date && item.expiry_date_iv) {
            try {
              const decryptedExpiry = await decryptData(
                item.expiry_date,
                item.expiry_date_iv,
                encryptionKey,
                passwordKey || undefined,
                item.expiry_date_password_iv || undefined
              );
              // Check if date is valid and after 1990 (fake dates are 1980-1990)
              const expiryDate = new Date(decryptedExpiry);
              if (!isNaN(expiryDate.getTime()) && expiryDate.getFullYear() >= 1990) {
                validExpiryDate = decryptedExpiry;
              }
            } catch (expiryError) {
              // Ignore - decryption failure means no expiry
            }
          }

          decryptedItems.push({
            ...item,
            itemName: parsed.itemName,
            amount: parsed.amount,
            category: parsed.category,
            location,
            expiry_date: validExpiryDate,
          });
        } catch (decryptError: any) {
          failedItemIds.push(item.id);
        }
      }

      if (failedItemIds.length > 0) {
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

      // Encrypt expiry date (use fake date from 1980-1990 if no date provided)
      const expiryToEncrypt = expiryDate && expiryDate.trim() !== '' ? expiryDate : '1985-01-01';
      const { encrypted: encryptedExpiry, iv: expiryIv, passwordIv: expiryPasswordIv } = await encryptData(
        expiryToEncrypt,
        encryptionKey,
        passwordKey || undefined
      );

      const { error } = await supabase
        .from('inventory_items')
        .update({
          encrypted_location: encrypted,
          location_iv: iv,
          location_password_iv: passwordIv || null,
          expiry_date: encryptedExpiry,
          expiry_date_iv: expiryIv,
          expiry_date_password_iv: expiryPasswordIv || null,
          stock_level: stockLevel,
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

  const deleteItem = async () => {
    if (!selectedItem) return;

    setDeleting(true);

    try {
      const { error } = await supabase
        .from('inventory_items')
        .delete()
        .eq('id', selectedItem.id);

      if (error) throw error;

      toast({
        title: 'Deleted',
        description: 'Item removed from storage',
      });

      setSelectedItem(null);
      loadItems();
    } catch (error: any) {
      toast({
        title: 'Delete Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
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

  // Get expiry gradient class
  const getExpiryGradient = (expiryDate: string | null) => {
    if (!expiryDate) return '';
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    expiry.setHours(0, 0, 0, 0);
    
    // Check if date is more than 3 months old (fake date indicator)
    const threeMonthsAgo = new Date(today);
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    
    if (expiry < threeMonthsAgo) return ''; // No gradient for fake dates
    
    const daysUntilExpiry = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    // Expired
    if (daysUntilExpiry < 0) {
      return 'bg-gradient-to-t from-red-500/30 to-transparent';
    }
    
    // Near expiry (3 days or less)
    if (daysUntilExpiry <= 3) {
      return 'bg-gradient-to-t from-yellow-500/30 to-transparent';
    }
    
    return '';
  };

  // Check if expiry date should be displayed (not a fake date)
  const shouldDisplayExpiry = (expiryDate: string | null) => {
    if (!expiryDate) return false;
    
    const today = new Date();
    const expiry = new Date(expiryDate);
    const threeMonthsAgo = new Date(today);
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    
    return expiry >= threeMonthsAgo; // Only display if within last 3 months or future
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
  let filteredItems = selectedLocation === 'Unsorted' 
    ? unsortedItems 
    : sortedByLocation[selectedLocation] || [];

  // Auto-select: if no unsorted items, show all
  if (selectedLocation === 'Unsorted' && unsortedItems.length === 0) {
    filteredItems = items;
  }

  // Apply search filter
  const displayItems = searchQuery.trim() === ''
    ? filteredItems
    : filteredItems.filter((item) => {
        const query = searchQuery.toLowerCase();
        return (
          item.itemName.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          item.amount.toLowerCase().includes(query) ||
          (item.location && item.location.toLowerCase().includes(query))
        );
      });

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
            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, category, amount, or location..."
                className="pl-10 pr-10"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Results count */}
            {searchQuery && (
              <p className="text-sm text-muted-foreground">
                Showing {displayItems.length} of {filteredItems.length} items
              </p>
            )}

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
                  {searchQuery ? 'No items found matching your search.' : 'No items in this location.'}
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
                    } ${getExpiryGradient(item.expiry_date)} relative overflow-hidden`}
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
                    {shouldDisplayExpiry(item.expiry_date) && (
                      <p className="text-xs text-warning flex items-center gap-1 mt-1">
                        <Calendar className="h-3 w-3" />
                        Expires: {format(new Date(item.expiry_date!), 'MMM dd, yyyy')}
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

                <div className="space-y-2">
                  <Label htmlFor="expiryDate">Expiry Date (optional)</Label>
                  <Input
                    id="expiryDate"
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    data-field-name="expiry_date"
                  />
                  <p className="text-xs text-muted-foreground">Leave empty if no expiration</p>
                </div>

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

                <div className="flex gap-2">
                  <Button onClick={updateItem} disabled={updating || deleting} className="flex-1">
                    {updating ? 'Updating...' : 'Update Storage Info'}
                  </Button>
                  <Button 
                    onClick={deleteItem} 
                    disabled={updating || deleting} 
                    variant="destructive"
                    className="flex items-center gap-2"
                  >
                    <Trash2 className="h-4 w-4" />
                    {deleting ? 'Deleting...' : 'Delete'}
                  </Button>
                </div>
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
