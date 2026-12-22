import AppTabs from '@/components/app-tabs';
import { HealthProvider } from '@/features/health/health-provider';
import { authClient } from '@/lib/auth';

export default function TabsLayout() {
  const { data: session } = authClient.useSession();
  // Logging out leaves these screens a moment later than it clears the session.
  const userId = session?.user.id;
  if (!userId) return null;
  return (
    <HealthProvider key={userId} userId={userId}>
      <AppTabs />
    </HealthProvider>
  );
}
