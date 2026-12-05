import Link from 'next/link';
import { isStaffDeviceUnlocked } from '@/lib/auth/admin-auth';

interface StaffPortalLinkProps {
  className?: string;
  withSeparator?: boolean;
}

export async function StaffPortalLink({
  className,
  withSeparator = false,
}: StaffPortalLinkProps) {
  const unlocked = await isStaffDeviceUnlocked();
  if (!unlocked) {
    return null;
  }

  return (
    <>
      <Link href="/admin" className={className}>
        Staff Portal
      </Link>
      {withSeparator && <span className="hidden sm:inline opacity-40">•</span>}
    </>
  );
}
