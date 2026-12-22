import { createDecipheriv, createHash } from 'node:crypto';
import { closePool, executeSql, getPool, queryRows } from '@dfbridge/database';
import { HikvisionClient } from './devices/hikvision/hikvision.client';

function decryptPassword(payload: string): string {
  const secret =
    process.env.BIOMETRIC_CREDENTIAL_KEY ||
    process.env.JWT_ACCESS_SECRET ||
    'change-me-access-secret-min-32-chars';
  const key = createHash('sha256').update(secret).digest();
  const [ivHex, tagHex, encHex] = payload.split(':');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]).toString('utf8');
}

async function pollOnce() {
  const devices = await queryRows<Record<string, unknown>>(
    'SELECT * FROM hr_biometric_devices WHERE is_active = 1',
  );
  for (const dev of devices) {
    const id = Number(dev.id);
    try {
      const password = dev.password_encrypted ? decryptPassword(String(dev.password_encrypted)) : '';
      const client = new HikvisionClient({
        id,
        protocol: (String(dev.protocol) as 'http' | 'https') || 'http',
        ipAddress: String(dev.ip_address),
        port: Number(dev.port || 80),
        username: String(dev.username || 'admin'),
        password,
      });

      const info = await client.checkDeviceInfo();
      if (!info.ok) {
        await executeSql(
          "UPDATE hr_biometric_devices SET connection_status = 'OFFLINE', last_error = ? WHERE id = ?",
          [info.error || 'Device unreachable', id],
        );
        continue;
      }

      const end = new Date();
      const start = new Date(end.getTime() - 15 * 60_000);
      const events = await client.fetchAttendanceEvents(start.toISOString(), end.toISOString());
      console.log(`[BiometricConnector] Device #${id} fetched ${events.length} events`);
      await executeSql(
        "UPDATE hr_biometric_devices SET connection_status = 'ONLINE', last_sync_at = NOW(), last_error = NULL WHERE id = ?",
        [id],
      );
    } catch (err) {
      await executeSql(
        "UPDATE hr_biometric_devices SET connection_status = 'OFFLINE', last_error = ? WHERE id = ?",
        [err instanceof Error ? err.message : String(err), id],
      );
    }
  }
}

async function start() {
  getPool();
  console.log('DemandFlow Bridge 2.0 Hikvision Biometric Connector started');
  await pollOnce();
  const timer = setInterval(() => void pollOnce(), 60_000);

  const shutdown = async () => {
    clearInterval(timer);
    await closePool();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Biometric connector failed:', err);
    process.exit(1);
  });
}
