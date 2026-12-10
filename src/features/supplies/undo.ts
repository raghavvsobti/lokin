import { toast } from '@/ui';
import { useSupplies } from './store';

/** Delete one buy and offer Undo for six seconds. */
export function removeFromSupplyBuys(purchaseId: string): void {
  const { removePurchase, restorePurchase } = useSupplies.getState();
  removePurchase(purchaseId);
  toast('Buy deleted', { ms: 6000, action: { label: 'Undo', onPress: () => restorePurchase(purchaseId) } });
}
