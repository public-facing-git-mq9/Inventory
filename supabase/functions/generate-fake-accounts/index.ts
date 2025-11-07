import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.80.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface FakeUser {
  email: string
  password: string
  firstName: string
  lastName: string
}

function generateFakeUsers(count: number): FakeUser[] {
  const firstNames = ['Emma', 'Liam', 'Olivia', 'Noah', 'Ava', 'Ethan', 'Sophia', 'Mason', 'Isabella', 'William', 'Mia', 'James', 'Charlotte', 'Benjamin', 'Amelia', 'Lucas', 'Harper', 'Henry', 'Evelyn', 'Alexander', 'Abigail', 'Michael', 'Emily', 'Daniel', 'Elizabeth', 'Jacob', 'Sofia', 'Logan', 'Avery', 'Jackson', 'Ella', 'Levi', 'Scarlett', 'Sebastian', 'Grace', 'Mateo', 'Chloe', 'Jack', 'Victoria', 'Owen', 'Riley', 'Theodore', 'Aria', 'Aiden', 'Lily', 'Samuel', 'Aubrey', 'Joseph', 'Zoey', 'John', 'Penelope', 'David', 'Lillian', 'Wyatt', 'Addison', 'Matthew', 'Layla', 'Luke', 'Natalie', 'Asher', 'Camila', 'Carter', 'Hannah', 'Julian', 'Brooklyn', 'Grayson', 'Zoe']
  
  const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Walker', 'Hall', 'Allen', 'Young', 'King', 'Wright', 'Scott', 'Torres', 'Nguyen', 'Hill', 'Flores', 'Green', 'Adams', 'Nelson', 'Baker', 'Mitchell', 'Perez', 'Roberts', 'Turner', 'Phillips', 'Campbell', 'Parker', 'Evans', 'Edwards', 'Collins', 'Stewart', 'Morris', 'Rogers', 'Reed', 'Cook', 'Morgan', 'Bell', 'Murphy', 'Bailey', 'Rivera', 'Cooper', 'Richardson', 'Cox', 'Howard', 'Ward', 'Peterson', 'Gray', 'Ramirez', 'James', 'Watson']
  
  const users: FakeUser[] = []
  
  for (let i = 0; i < count; i++) {
    const firstName = firstNames[Math.floor(Math.random() * firstNames.length)]
    const lastName = lastNames[Math.floor(Math.random() * lastNames.length)]
    const randomNum = Math.floor(Math.random() * 9999)
    const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randomNum}@fakemail.com`
    const password = `SecurePass${randomNum}!`
    
    users.push({ email, password, firstName, lastName })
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

    const fakeUsers = generateFakeUsers(66)
    const results = []
    
    console.log(`Starting creation of ${fakeUsers.length} fake accounts...`)
    
    for (const user of fakeUsers) {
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
        console.error(`Failed to create user ${user.email}:`, error.message)
        results.push({ email: user.email, success: false, error: error.message })
      } else {
        console.log(`Created user: ${user.email}`)
        results.push({ email: user.email, success: true, id: data.user?.id })
      }
    }
    
    const successCount = results.filter(r => r.success).length
    console.log(`Successfully created ${successCount} out of ${fakeUsers.length} accounts`)

    return new Response(
      JSON.stringify({ 
        message: `Created ${successCount} fake accounts`,
        results 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    )
  } catch (error) {
    console.error('Error in generate-fake-accounts:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    )
  }
})