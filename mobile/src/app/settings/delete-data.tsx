import { useState } from 'react';
import { Keyboard } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { forgetCalendar } from '@/features/calendar/sync';
import { deleteWithCheckIns } from '@/features/check-in/outbox-provider';
import { plansOnPhone } from '@/features/events/plans-on-phone';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { forgetAnswers } from '@/lib/use-cached';

const DELETE_TIMEOUT_MS = 60_000;

export default function DeleteDataScreen() {
  const userId = authClient.useSession().data?.user.id;
  const [confirmation, setConfirmation] = useState('');
  const [done, setDone] = useState(false);
  const { busy, notice, run } = useChange();

  const remove = async () => {
    Keyboard.dismiss();
    const deleted = await run(async () => {
      if (confirmation.trim() !== 'DELETE') return { ok: false, text: 'Type DELETE in capitals to confirm.' };
      const { message } = await deleteWithCheckIns(() =>
        api<{ message: string }>('/api/records', {
          method: 'DELETE',
          body: { confirm: 'DELETE' },
          timeoutMs: DELETE_TIMEOUT_MS,
        })
      );
      return message;
    });
    if (!deleted) return;
    forgetAnswers();
    if (userId) {
      plansOnPhone.write(userId, null);
      await forgetCalendar(userId).catch(() => {});
    }
    setDone(true);
  };

  if (done)
    return (
      <Screen title="Data deleted" underBar>
        <Card>
          <NoticeText notice={notice} />
          <AppText tone="muted">To bring days in again, connect Apple Health on the More tab.</AppText>
        </Card>
      </Screen>
    );
  return (
    <Screen title="Delete all data" underBar>
      <AppText>
        This permanently removes every saved day, activity, import, reading, check-in, planned workout and event plan, your About you
        answers, your notes for a coach or doctor and your usage counts. It also stops Apple Health sync, lets go of your calendar and disconnects Oura and Garmin, so they don&apos;t bring
        days back. It can&apos;t be undone.
      </AppText>
      <AppText tone="muted">
        Your account, sign-in methods and check-in questions stay. Nothing in Apple Health changes, and backups are
        gone after 14 days.
      </AppText>
      <Card>
        <TextField
          label="Type DELETE to confirm"
          value={confirmation}
          onChangeText={setConfirmation}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="done"
        />
        <NoticeText notice={notice} />
        <Button
          variant="danger"
          label={busy ? 'Deleting…' : 'Delete all my data'}
          disabled={busy}
          onPress={() => void remove()}
        />
      </Card>
    </Screen>
  );
}
