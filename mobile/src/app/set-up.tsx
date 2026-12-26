import { useRouter } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { DeviceList } from '@/features/devices/device-list';

/** The last step of a new account. Today opens it once, while there's no data and nothing connected. */
export default function SetUpScreen() {
  const router = useRouter();
  return (
    <Screen title="Connect your devices" subtitle="Setting up" underBar>
      <AppText tone="muted">
        Bring in your sleep, activity and heart readings, so you can see them next to how you feel. Connect any you
        use, or none. You can change this any time under More, then Connected devices.
      </AppText>
      <DeviceList />
      <Button label="Continue to Today" onPress={() => router.back()} />
    </Screen>
  );
}
