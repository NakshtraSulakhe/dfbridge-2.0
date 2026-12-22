export type SalaryStructureType = 'Standard' | 'High Take-Home' | 'Compliance Heavy';

export function normalizeSalaryStructureType(t?: string | null): SalaryStructureType {
  const clean = (t || '').trim();
  const map: Record<string, SalaryStructureType> = {
    'Standard (Balanced)': 'Standard',
    Standard: 'Standard',
    'High Take-Home': 'High Take-Home',
    'High Take Home': 'High Take-Home',
    'Compliance Heavy': 'Compliance Heavy',
    'Compliance-Heavy': 'Compliance Heavy',
  };
  return map[clean] ?? 'Standard';
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Exact port of computeMonthlyTdsEstimate() from includes/functions.php (lines 3084-3105).
 */
export function computeMonthlyTdsEstimate(
  monthlySalary: number,
  pfMonthly: number,
  ptMonthly: number,
): number {
  const salary = Math.max(0, monthlySalary);
  const annual = salary * 12;
  const stdDed = 50_000;
  const taxable = Math.max(0, annual - stdDed - pfMonthly * 12 - ptMonthly * 12);

  const slabs: Array<[number, number, number]> = [
    [0, 300_000, 0],
    [300_000, 600_000, 0.05],
    [600_000, 900_000, 0.1],
    [900_000, 1_200_000, 0.15],
    [1_200_000, 1_500_000, 0.2],
    [1_500_000, 1e18, 0.3],
  ];

  let tax = 0;
  for (const [from, to, rate] of slabs) {
    if (taxable <= from) continue;
    const amt = Math.min(taxable, to) - from;
    if (amt > 0) tax += amt * rate;
  }
  tax *= 1.04; // 4% health & education cess
  return round2(tax / 12);
}

/**
 * Exact port of computeSalaryStructure() from includes/functions.php (lines 3107-3150).
 */
export function computeSalaryStructure(monthlySalary: number, rawType: string) {
  const totalSalary = round2(Math.max(0, monthlySalary));
  const type = normalizeSalaryStructureType(rawType);
  let conveyance = 1600;
  let medical = 1250;

  let basic = 0;
  let hra = 0;
  if (type === 'High Take-Home') {
    basic = round2(totalSalary * 0.36);
    hra = round2(basic * 0.4);
  } else if (type === 'Compliance Heavy') {
    basic = round2(totalSalary * 0.5);
    hra = round2(basic * 0.5);
  } else {
    basic = round2(totalSalary * 0.44);
    hra = round2(basic * 0.5);
  }

  let specialAllowance = round2(totalSalary - (basic + hra + conveyance + medical));
  if (specialAllowance < 0) {
    specialAllowance = 0;
    conveyance = 0;
    medical = 0;
    hra = round2(Math.min(hra, Math.max(0, totalSalary - basic)));
  }

  const otherAllowance = 0;
  const pf = round2(basic * 0.12);
  const professionalTax = 200;
  const tds = computeMonthlyTdsEstimate(totalSalary, pf, professionalTax);

  return {
    structureType: type,
    totalSalary,
    basic,
    hra,
    conveyance,
    medical,
    specialAllowance,
    otherAllowance,
    pf,
    professionalTax,
    tds,
  };
}
