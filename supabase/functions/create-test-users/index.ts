import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.80.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Generate 66 realistic test users
function generateTestUsers(count: number) {
  const firstNames = ['Emma', 'Liam', 'Olivia', 'Noah', 'Ava', 'Ethan', 'Sophia', 'Mason', 'Isabella', 'William', 'Mia', 'James', 'Charlotte', 'Benjamin', 'Amelia', 'Lucas', 'Harper', 'Henry', 'Evelyn', 'Alexander']
  const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore']
  
  const users = []
  for (let i = 1; i <= count; i++) {
    const firstName = firstNames[Math.floor(Math.random() * firstNames.length)]
    const lastName = lastNames[Math.floor(Math.random() * lastNames.length)]
    const randomNum = 1000 + i
    
    users.push({
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randomNum}@testinventory.com`,
      password: `TestPass${randomNum}!`,
      firstName,
      lastName
    })
  }
  return users
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    const testUsers = generateTestUsers(66)
    const results = []
    
    console.log(`Creating ${testUsers.length} test user accounts...`)
    
    for (const user of testUsers) {
      const { data, error } = await supabaseClient.auth.admin.createUser({
        email: user.email,
        password: user.password,
        email_confirm: true,
        user_metadata: {
          first_name: user.firstName,
          last_name: user.lastName
        }
      })
      
      if (error) {
        console.error(`Failed to create ${user.email}:`, error.message)
        results.push({ email: user.email, success: false, error: error.message })
      } else {
        console.log(`Created user: ${user.email}`)
        results.push({ 
          email: user.email, 
          password: user.password,
          success: true, 
          id: data.user?.id 
        })
      }
    }
    
    const successCount = results.filter(r => r.success).length
    console.log(`Successfully created ${successCount} out of ${testUsers.length} test accounts`)

    return new Response(
      JSON.stringify({ 
        message: `Created ${successCount} test user accounts`,
        users: results.filter(r => r.success),
        total: successCount
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    )
  } catch (error) {
    console.error('Error creating test users:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    )
  }
})