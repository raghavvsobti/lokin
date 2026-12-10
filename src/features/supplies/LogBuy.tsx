import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { InputTrail, MoneyTrail, readMoney } from '@/features/care/form';
import { formatMoney, localePrefs } from '@/lib/format';
import { dayKey, useDayKey } from '@/lib/time';
import { Btn, Card, DateField, Sheet, T } from '@/ui';
import { buyIt } from './actions';
import { buysOf } from './logic';
import { useSupplies, type Purchase } from './store';
import { removeFromSupplyBuys } from './undo';

/** The "I bought it" sheet. Pass a `purchase` to edit one buy, with Delete. The price shows last time's as a hint and is never stored unless typed. */
export function LogBuySheet({ open, supplyId, purchase, onClose }: { open: boolean; supplyId: string; purchase?: Purchase; onClose: () => void }) {
  const today = useDayKey();
  const purchases = useSupplies((s) => s.purchases);
  const last = buysOf(purchases, supplyId).find((b) => b.id !== purchase?.id);
  const currency = purchase?.price?.currency ?? last?.price?.currency ?? localePrefs().currency;
  const [date, setDate] = useState<string>(today);
  const [price, setPrice] = useState('');
  const [size, setSize] = useState('');
  const [store, setStore] = useState('');
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!open) return;
    setDate(purchase?.date ?? dayKey());
    setPrice(purchase?.price ? formatMoney(purchase.price) : '');
    setSize(purchase?.size ?? last?.size ?? '');
    setStore(purchase?.store ?? last?.store ?? '');
    setProblem('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, purchase?.id]);

  const save = () => {
    const money = readMoney(price, currency);
    if (date > dayKey()) return setProblem('That date has not happened yet');
    if (money.state === 'bad') return setProblem('That is not an amount');
    const input = { date, price: money.state === 'ok' ? money.money : undefined, size: size.trim() || undefined, store: store.trim() || undefined };
    if (purchase) useSupplies.getState().updatePurchase(purchase.id, input);
    else buyIt(supplyId, input);
    onClose();
  };
  const del = () => {
    if (!purchase) return;
    removeFromSupplyBuys(purchase.id);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={purchase ? 'Edit this buy' : 'Bought it'}>
      <DateField label="Bought on" value={date} onChange={setDate} max={today} />
      <Card padH={16} padV={2}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52 }}>
          <T style={{ flex: 1 }}>Paid</T>
          <View style={{ flex: 1 }}><MoneyTrailHint label="Paid" value={price} onChangeText={setPrice} currency={currency} hint={last?.price ? formatMoney(last.price) : 'Add'} /></View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52 }}><T style={{ flex: 1 }}>Size</T><InputTrail label="Size" value={size} onChangeText={setSize} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52 }}><T style={{ flex: 1 }}>Bought from</T><InputTrail label="Bought from" value={store} onChangeText={setStore} /></View>
      </Card>
      {problem ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
      <Btn label="Save" onPress={save} />
      {purchase ? <Btn label="Delete this buy" kind="s" onPress={del} /> : null}
    </Sheet>
  );
}

function MoneyTrailHint({ label, value, onChangeText, currency, hint }: { label: string; value: string; onChangeText: (s: string) => void; currency: string; hint: string }) {
  return <MoneyTrail label={label} value={value} onChangeText={onChangeText} currency={currency} placeholder={hint} />;
}


