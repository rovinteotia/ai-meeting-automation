import fs from 'fs';
import path from 'path';

const files = [
  'src/app/(protected)/development-plan/page.tsx',
  'src/app/api/chat/analyze/route.ts',
  'src/app/api/chat/history/route.ts',
  'src/app/api/courses/save/route.ts',
  'src/features/auth/server/cron-sync-users.ts',
  'src/features/meetings/server/weekly-item-fanout.ts',
  'src/features/onedrive/actions/onedrive-meeting-sync.action.ts',
  'src/features/onedrive/server/onedrive-sync-store.ts',
  'src/features/projects/server/data/store.ts'
];

for (const file of files) {
  const filePath = path.join(process.cwd(), file);
  if (!fs.existsSync(filePath)) continue;

  let content = fs.readFileSync(filePath, 'utf8');

  // Remove the imports
  content = content.replace(/import { createServerSupabaseClient } from "@\/lib\/supabase\/server";\n?/g, '');
  content = content.replace(/import { getSupabaseAdmin } from "@\/server\/clients\/supabase-admin";\n?/g, '');

  // Comment out usage blocks
  content = content.replace(/const supabase = createServerSupabaseClient\(\);/g, '/* supabase disabled */');
  content = content.replace(/const supabase = getSupabaseAdmin\(\);/g, '/* supabase disabled */');
  
  // Also comment out supabase usages. This is a bit hacky but will get rid of most errors
  content = content.replace(/await supabase\.from/g, '// await supabase.from');
  content = content.replace(/supabase\.from/g, '// supabase.from');

  fs.writeFileSync(filePath, content);
  console.log(`Cleaned up ${file}`);
}
