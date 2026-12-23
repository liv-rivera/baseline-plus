import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { AddQuestion } from '@/features/choose-questions/add-question';
import { HiddenQuestions, ShownQuestions } from '@/features/choose-questions/question-list';
import { StarterSets } from '@/features/choose-questions/starter-sets';
import { useQuestions } from '@/features/choose-questions/use-questions';

/** Good news goes away on its own. A problem stays until the next change. */
const NOTICE_MS = 5000;

export default function CheckInQuestionsScreen() {
  const { questions, busy, notice, editor } = useQuestions();
  // Room for the message, so it never covers the last thing on the screen.
  const [noticeHeight, setNoticeHeight] = useState(0);
  useEffect(() => {
    if (!notice?.ok) return;
    const timer = setTimeout(() => editor.dismiss(notice), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, editor]);
  if (!questions)
    return (
      <Screen title="Check-in questions" underBar>
        <Loading error={notice?.text ?? null} onRetry={() => void editor.load()} />
      </Screen>
    );
  return (
    <View style={styles.page}>
      <Screen title="Check-in questions" underBar>
        <AppText tone="muted">
          Pick what you want to be asked. Changes show on the website too, and hiding a question keeps its
          answers. To delete one for good, hide it first.
        </AppText>
        <ShownQuestions
          fields={questions.fields}
          busy={busy}
          editor={editor}
          faces={questions.faces}
          limits={questions.limits}
        />
        <AddQuestion limits={questions.limits} busy={busy} onAdd={editor.add} />
        <StarterSets sets={questions.starterSets} busy={busy} onAdd={editor.addSet} />
        <HiddenQuestions fields={questions.hidden} busy={busy} editor={editor} />
        <View style={{ height: notice ? noticeHeight : 0 }} />
      </Screen>
      {notice ? (
        <View
          pointerEvents="none"
          onLayout={(event) => setNoticeHeight(event.nativeEvent.layout.height)}
          style={[styles.notice, notice.ok ? styles.ok : styles.problem]}>
          <AppText
            variant="label"
            tone={notice.ok ? 'accent' : 'warn'}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite">
            {notice.text}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  notice: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    bottom: Spacing.five,
    padding: Spacing.three,
    borderRadius: Radius.small,
  },
  ok: {
    backgroundColor: Colors.accentSoft,
  },
  problem: {
    backgroundColor: Colors.warnSoft,
  },
});
