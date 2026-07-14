import fs from 'fs';
import path from 'path';

const files = [
  'src/app/(protected)/development-plan/page.tsx',
  'src/app/api/chat/analyze/route.ts',
  'src/app/api/chat/history/route.ts',
  'src/app/api/courses/save/route.ts',
  'src/features/auth/server/cron-sync-users.ts',
  'src/features/onedrive/actions/onedrive-meeting-sync.action.ts',
  'src/features/onedrive/server/onedrive-sync-store.ts'
];

const mock = `const supabase: any = {
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }), order: () => ({ limit: () => ({}) }) }), in: () => ({}) }),
    upsert: () => ({ data: null, error: null }),
    delete: () => ({ eq: () => ({ data: null, error: null }) }),
    insert: () => ({ data: null, error: null }),
    update: () => ({ eq: () => ({ data: null, error: null }) })
  })
};`;

for (const file of files) {
  const filePath = path.join(process.cwd(), file);
  if (!fs.existsSync(filePath)) continue;

  let content = fs.readFileSync(filePath, 'utf8');
  content = content.replace(/\/\* supabase disabled \*\//g, mock);
  fs.writeFileSync(filePath, content);
  console.log(`Patched ${file}`);
}
