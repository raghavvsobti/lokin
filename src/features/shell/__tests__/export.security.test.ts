import { registry } from '@/lib/registry';
import { buildExport, exportName } from '../export';

const mockRegistry = { list: jest.spyOn(registry, 'list'), snapshotAll: jest.spyOn(registry, 'snapshotAll') } as unknown as { list: jest.Mock; snapshotAll: jest.Mock };
afterAll(() => jest.restoreAllMocks());

describe('export security', () => {
  beforeEach(() => {
    mockRegistry.list.mockReturnValue([{ name: 'vault', version: 4 }, { name: 'notes', version: 3 }]);
    mockRegistry.snapshotAll.mockReturnValue({
      vault: {
        docs: [{ id: 'd1', type: 'ID', blob: { path: 'media/vault/d1.lkv', bytes: 9 }, name: 'Passport', plain: { name: 'Passport', number: 'X123' } }],
        settings: { autoLock: '1m' },
      },
      notes: { notes: [{ id: 'n1', locked: true }] },
    });
  });

  it('SEC-Export-01 a vault entry never carries a legacy plain copy or a document name', () => {
    const text = JSON.stringify(buildExport(1));
    expect(text).not.toContain('X123');
    expect(text).not.toContain('Passport');
    const d = (buildExport(1).data.vault as { docs: Record<string, unknown>[] }).docs[0];
    expect(d).toMatchObject({ id: 'd1', type: 'ID' });
  });

  it('SEC-Export-02 other stores pass through untouched and the file name has no personal data', () => {
    expect((buildExport(1).data.notes as { notes: unknown[] }).notes).toHaveLength(1);
    expect(exportName(Date.UTC(2026, 11, 10, 12))).toMatch(/^betterish-export-\d{4}-\d{2}-\d{2}\.json$/);
  });

  it('SEC-Export-03 building the export does not change the live store snapshot', () => {
    const snap = mockRegistry.snapshotAll();
    buildExport(1);
    expect(snap.vault.docs[0].plain).toBeDefined();
  });
});
