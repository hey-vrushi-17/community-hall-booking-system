/**
 * Trusted server-side bootstrap script for the initial administrator account.
 *
 * Security guarantees:
 * - Never creates a user with a guessed or hardcoded password.
 * - Grants the ADMIN role ONLY to the authenticated/verified Supabase Auth user
 *   whose email exactly matches vrushijain1008@gmail.com.
 * - Idempotent: safe to run more than once.
 * - Uses SUPABASE_SERVICE_ROLE_KEY strictly on the server/CLI and never logs secrets.
 *
 * Usage:
 *   npm run admin:bootstrap
 */

import { createClient } from '@supabase/supabase-js';

const TARGET_ADMIN_EMAIL = 'vrushijain1008@gmail.com';

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server environment.'
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // Paginate auth.users safely to find the exact email match
  let matchedUser = null;
  let page = 1;
  const perPage = 200;

  while (!matchedUser) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) {
      console.error('Failed to query Supabase Auth users:', error.message);
      process.exit(1);
    }
    const users = data?.users || [];
    matchedUser = users.find(
      (u) => (u.email || '').trim().toLowerCase() === TARGET_ADMIN_EMAIL
    );
    if (users.length < perPage) {
      break;
    }
    page += 1;
  }

  if (!matchedUser) {
    console.log(
      `[Bootstrap] Account ${TARGET_ADMIN_EMAIL} was not found in Supabase Auth.\n` +
        'Next steps for the account owner:\n' +
        '  1. Create or invite vrushijain1008@gmail.com in Supabase Dashboard -> Authentication -> Users.\n' +
        '  2. Have the account owner complete email verification and password setup via Supabase Auth.\n' +
        '  3. Re-run: npm run admin:bootstrap'
    );
    process.exit(0);
  }

  if (!matchedUser.email_confirmed_at) {
    console.error(
      `[Bootstrap] Account ${TARGET_ADMIN_EMAIL} exists in Supabase Auth, but email verification is not yet completed.\n` +
        'The account owner must verify their email and complete password setup through Supabase Auth first, then re-run: npm run admin:bootstrap'
    );
    process.exit(1);
  }

  const fullName =
    typeof matchedUser.user_metadata?.full_name === 'string' &&
    matchedUser.user_metadata.full_name.trim()
      ? matchedUser.user_metadata.full_name.trim()
      : 'Primary Facilities Administrator';

  const { error: upsertError } = await supabase.from('profiles').upsert(
    {
      id: matchedUser.id,
      role: 'ADMIN',
      full_name: fullName,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (upsertError) {
    console.error('Failed to update administrator profile:', upsertError.message);
    process.exit(1);
  }

  console.log(
    `[Bootstrap] Verified user ${TARGET_ADMIN_EMAIL} (${matchedUser.id}) has been granted role ADMIN.`
  );
}

main().catch((err) => {
  console.error('Bootstrap error:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
