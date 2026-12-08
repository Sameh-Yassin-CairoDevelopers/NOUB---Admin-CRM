import fs from 'node:fs';
import path from 'node:path';

function run() {
  const targetDir = path.resolve(process.cwd(), 'public/assets');
  fs.mkdirSync(targetDir, { recursive: true });
  const targetFile = path.join(targetDir, 'noub_crm_initial_seed.json');

  const sqlSrcPath = path.resolve(process.cwd(), 'database/clean_noub_crm_supabase.sql');
  const sqlTargetPath = path.join(targetDir, 'clean_noub_crm_supabase.sql');
  if (fs.existsSync(sqlSrcPath)) {
    fs.copyFileSync(sqlSrcPath, sqlTargetPath);
  }

  const storePath = path.resolve(process.cwd(), 'database/runtime/crm_store.json');
  if (!fs.existsSync(storePath)) {
    if (fs.existsSync(targetFile)) {
      console.log('crm_store.json not found; preserving existing noub_crm_initial_seed.json.');
      return;
    }
    console.warn('crm_store.json not found and no fallback seed present.');
    return;
  }

  const raw = JSON.parse(fs.readFileSync(storePath, 'utf8'));

  const sanitizedUsers = (raw.users || []).map((u: any) => {
    const { passwordHash, passwordSalt, ...rest } = u;
    return {
      ...rest,
      password: '',
    };
  });

  const clientSeed = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    companySettings: raw.companySettings || {},
    users: sanitizedUsers,
    taskAssignments: raw.taskAssignments || [],
    companyApprovedRecords: raw.companyApprovedRecords || [],
    tables: raw.tables || {},
  };

  const serialized = JSON.stringify(clientSeed).replace(/"\/assets\//g, '"./assets/');
  fs.writeFileSync(targetFile, serialized, 'utf8');

  console.log(`Successfully exported sanitized client seed to ${targetFile}`);
  console.log(`Users: ${clientSeed.users.length}`);
  console.log(`Tasks: ${clientSeed.taskAssignments.length}`);
  console.log(`Approved Records: ${clientSeed.companyApprovedRecords.length}`);
  console.log(`Tables: ${Object.keys(clientSeed.tables).length}`);
}

run();
