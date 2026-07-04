import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Initialize Supabase admin client
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
});

export async function GET(request: Request) {
  try {
    // Fetch the latest 50 tech blogs
    const { data, error } = await supabase
      .from('tech_blogs_feed')
      .select('*')
      .order('published_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Error fetching feeds:', error);
      return NextResponse.json({ error: 'Failed to fetch feeds' }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Unexpected error fetching feeds:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
