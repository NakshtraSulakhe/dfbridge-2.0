import { Injectable } from '@nestjs/common';
import { getPool } from '@dfbridge/database';

export type RangePreset =
  | 'today'
  | 'this_month'
  | 'overall'
  | 'custom'
  | 'yesterday'
  | 'last_week';

export interface ResolvedDashboardRange {
  preset: RangePreset;
  label: string;
  startDate: string;
  endDate: string;
  startUtc: string;
  endUtc: string;
  timezone: string;
}

export interface CampaignCplInput {
  cpl: number;
  cplCurrency: string | null | undefined;
  totalLeads: number;
  approved: number;
  rejected: number;
  accepted: number;
  manualAllocated?: number | null;
  manualCurrency?: string | null;
}

export interface CampaignCplResult {
  cpl: number;
  cpl_currency: string;
  total_leads: number;
  approved_count: number;
  rejected_count: number;
  accepted_count: number;
  allocated_native: number;
  generated_native: number;
  allocated_usd: number;
  generated_usd: number;
  pending_usd: number;
  accepted_revenue_native: number;
  accepted_revenue_usd: number;
  accepted_revenue_inr: number;
  manual_allocated: number | null;
  manual_allocated_currency: string | null;
  variance_native: number;
}

const BUSINESS_TZ = 'America/New_York';

@Injectable()
export class RevenueCalculationService {
  /**
   * Rounds a finite number to 2 decimal places using half-away-from-zero
   * epsilon stabilization, matching PHP number_format / round(..., 2).
   */
  round2(value: number): number {
    if (!Number.isFinite(value)) return 0;
    const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  normalizeCurrency(currency: string | null | undefined): string {
    const cur = String(currency ?? 'USD').trim().toUpperCase();
    return cur || 'USD';
  }

  /**
   * Converts an amount in `currency` to USD using `usdInr` (`fx_rates.usd_inr`).
   */
  toUsd(amount: number, currency: string | null | undefined, usdInr: number): number {
    if (!Number.isFinite(amount)) return 0;
    const cur = this.normalizeCurrency(currency);
    if (cur === 'INR') {
      const rate = usdInr > 0 ? usdInr : 83.0;
      return this.round2(amount / rate);
    }
    return this.round2(amount);
  }

  /**
   * Converts an amount in `currency` to INR using `usdInr` (`fx_rates.usd_inr`).
   */
  toInr(amount: number, currency: string | null | undefined, usdInr: number): number {
    if (!Number.isFinite(amount)) return 0;
    const cur = this.normalizeCurrency(currency);
    if (cur === 'USD') {
      const rate = usdInr > 0 ? usdInr : 83.0;
      return this.round2(amount * rate);
    }
    return this.round2(amount);
  }

  /**
   * Port of getUsdInrRate() + latest fallback from includes/functions.php:6735.
   * Looks up `fx_rates.usd_inr` for `rate_date <= targetDate`, falling back to
   * the latest available row, or 83.0 if `fx_rates` is empty.
   */
  async getUsdInrRate(targetDate?: string): Promise<number> {
    if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      const [[exactOrPrior]]: any = await getPool().execute(
        `SELECT usd_inr FROM fx_rates WHERE rate_date <= ? ORDER BY rate_date DESC LIMIT 1`,
        [targetDate],
      );
      const rate = Number(exactOrPrior?.usd_inr ?? 0);
      if (rate > 0) return rate;
    }

    const [[latest]]: any = await getPool().execute(
      `SELECT usd_inr FROM fx_rates ORDER BY rate_date DESC LIMIT 1`,
    );
    const rate = Number(latest?.usd_inr ?? 0);
    return rate > 0 ? rate : 83.0;
  }

  /**
   * Computes campaign-level revenue metrics preserving both:
   * 1. M10A / getSalesRevenueProgress() CPL formula:
   *    - allocated_usd = toUsd(cpl * total_leads)
   *    - generated_usd = toUsd(cpl * (approved + rejected))
   *    - pending_usd = max(0, allocated_usd - generated_usd)
   * 2. Legacy revenue-dashboard.php accepted-lead billable revenue:
   *    - accepted_revenue_native = cpl * accepted
   */
  computeCampaignCplMetrics(input: CampaignCplInput, usdInr: number): CampaignCplResult {
    const cpl = Math.max(0, Number(input.cpl ?? 0) || 0);
    const cplCurrency = this.normalizeCurrency(input.cplCurrency);
    const totalLeads = Math.max(0, Math.trunc(Number(input.totalLeads ?? 0) || 0));
    const approved = Math.max(0, Math.trunc(Number(input.approved ?? 0) || 0));
    const rejected = Math.max(0, Math.trunc(Number(input.rejected ?? 0) || 0));
    const accepted = Math.max(0, Math.trunc(Number(input.accepted ?? 0) || 0));

    const allocatedNative = cpl > 0 && totalLeads > 0 ? this.round2(cpl * totalLeads) : 0;
    const delivered = approved + rejected;
    const generatedNative = cpl > 0 && delivered > 0 ? this.round2(cpl * delivered) : 0;

    const allocatedUsd = this.toUsd(allocatedNative, cplCurrency, usdInr);
    const generatedUsd = this.toUsd(generatedNative, cplCurrency, usdInr);
    const pendingUsd = this.round2(Math.max(0, allocatedUsd - generatedUsd));

    const acceptedNative = cpl > 0 && accepted > 0 ? this.round2(cpl * accepted) : 0;
    const acceptedUsd = this.toUsd(acceptedNative, cplCurrency, usdInr);
    const acceptedInr = this.toInr(acceptedNative, cplCurrency, usdInr);

    const manualVal =
      input.manualAllocated !== null && input.manualAllocated !== undefined
        ? Number(input.manualAllocated)
        : null;
    const manualAlloc =
      manualVal !== null && Number.isFinite(manualVal) && manualVal > 0
        ? this.round2(manualVal)
        : null;
    const manualCur = manualAlloc !== null
      ? this.normalizeCurrency(input.manualCurrency ?? cplCurrency)
      : null;
    const varianceNative =
      manualAlloc !== null ? this.round2(manualAlloc - acceptedNative) : 0;

    return {
      cpl: this.round2(cpl),
      cpl_currency: cplCurrency,
      total_leads: totalLeads,
      approved_count: approved,
      rejected_count: rejected,
      accepted_count: accepted,
      allocated_native: allocatedNative,
      generated_native: generatedNative,
      allocated_usd: allocatedUsd,
      generated_usd: generatedUsd,
      pending_usd: pendingUsd,
      accepted_revenue_native: acceptedNative,
      accepted_revenue_usd: acceptedUsd,
      accepted_revenue_inr: acceptedInr,
      manual_allocated: manualAlloc,
      manual_allocated_currency: manualCur,
      variance_native: varianceNative,
    };
  }

  /**
   * Port of crmBuildDashboardRangeForTimezone() in America/New_York
   * (includes/functions.php:15974).
   */
  resolveDashboardRange(query: {
    rangePreset?: string;
    dateFrom?: string;
    dateTo?: string;
    now?: Date;
  }): ResolvedDashboardRange {
    const presetRaw = String(query.rangePreset ?? '').trim().toLowerCase();
    const aliasMap: Record<string, RangePreset> = {
      today: 'today',
      day: 'today',
      this_month: 'this_month',
      current_month: 'this_month',
      month: 'this_month',
      thismonth: 'this_month',
      overall: 'overall',
      all: 'overall',
      custom: 'custom',
      range: 'custom',
      yesterday: 'yesterday',
      last_day: 'yesterday',
      last_week: 'last_week',
    };

    const hasExplicitDates =
      Boolean(query.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom)) &&
      Boolean(query.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo));

    let preset: RangePreset = aliasMap[presetRaw] ?? (hasExplicitDates ? 'custom' : 'this_month');

    const nowDate = query.now ?? new Date();
    const nyNow = this.getBusinessDateParts(nowDate);

    let startDate = nyNow.dateStr;
    let endDate = nyNow.dateStr;
    let label = 'This Month';

    if (preset === 'custom' && hasExplicitDates) {
      let s = query.dateFrom!;
      let e = query.dateTo!;
      if (e < s) [s, e] = [e, s];
      startDate = s;
      endDate = e;
      label = `${s} → ${e}`;
    } else if (preset === 'today') {
      startDate = nyNow.dateStr;
      endDate = nyNow.dateStr;
      label = 'Today';
    } else if (preset === 'yesterday') {
      const yest = this.addDays(nyNow.year, nyNow.month, nyNow.day, -1);
      startDate = yest;
      endDate = yest;
      label = `Yesterday (${yest})`;
    } else if (preset === 'last_week') {
      const dow = new Date(Date.UTC(nyNow.year, nyNow.month - 1, nyNow.day)).getUTCDay();
      const offsetToMon = dow === 0 ? -6 : 1 - dow;
      const thisMon = this.addDays(nyNow.year, nyNow.month, nyNow.day, offsetToMon);
      const [y, m, d] = thisMon.split('-').map(Number);
      startDate = this.addDays(y, m, d, -7);
      endDate = this.addDays(y, m, d, -1);
      label = `Last Week (${startDate} → ${endDate})`;
    } else if (preset === 'overall') {
      startDate = '1970-01-01';
      endDate = '2999-12-31';
      label = 'Overall';
    } else {
      preset = 'this_month';
      const firstDay = `${String(nyNow.year).padStart(4, '0')}-${String(nyNow.month).padStart(2, '0')}-01`;
      const lastDayNum = new Date(Date.UTC(nyNow.year, nyNow.month, 0)).getUTCDate();
      const lastDay = `${String(nyNow.year).padStart(4, '0')}-${String(nyNow.month).padStart(2, '0')}-${String(lastDayNum).padStart(2, '0')}`;
      startDate = firstDay;
      endDate = lastDay;
      label = 'This Month';
    }

    const startUtc =
      preset === 'overall'
        ? '1970-01-01 00:00:00'
        : this.businessLocalToUtcString(startDate, 0, 0, 0);
    const endUtc =
      preset === 'overall'
        ? '2999-12-31 23:59:59'
        : this.businessLocalToUtcString(endDate, 23, 59, 59);

    return {
      preset,
      label,
      startDate,
      endDate,
      startUtc,
      endUtc,
      timezone: BUSINESS_TZ,
    };
  }

  private getBusinessDateParts(date: Date): {
    year: number;
    month: number;
    day: number;
    dateStr: string;
  } {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: BUSINESS_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = fmt.formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? '2026');
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? '01');
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? '01');
    const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, day, dateStr };
  }

  private addDays(year: number, month: number, day: number, delta: number): string {
    const dt = new Date(Date.UTC(year, month - 1, day + delta));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /**
   * Converts a YYYY-MM-DD + HH:MM:SS wall-clock timestamp in America/New_York
   * to a UTC `YYYY-MM-DD HH:MM:SS` string.
   */
  businessLocalToUtcString(dateStr: string, hour: number, minute: number, second: number): string {
    const [year, month, day] = dateStr.split('-').map(Number);
    const guessUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    const offsetMs = this.getTimezoneOffsetMs(new Date(guessUtc), BUSINESS_TZ);
    const actualUtc = new Date(guessUtc - offsetMs);
    const y = actualUtc.getUTCFullYear();
    const m = String(actualUtc.getUTCMonth() + 1).padStart(2, '0');
    const d = String(actualUtc.getUTCDate()).padStart(2, '0');
    const hh = String(actualUtc.getUTCHours()).padStart(2, '0');
    const mm = String(actualUtc.getUTCMinutes()).padStart(2, '0');
    const ss = String(actualUtc.getUTCSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }

  private getTimezoneOffsetMs(date: Date, timeZone: string): number {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(date);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0');
    const h = get('hour') === 24 ? 0 : get('hour');
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), h, get('minute'), get('second'));
    return asUtc - date.getTime();
  }
}
