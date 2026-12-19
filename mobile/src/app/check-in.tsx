import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Screen } from '@/components/screen';
import { webUrl } from '@/lib/config';

export default function CheckInScreen() {
  return (
    <Screen title="Check-in" subtitle="How you feel today">
      <Card>
        <AppText variant="heading">Your check-in fields will live here</AppText>
        <AppText tone="muted">
          The same fields, presets and questions as the web version: energy, your POTS set if you use
          it, and notes. Until then, the journal on the web has everything.
        </AppText>
        <Button
          variant="secondary"
          label="Check in on the web"
          onPress={() => openWebPage(webUrl('/home/journal'))}
        />
      </Card>
    </Screen>
  );
}
