import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable } from 'react-native';

import { Card } from './kit';
import { T } from './text';

/**
 * Bottom sheet frame: a dimmed backdrop (tap to close) and a card with a title.
 * Used by `MonthField` and `ConfirmSheet`.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={onClose} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end', padding: 12 }}>
          <Pressable onPress={() => undefined} accessible={false} style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}>
            <Card padH={20} padV={20} style={{ gap: 16 }}>
              <T size={20} lh={25} w={600} title accessibilityRole="header">{title}</T>
              {children}
            </Card>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
