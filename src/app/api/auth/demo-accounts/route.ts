import { demoAccounts, demoPassword } from '@/server/auth';
import { json } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Demo sign-ins shown on the login page (switch off with SHOW_DEMO_ACCOUNTS=false). */
export async function GET() {
  if (process.env.SHOW_DEMO_ACCOUNTS === 'false') return json({ accounts: [] });
  return json({ accounts: demoAccounts(), password: demoPassword() });
}
