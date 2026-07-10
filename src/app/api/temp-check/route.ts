import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';



export async function GET(request: Request) {
  // Simple check to prevent unauthorized public access just in case
  const url = new URL(request.url);
  if (url.searchParams.get('secret') !== 'temp123') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  const { data: jobs } = await supabase.from('sync_jobs').select('*').order('id', { ascending: false }).limit(30);
  const { data: summaries } = await supabase.from('weekly_transcript_summaries').select('id, page_title, status').order('created_at', { ascending: false }).limit(30);
  
  return NextResponse.json({ 
    jobs: jobs?.map(j => ({ id: j.id, title: j.page_title, status: j.status })), 
    summariesCount: summaries?.length, 
    summaries 
  });
}
