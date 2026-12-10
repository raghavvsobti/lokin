import { decryptFile, encryptFile, fromBase64, newKey, noncePrefixOf, openJson, sealJson, toBase64, zero, CHUNK } from '../crypto';

const bytes = (n: number) => {
  const b = new Uint8Array(n);
  for (let i = 0; i < n; i++) b[i] = (i * 31 + 7) & 255;
  return b;
};

describe('vault crypto', () => {
  const key = newKey();

  it('DRIP-Vault-06 round trips 1 MB', () => {
    const plain = bytes(1024 * 1024);
    expect(decryptFile(encryptFile(plain, key, 'doc-a'), key, 'doc-a')).toEqual(plain);
  });

  it('round trips empty and exact chunk sizes', () => {
    for (const n of [0, 1, CHUNK - 1, CHUNK, CHUNK + 1, CHUNK * 2]) {
      const plain = bytes(n);
      expect(decryptFile(encryptFile(plain, key, 'd'), key, 'd')).toEqual(plain);
    }
  });

  it('DRIP-Vault-07 a flipped byte fails the tag check', () => {
    const file = encryptFile(bytes(CHUNK * 2 + 10), key, 'd');
    file[200] ^= 1;
    expect(() => decryptFile(file, key, 'd')).toThrow('VAULT_CRYPTO_tag');
  });

  it('DRIP-Vault-08 a truncated last chunk throws', () => {
    const file = encryptFile(bytes(CHUNK * 3), key, 'd');
    const chunk = 4 + CHUNK + 16;
    expect(() => decryptFile(file.slice(0, file.length - chunk), key, 'd')).toThrow();
    expect(() => decryptFile(file.slice(0, file.length - 5), key, 'd')).toThrow();
  });

  it('DRIP-Vault-09 swapped chunks throw', () => {
    const plain = bytes(CHUNK * 2 + 5);
    const file = encryptFile(plain, key, 'd');
    const chunk = 4 + CHUNK + 16;
    const a = file.slice(13, 13 + chunk);
    const b = file.slice(13 + chunk, 13 + 2 * chunk);
    const swapped = file.slice();
    swapped.set(b, 13);
    swapped.set(a, 13 + chunk);
    expect(() => decryptFile(swapped, key, 'd')).toThrow();
  });

  it('DRIP-Vault-10 another document id cannot open the file', () => {
    const file = encryptFile(bytes(100), key, 'doc-a');
    expect(() => decryptFile(file, key, 'doc-b')).toThrow('VAULT_CRYPTO_tag');
  });

  it('a wrong key and a bad header throw', () => {
    const file = encryptFile(bytes(100), key, 'd');
    expect(() => decryptFile(file, newKey(), 'd')).toThrow();
    expect(() => decryptFile(new Uint8Array(40), key, 'd')).toThrow('VAULT_CRYPTO_format');
  });

  it('DRIP-Vault-11 nonce prefixes never repeat', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 10000; i++) seen.add(noncePrefixOf(encryptFile(new Uint8Array(1), key, 'd')));
    expect(seen.size).toBe(10000);
  });

  it('DRIP-Vault-12 the same plaintext twice gives different ciphertext', () => {
    const plain = bytes(500);
    expect(encryptFile(plain, key, 'd')).not.toEqual(encryptFile(plain, key, 'd'));
  });

  it('seals and opens JSON, and refuses a wrong key or label', () => {
    const blob = sealJson({ name: 'secret' }, key, 'a');
    expect(openJson(blob, key, 'a')).toEqual({ name: 'secret' });
    expect(() => openJson(blob, newKey(), 'a')).toThrow();
    expect(() => openJson(blob, key, 'b')).toThrow();
    expect(new TextDecoder().decode(blob)).not.toContain('secret');
  });

  it('base64 round trips and zero clears a key', () => {
    for (const n of [0, 1, 2, 3, 4, 100]) expect(fromBase64(toBase64(bytes(n)))).toEqual(bytes(n));
    const k = newKey();
    zero(k);
    expect([...k].every((x) => x === 0)).toBe(true);
  });
});
