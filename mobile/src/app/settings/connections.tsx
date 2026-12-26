import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { DeviceList } from '@/features/devices/device-list';

export default function ConnectionsScreen() {
  return (
    <Screen title="Connected devices" underBar>
      <AppText tone="muted">Connect a service once and new days arrive by themselves.</AppText>
      <DeviceList />
    </Screen>
  );
}
