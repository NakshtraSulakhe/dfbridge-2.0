import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { CampaignsService } from '../campaigns/campaigns.service';
import { assertSafeIdentifier, DynamicTableService, normalizeFieldKey } from './dynamic-table.service';
import { FormsService } from './forms.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m5bc',
  email: 'admin@local.test',
  fullName: 'Admin M5BC',
  role: 'admin',
  rawRole: 'admin',
  permissions: ['*'],
  employeeId: 'EMP001',
  department: 'Executive',
  designation: 'Admin',
  jobTitle: 'Admin',
  profilePic: null,
  clientId: null,
  vendorId: null,
};

describe('Milestone 5B & 5C — Dynamic Forms, Live Lock & Safe Dynamic Lead Tables', () => {
  after(async () => {
    await closePool();
  });

  it('normalizes field keys, rejects unsafe SQL identifiers, and validates accepted_duplicates >= 1', () => {
    assert.equal(normalizeFieldKey('Work Email!'), 'work_email');
    assert.equal(normalizeFieldKey('1st_touch_date'), 'f_1st_touch_date');
    assert.throws(() => assertSafeIdentifier('leads_x; DROP TABLE users', 'table'), BadRequestException);
    assert.throws(() => assertSafeIdentifier('1bad_col', 'column'), BadRequestException);

    const forms = new FormsService(new DynamicTableService());
    assert.throws(
      () =>
        forms.validateAndNormalizeSchema({
          fields: [{ key: 'email', label: 'Email', type: 'email', duplicate_check: true, accepted_duplicates: 0 }],
        }),
      BadRequestException,
    );
  });

  it('verifies fingerprint dedup, form assignment, safe additive DDL, Live lock, and create_editable_copy', async () => {
    const health = await checkDatabaseHealth();
    assert.equal(health.ok, true);

    const pool = getPool();
    const dyn = new DynamicTableService();
    const forms = new FormsService(dyn);
    const campaigns = new CampaignsService();

    const [clients] = await pool.query('SELECT id FROM clients LIMIT 1');
    const clientId = (clients as Array<{ id: number }>)[0].id;
    const suffix = Date.now();

    // 1. Create synthetic campaign
    const camp = await campaigns.createCampaign(
      { clientId, name: `M5BC Dynamic Test ${suffix}`, status: 'Draft' },
      adminActor,
    );
    const expectedTable = `leads_${camp.code.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

    // 2. Create form with SHA-256 fingerprint dedup
    const schema = {
      fields: [
        { key: 'email', label: 'Email', type: 'email', required: true, duplicate_check: true, accepted_duplicates: 1 },
        { key: `custom_q_${suffix}`, label: 'Custom Question', type: 'text', required: false },
      ],
    };
    const f1 = await forms.createOrReuseForm(`M5BC Form ${suffix}`, schema, adminActor);
    const f1Reuse = await forms.createOrReuseForm(`M5BC Form Reuse ${suffix}`, schema, adminActor);
    assert.equal(f1Reuse.id, f1.id);

    let copyId = 0;
    try {
      // 3. Assign form -> creates dynamic table & adds custom_q_<suffix>
      const assign1 = await forms.assignFormToCampaign(camp.id, f1.id, adminActor);
      assert.equal(assign1.tableName.toLowerCase(), expectedTable);
      assert.ok(assign1.addedColumns.includes(`custom_q_${suffix}`));

      // 4. Re-assign concurrently -> idempotent, zero errors
      const [r1, r2] = await Promise.all([
        forms.assignFormToCampaign(camp.id, f1.id, adminActor),
        forms.assignFormToCampaign(camp.id, f1.id, adminActor),
      ]);
      assert.equal(r1.ok, true);
      assert.equal(r2.ok, true);

      // 5. Drop dynamic table temporarily -> 5-point Live guard blocks activation; re-assign restores -> Live succeeds
      await pool.query(`DROP TABLE IF EXISTS \`${expectedTable}\``);
      await assert.rejects(
        () => campaigns.setCampaignStatus(camp.id, 'Live', adminActor),
        (e: unknown) => e instanceof BadRequestException,
      );
      await forms.assignFormToCampaign(camp.id, f1.id, adminActor);
      const liveRes = await campaigns.setCampaignStatus(camp.id, 'Live', adminActor);
      assert.equal(liveRes.status, 'Live');

      // 6. Live structural lock blocks adding/removing/changing field type
      await assert.rejects(
        () =>
          forms.updateForm(
            f1.id,
            `M5BC Form ${suffix}`,
            { fields: [...schema.fields, { key: 'extra_field', label: 'Extra', type: 'text' }] },
            adminActor,
          ),
        (e: unknown) => e instanceof ConflictException,
      );

      // 7. Invalid copy_nonce rejected; valid copy_nonce creates editable copy
      await assert.rejects(
        () => forms.createEditableCopy(f1.id, 'Bad Copy', 'bad', adminActor),
        (e: unknown) => e instanceof BadRequestException,
      );
      const copied = await forms.createEditableCopy(f1.id, `M5BC Copy ${suffix}`, `nonce_${suffix}`, adminActor);
      copyId = copied.id;
      assert.notEqual(copyId, f1.id);
    } finally {
      await pool.query(`DROP TABLE IF EXISTS \`${expectedTable}\``);
      await pool.query('DELETE FROM campaign_forms WHERE campaign_id = ?', [camp.id]);
      await pool.query('DELETE FROM campaign_details WHERE campaign_id = ?', [camp.id]);
      await pool.query('DELETE FROM campaigns WHERE id = ?', [camp.id]);
      if (copyId > 0) await pool.query('DELETE FROM forms WHERE id = ?', [copyId]);
      await pool.query('DELETE FROM forms WHERE id = ?', [f1.id]);
    }
  });
});
