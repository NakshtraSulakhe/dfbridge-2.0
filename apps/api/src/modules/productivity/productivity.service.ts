import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { getPool } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';

const FULL_VISIBILITY_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
]);

const MANAGER_ROLES = new Set([
  'operations_manager',
  'sales_manager',
]);

export const DEFAULT_FUNNELTRACK_POINTS: Record<string, number> = {
  'Email Marketing': 0.25,
  'Marketing Qualified Leads': 1.0,
  HQL: 2.0,
  'Call Back': 2.0,
  BANT: 3.0,
  'Appointment Generation': 5.0,
};

@Injectable()
export class ProductivityService {
  normalizeProductivityCampaignType(campaignType?: string | null): string {
    const t = String(campaignType ?? '').trim().toLowerCase();
    if (t === 'email marketing') return 'Email Marketing';
    if (t === 'marketing qualified leads' || t === 'mql' || t === 'marketing qualified lead') {
      return 'Marketing Qualified Leads';
    }
    if (t === 'bant') return 'BANT';
    if (t === 'appointment generation') return 'Appointment Generation';
    if (t === 'hql') return 'HQL';
    if (t === 'call back' || t === 'callback') return 'Call Back';
    return '';
  }

  campaignTypeMqlFactor(normalizedCampaignType: string): number {
    if (normalizedCampaignType === 'Marketing Qualified Leads') return 1.0;
    if (normalizedCampaignType === 'BANT') return 2.5;
    if (normalizedCampaignType === 'Appointment Generation') return 10.0;
    if (normalizedCampaignType === 'Email Marketing') return 10.0 / 60.0;
    return 0.0;
  }

  extraLeadBonusAmount(normalizedCampaignType: string): number {
    if (normalizedCampaignType === 'Marketing Qualified Leads') return 100;
    if (normalizedCampaignType === 'BANT') return 250;
    if (normalizedCampaignType === 'Appointment Generation') return 1000;
    return 0;
  }

  getCampaignPointsConfig() {
    return {
      funneltrackPoints: DEFAULT_FUNNELTRACK_POINTS,
      mqlFactors: {
        'Email Marketing': 10.0 / 60.0,
        'Marketing Qualified Leads': 1.0,
        BANT: 2.5,
        'Appointment Generation': 10.0,
      },
      extraLeadBonus: {
        'Marketing Qualified Leads': 100,
        BANT: 250,
        'Appointment Generation': 1000,
      },
    };
  }

  assertEmployeeScope(user: AuthUser, employeeId: number) {
    const role = normalizeRole(user.role);
    if (FULL_VISIBILITY_ROLES.has(role) || MANAGER_ROLES.has(role)) {
      return;
    }
    if (Number(user.id) !== Number(employeeId)) {
      throw new ForbiddenException('You can only view your own productivity');
    }
  }

  async computeAgentPeriodPoints(
    user: AuthUser,
    employeeId: number,
    dateFrom: string,
    dateTo: string,
  ): Promise<any> {
    this.assertEmployeeScope(user, employeeId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      throw new BadRequestException('Invalid date_from or date_to (expected YYYY-MM-DD)');
    }
    if (dateFrom > dateTo) {
      throw new BadRequestException('date_from must be <= date_to');
    }

    const startTs = `${dateFrom} 00:00:00`;
    const endTs = `${dateTo} 23:59:59`;

    const [rows] = await getPool().execute(
      `SELECT
         d.campaign_type,
         COUNT(*) AS qualified_count
       FROM leads l
       INNER JOIN campaign_details d ON d.campaign_id = l.campaign_id
       WHERE l.agent_id = ?
         AND l.qa_status = 'Qualified'
         AND COALESCE(l.qa_updated_at, l.created_at) >= ?
         AND COALESCE(l.qa_updated_at, l.created_at) <= ?
       GROUP BY d.campaign_type`,
      [employeeId, startTs, endTs],
    );

    let totalPoints = 0;
    let totalMqlEquivalent = 0;
    let totalQualified = 0;
    const breakdown: Record<string, { count: number; points: number; mqlEquivalent: number }> = {};

    for (const r of rows as any[]) {
      const ct = this.normalizeProductivityCampaignType(r.campaign_type);
      const count = Number(r.qualified_count ?? 0);
      if (!ct || count <= 0) continue;

      const ptsPerLead = DEFAULT_FUNNELTRACK_POINTS[ct] ?? 0;
      const mqlFactor = this.campaignTypeMqlFactor(ct);
      const pts = Number((count * ptsPerLead).toFixed(4));
      const mqlEq = Number((count * mqlFactor).toFixed(4));

      totalPoints = Number((totalPoints + pts).toFixed(4));
      totalMqlEquivalent = Number((totalMqlEquivalent + mqlEq).toFixed(4));
      totalQualified += count;

      if (!breakdown[ct]) {
        breakdown[ct] = { count: 0, points: 0, mqlEquivalent: 0 };
      }
      breakdown[ct].count += count;
      breakdown[ct].points = Number((breakdown[ct].points + pts).toFixed(4));
      breakdown[ct].mqlEquivalent = Number((breakdown[ct].mqlEquivalent + mqlEq).toFixed(4));
    }

    return {
      employeeId,
      dateFrom,
      dateTo,
      points: totalPoints,
      mqlEquivalent: totalMqlEquivalent,
      qualified: totalQualified,
      breakdown,
    };
  }

  async getCampaignProductivity(user: AuthUser, campaignId: number, dateFrom: string, dateTo: string): Promise<any> {
    const role = normalizeRole(user.role);
    if (!FULL_VISIBILITY_ROLES.has(role) && !MANAGER_ROLES.has(role)) {
      throw new ForbiddenException('Insufficient permissions to view campaign-wide productivity');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      throw new BadRequestException('Invalid date_from or date_to (expected YYYY-MM-DD)');
    }

    const [rows] = await getPool().execute(
      `SELECT
         l.agent_id,
         u.full_name AS agent_name,
         d.campaign_type,
         COUNT(*) AS qualified_count
       FROM leads l
       INNER JOIN campaign_details d ON d.campaign_id = l.campaign_id
       LEFT JOIN users u ON u.id = l.agent_id
       WHERE l.campaign_id = ?
         AND l.qa_status = 'Qualified'
         AND COALESCE(l.qa_updated_at, l.created_at) >= ?
         AND COALESCE(l.qa_updated_at, l.created_at) <= ?
       GROUP BY l.agent_id, u.full_name, d.campaign_type
       ORDER BY qualified_count DESC`,
      [campaignId, `${dateFrom} 00:00:00`, `${dateTo} 23:59:59`],
    );

    return {
      campaignId,
      dateFrom,
      dateTo,
      agents: (rows as any[]).map((r) => {
        const ct = this.normalizeProductivityCampaignType(r.campaign_type);
        const count = Number(r.qualified_count ?? 0);
        const pts = Number((count * (DEFAULT_FUNNELTRACK_POINTS[ct] ?? 0)).toFixed(4));
        return {
          agentId: Number(r.agent_id),
          agentName: r.agent_name || `Agent #${r.agent_id}`,
          campaignType: ct || r.campaign_type,
          qualifiedCount: count,
          points: pts,
        };
      }),
    };
  }
}
