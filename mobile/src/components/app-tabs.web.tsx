import {
  Tabs,
  TabList,
  TabSlot,
  TabTrigger,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';

/**
 * Web preview only (npx expo start --web), used for quick layout checks.
 * The real app uses native tabs from app-tabs.tsx.
 */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="index" href="/" asChild>
            <TabButton>Today</TabButton>
          </TabTrigger>
          <TabTrigger name="check-in" href="/check-in" asChild>
            <TabButton>Check-in</TabButton>
          </TabTrigger>
          <TabTrigger name="trends" href="/trends" asChild>
            <TabButton>Trends</TabButton>
          </TabTrigger>
          <TabTrigger name="symptoms" href="/symptoms" asChild>
            <TabButton>Symptoms</TabButton>
          </TabTrigger>
          <TabTrigger name="more" href="/more" asChild>
            <TabButton>More</TabButton>
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}

// Tabs finds the triggers among TabList's children, so the wrapper takes them as children.
function TabBar({ children, style, ...props }: TabListProps) {
  return (
    <View {...props} style={styles.bar}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'>;

function TabButton({ children, isFocused, ...props }: TabButtonProps) {
  return (
    <Pressable {...props} style={[styles.tab, isFocused && styles.tabActive]}>
      <AppText variant="small" style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
        {children}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.line,
    paddingVertical: Spacing.two,
  },
  inner: {
    flexDirection: 'row',
    gap: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    justifyContent: 'space-around',
  },
  tab: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
  },
  tabActive: {
    backgroundColor: Colors.accentSoft,
  },
  tabLabel: {
    color: Colors.muted,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: Colors.accent,
  },
});
