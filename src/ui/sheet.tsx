import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { keyboardBehavior } from './keyboard';

import { Card } from './kit';
import { T } from './text';

/**
 * Bottom sheet frame: a dimmed backdrop (tap to close) and a card with a title.
 * Used by `MonthField` and `ConfirmSheet`.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={keyboardBehavior()} style={{ flex: 1 }}>
        <Pressable onPress={onClose} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end', padding: 12, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }}>
          <Pressable onPress={() => undefined} accessible={false} style={{ width: '100%', maxWidth: 480, maxHeight: '100%', alignSelf: 'center' }}>
            <Card padH={20} padV={20} style={{ gap: 16, flexShrink: 1 }}>
              <T size={20} lh={25} w={600} title accessibilityRole="header">{title}</T>
              <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {children}
              </ScrollView>
            </Card>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
