/** The vault as builds before the encrypted vault saved it (store version 2). Only migrations read this. */
export type LegacyDoc = {
  id: string;
  name: string;
  type: 'ID' | 'Ticket' | 'Insurance' | 'Bill';
  expires?: string;
  remindMonths: number;
  file?: { uri: string; name: string; mime?: string };
  car?: boolean;
  route?: { from: string; to: string };
  notifId?: string | null;
  addedAt: string;
};

export type LegacyVault = { docs: LegacyDoc[]; lastBackup: string };

/** The v1 sample documents, so migration 2 can drop the ones the user never changed. */
export const legacySeed = (): LegacyVault => ({
  docs: [
    { id: 'ticket', name: 'Flight DEL to BOM', type: 'Ticket', expires: '2026-12-14T07:20:00', remindMonths: 1, route: { from: 'DEL', to: 'BOM' }, addedAt: '2026-11-20T10:00:00.000Z' },
    { id: 'puc', name: 'Car PUC', type: 'Bill', expires: '2026-12-26T00:00:00', remindMonths: 1, car: true, addedAt: '2026-06-26T10:00:00.000Z' },
    { id: 'passport', name: 'Passport', type: 'ID', expires: '2031-03-15T00:00:00', remindMonths: 6, addedAt: '2021-03-15T10:00:00.000Z' },
    { id: 'dl', name: 'Driving licence', type: 'ID', expires: '2034-08-02T00:00:00', remindMonths: 6, addedAt: '2014-08-02T10:00:00.000Z' },
    { id: 'health', name: 'Health insurance', type: 'Insurance', expires: '2027-03-31T00:00:00', remindMonths: 1, addedAt: '2026-04-01T10:00:00.000Z' },
  ],
  lastBackup: '2026-12-02T10:00:00.000Z',
});
