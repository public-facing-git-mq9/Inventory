import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.80.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Realistic inventory items
const inventoryData = [
  { itemName: 'Organic Tomatoes', amount: '2kg', category: 'Produce' },
  { itemName: 'Fresh Spinach', amount: '500g', category: 'Produce' },
  { itemName: 'Red Bell Peppers', amount: '4 pieces', category: 'Produce' },
  { itemName: 'Chicken Breast', amount: '1kg', category: 'Meat' },
  { itemName: 'Ground Beef', amount: '750g', category: 'Meat' },
  { itemName: 'Salmon Fillets', amount: '500g', category: 'Meat' },
  { itemName: 'Tomato Sauce', amount: '680g jar', category: 'Canned/Jarred' },
  { itemName: 'Black Beans', amount: '3 cans', category: 'Canned/Jarred' },
  { itemName: 'Chickpeas', amount: '2 cans', category: 'Canned/Jarred' },
  { itemName: 'Spaghetti', amount: '500g box', category: 'Pasta/Sauce' },
  { itemName: 'Penne Pasta', amount: '1kg', category: 'Pasta/Sauce' },
  { itemName: 'Marinara Sauce', amount: '750ml jar', category: 'Pasta/Sauce' },
  { itemName: 'Soy Sauce', amount: '250ml', category: 'International' },
  { itemName: 'Coconut Milk', amount: '400ml can', category: 'International' },
  { itemName: 'Basmati Rice', amount: '2kg bag', category: 'International' },
  { itemName: 'All-Purpose Flour', amount: '1kg', category: 'Dry Goods' },
  { itemName: 'Brown Sugar', amount: '500g', category: 'Dry Goods' },
  { itemName: 'Rolled Oats', amount: '1kg', category: 'Dry Goods' },
  { itemName: 'Potato Chips', amount: '200g bag', category: 'Snacks' },
  { itemName: 'Granola Bars', amount: '10 pack', category: 'Snacks' },
  { itemName: 'Mixed Nuts', amount: '300g', category: 'Snacks' },
  { itemName: 'Frozen Peas', amount: '1kg bag', category: 'Frozen' },
  { itemName: 'Ice Cream', amount: '2L tub', category: 'Frozen' },
  { itemName: 'Frozen Pizza', amount: '2 pieces', category: 'Frozen' },
  { itemName: 'Whole Milk', amount: '2L carton', category: 'Dairy/Eggs' },
  { itemName: 'Greek Yogurt', amount: '500g', category: 'Dairy/Eggs' },
  { itemName: 'Large Eggs', amount: '12 pack', category: 'Dairy/Eggs' },
  { itemName: 'Sourdough Bread', amount: '1 loaf', category: 'Bakery' },
  { itemName: 'Croissants', amount: '6 pack', category: 'Bakery' },
  { itemName: 'Bagels', amount: '4 pieces', category: 'Bakery' },
  { itemName: 'Dish Soap', amount: '500ml', category: 'Cleaning' },
  { itemName: 'Paper Towels', amount: '6 rolls', category: 'Cleaning' },
  { itemName: 'All-Purpose Cleaner', amount: '750ml spray', category: 'Cleaning' },
  { itemName: 'Avocados', amount: '3 pieces', category: 'Produce' },
  { itemName: 'Bananas', amount: '1 bunch', category: 'Produce' },
  { itemName: 'Carrots', amount: '1kg', category: 'Produce' },
  { itemName: 'Pork Chops', amount: '800g', category: 'Meat' },
  { itemName: 'Turkey Slices', amount: '300g', category: 'Meat' },
  { itemName: 'Tuna Cans', amount: '4 pack', category: 'Canned/Jarred' },
  { itemName: 'Corn Kernels', amount: '2 cans', category: 'Canned/Jarred' },
  { itemName: 'Linguine', amount: '500g', category: 'Pasta/Sauce' },
  { itemName: 'Pesto Sauce', amount: '200g jar', category: 'Pasta/Sauce' },
  { itemName: 'Curry Paste', amount: '400g', category: 'International' },
  { itemName: 'Rice Noodles', amount: '500g', category: 'International' },
  { itemName: 'Quinoa', amount: '500g', category: 'Dry Goods' },
  { itemName: 'Honey', amount: '500ml jar', category: 'Dry Goods' },
  { itemName: 'Popcorn', amount: '300g', category: 'Snacks' },
  { itemName: 'Dark Chocolate', amount: '200g bar', category: 'Snacks' },
  { itemName: 'Frozen Berries', amount: '500g', category: 'Frozen' },
  { itemName: 'Frozen Fries', amount: '1kg', category: 'Frozen' },
  { itemName: 'Cheddar Cheese', amount: '400g block', category: 'Dairy/Eggs' },
  { itemName: 'Butter', amount: '250g', category: 'Dairy/Eggs' },
  { itemName: 'Muffins', amount: '6 pack', category: 'Bakery' },
  { itemName: 'Whole Wheat Bread', amount: '1 loaf', category: 'Bakery' },
  { itemName: 'Laundry Detergent', amount: '1L', category: 'Cleaning' },
  { itemName: 'Bleach', amount: '1L', category: 'Cleaning' },
  { itemName: 'Broccoli', amount: '500g', category: 'Produce' },
  { itemName: 'Lettuce', amount: '1 head', category: 'Produce' },
  { itemName: 'Beef Steaks', amount: '600g', category: 'Meat' },
  { itemName: 'Ham Slices', amount: '300g', category: 'Meat' },
  { itemName: 'Kidney Beans', amount: '2 cans', category: 'Canned/Jarred' },
  { itemName: 'Diced Tomatoes', amount: '3 cans', category: 'Canned/Jarred' },
  { itemName: 'Fettuccine', amount: '500g', category: 'Pasta/Sauce' },
  { itemName: 'Alfredo Sauce', amount: '400ml jar', category: 'Pasta/Sauce' },
  { itemName: 'Fish Sauce', amount: '200ml', category: 'International' },
  { itemName: 'Sesame Oil', amount: '250ml', category: 'International' },
]

async function encryptData(data: string): Promise<{ encrypted: string; iv: string }> {
  const encoder = new TextEncoder()
  const dataBuffer = encoder.encode(data)
  
  // Generate a simple encryption key (in production, this should come from the user's session)
  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt']
  )
  
  const iv = crypto.getRandomValues(new Uint8Array(12))
  
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    dataBuffer
  )
  
  const encryptedArray = new Uint8Array(encryptedBuffer)
  const encrypted = btoa(String.fromCharCode(...encryptedArray))
  const ivBase64 = btoa(String.fromCharCode(...iv))
  
  return { encrypted, iv: ivBase64 }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('No authorization header')
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    )

    // Get current user
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) {
      throw new Error('Not authenticated')
    }

    console.log(`Seeding inventory for user: ${user.id}`)

    // Helper function to obfuscate user ID
    function obfuscateUserId(userId: string, createdAt: string, updatedAt: string): string {
      const createdTime = new Date(createdAt).getTime()
      const updatedTime = new Date(updatedAt).getTime()
      const seed = createdTime ^ updatedTime
      
      let obfuscated = ''
      for (let i = 0; i < userId.length; i++) {
        const char = userId.charCodeAt(i)
        const offset = (seed >> (i % 16)) & 0xFF
        obfuscated += String.fromCharCode(char ^ offset)
      }
      
      return btoa(obfuscated)
    }

    let successCount = 0
    
    // Insert items one by one to get timestamps
    for (const item of inventoryData) {
      const dataToEncrypt = JSON.stringify({
        itemName: item.itemName,
        amount: item.amount,
        category: item.category,
      })

      const { encrypted, iv } = await encryptData(dataToEncrypt)
      
      // Randomly decide if item is obtained (about 40% chance)
      const obtained = Math.random() < 0.4

      // Insert the item first
      const { data: insertedItem, error: insertError } = await supabaseClient
        .from('inventory_items')
        .insert({
          encrypted_data: encrypted,
          encryption_iv: iv,
          password_iv: null,
          obtained: obtained,
          crossed_out: obtained,
          batch_id: obtained ? 'unsorted' : 'uncaptured',
        })
        .select('id, created_at, updated_at')
        .single()

      if (insertError) {
        console.error('Insert error:', insertError)
        continue // Skip this item but continue with others
      }

      if (!insertedItem) {
        console.error('No item returned from insert')
        continue
      }

      // Update with obfuscated owner
      const obfuscatedOwner = obfuscateUserId(user.id, insertedItem.created_at, insertedItem.updated_at)
      
      const { error: updateError } = await supabaseClient
        .from('inventory_items')
        .update({ obfuscated_owner: obfuscatedOwner })
        .eq('id', insertedItem.id)

      if (updateError) {
        console.error('Update error:', updateError)
        continue
      }

      successCount++
    }

    if (successCount === 0) {
      throw new Error('Failed to seed any items')
    }

    console.log(`Successfully seeded ${successCount} items`)

    return new Response(
      JSON.stringify({ 
        message: `Successfully seeded ${successCount} of ${inventoryData.length} inventory items`,
        successCount: successCount,
        totalAttempted: inventoryData.length
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    )
  } catch (error) {
    console.error('Error in seed-inventory:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    )
  }
})