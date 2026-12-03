const keyInput = document.querySelector('#sync-key');
const syncStatus = document.querySelector('#sync-status');
const generate = document.querySelector('#generate-key');
const backup = document.querySelector('#backup');
const restore = document.querySelector('#restore');
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const bytes = value => Uint8Array.from(value.match(/../g), pair => parseInt(pair, 16));

generate.onclick = () => {
  keyInput.type = 'text';
  keyInput.value = hex(crypto.getRandomValues(new Uint8Array(32)));
  keyInput.select();
  syncStatus.textContent = 'Save this key before you back up. It is required to restore your data.';
};
keyInput.onblur = () => { keyInput.type = 'password'; };

async function sync(upload) {
  const recoveryKey = keyInput.value.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(recoveryKey)) {
    syncStatus.textContent = 'Generate or enter a 64-character recovery key.';
    return;
  }
  for (const control of [generate, backup, restore, keyInput]) control.disabled = true;
  syncStatus.textContent = upload ? 'Backing up…' : 'Restoring…';
  try {
    const authorization = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode('healthtracker:read:' + recoveryKey))));
    const key = await crypto.subtle.importKey('raw', bytes(recoveryKey), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const headers = { Authorization: 'Bearer ' + authorization };
    const response = await fetch('/api/sync', { headers, cache: 'no-store' });
    let remote = {};
    const etag = response.headers.get('X-Backup-Version');
    if (response.ok) {
      const { iv, ciphertext } = await response.json();
      const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, key, bytes(ciphertext));
      remote = JSON.parse(decoder.decode(plaintext));
    } else if (response.status !== 404) {
      throw new Error('Sync storage is temporarily unavailable.');
    }
    if (!upload && response.status === 404) throw new Error('No backup exists for this recovery key.');
    if (upload) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify({ ...remote, ...entries })));
      const result = await fetch('/api/sync', {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json', ...(etag ? { 'X-Backup-Version': etag } : {}) },
        body: JSON.stringify({ iv: hex(iv), ciphertext: hex(new Uint8Array(ciphertext)) })
      });
      if (result.status === 409) throw new Error('Another device changed the backup. Try again.');
      if (!result.ok) throw new Error('The backup could not be saved.');
    } else {
      Object.assign(entries, remote);
      save('wellness-log', entries);
      hydrate();
    }
    syncStatus.textContent = upload ? 'Encrypted backup saved.' : 'Entries restored. Backup values take precedence for matching dates.';
  } catch (error) {
    syncStatus.textContent = error.name === 'OperationError' ? 'The backup could not be decrypted.' : error.message;
  } finally {
    for (const control of [generate, backup, restore, keyInput]) control.disabled = false;
  }
}
backup.onclick = () => void sync(true);
restore.onclick = () => void sync(false);
