function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round4(n: number): number {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

export interface PayrollCalculationInput {
  year: number;
  month: number;
  joinDate: string | null;
  fullMonthWorkingDays: number;
  workingDays: number;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  ncnsDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  salaryStructure: {
    structureType: string;
    locked: boolean;
    basic: number;
    hra: number;
    conveyance: number;
    medical: number;
    specialAllowance: number;
    otherAllowance: number;
    totalSalary: number;
    pf: number;
    professionalTax: number;
    tds: number;
  };
  incentives: number;
  bonus: number;
  loanEmi: number;
  otherDeductions?: number;
}

/**
 * Exact port of computePayrollForUserMonth() from includes/functions.php (lines 3282-3452).
 * Preserves:
 * - New joiner month proration (present + 0.5*half over fullMonthWorkingDays)
 * - Standard month proration (present + paidLeave + 0.5*half over workingDays)
 * - attendanceFactor proration on salary components, PF, and TDS
 * - PT charged flat when paidDays > 0
 * - NCNS 2x daily salary penalty (ncnsDays * 2 * (monthlySalary / salaryWorkingDays))
 */
export function computePayrollForUserMonth(input: PayrollCalculationInput) {
  const ym = `${String(input.year).padStart(4, '0')}-${String(input.month).padStart(2, '0')}`;
  const isNewJoinerMonth = !!input.joinDate && input.joinDate.slice(0, 7) === ym;

  const paidDays = input.presentDays + input.paidLeaveDays + input.halfDays * 0.5;
  let salaryWorkingDays = input.workingDays > 0 ? input.workingDays : input.fullMonthWorkingDays;
  let salaryPayableDays = paidDays;
  let salaryProrationRule = 'standard_paid_days';

  if (isNewJoinerMonth) {
    salaryWorkingDays = input.fullMonthWorkingDays;
    salaryPayableDays = input.presentDays + input.halfDays * 0.5;
    salaryProrationRule = 'new_joiner_present_days';
  }

  const attendanceFactor = salaryWorkingDays > 0 ? salaryPayableDays / salaryWorkingDays : 0;
  const s = input.salaryStructure;
  const monthlySalary =
    s.totalSalary > 0
      ? s.totalSalary
      : s.basic + s.hra + s.conveyance + s.medical + s.specialAllowance + s.otherAllowance;

  const salaryProrated = monthlySalary * attendanceFactor;
  const basicPr = s.basic * attendanceFactor;
  const hraPr = s.hra * attendanceFactor;
  const conveyPr = s.conveyance * attendanceFactor;
  const medicalPr = s.medical * attendanceFactor;
  const specialPr = s.specialAllowance * attendanceFactor;
  const otherAllowPr = s.otherAllowance * attendanceFactor;

  const dailySalaryRate = salaryWorkingDays > 0 ? monthlySalary / salaryWorkingDays : 0;
  const pfPr = s.pf * attendanceFactor;
  const ptPr = paidDays > 0 ? s.professionalTax : 0;
  const tdsPr = s.tds * attendanceFactor;
  const otherDed = input.otherDeductions ?? 0;

  const ncnsPenaltyDays = input.ncnsDays * 2;
  const ncnsPenaltyAmount = ncnsPenaltyDays * dailySalaryRate;

  const gross = salaryProrated + input.incentives + input.bonus;
  const deductions = pfPr + ptPr + tdsPr + input.loanEmi + otherDed + ncnsPenaltyAmount;
  const net = gross - deductions;

  return {
    attendance: {
      working_days: input.workingDays,
      full_month_working_days: input.fullMonthWorkingDays,
      salary_working_days: salaryWorkingDays,
      present_days: input.presentDays,
      half_days: input.halfDays,
      absent_days: input.absentDays,
      ncns_days: input.ncnsDays,
      paid_leave_days: input.paidLeaveDays,
      unpaid_leave_days: input.unpaidLeaveDays,
      paid_days: paidDays,
      salary_payable_days: salaryPayableDays,
      attendance_factor: round4(attendanceFactor),
      salary_proration_rule: salaryProrationRule,
      is_new_joiner_month: isNewJoinerMonth,
      join_date: input.joinDate,
    },
    salary_structure: {
      type: s.structureType,
      locked: s.locked,
      monthly_salary: round2(monthlySalary),
      components: {
        basic: round2(s.basic),
        hra: round2(s.hra),
        conveyance: round2(s.conveyance),
        medical: round2(s.medical),
        special_allowance: round2(s.specialAllowance),
        other_allowance: round2(s.otherAllowance),
      },
      deductions: {
        pf: round2(s.pf),
        professional_tax: round2(s.professionalTax),
        tds: round2(s.tds),
      },
    },
    earnings: {
      monthly_salary: round2(monthlySalary),
      daily_salary_rate: round2(dailySalaryRate),
      salary_prorated: round2(salaryProrated),
      basic: round2(basicPr),
      hra: round2(hraPr),
      conveyance: round2(conveyPr),
      medical: round2(medicalPr),
      special_allowance: round2(specialPr),
      other_allowance: round2(otherAllowPr),
      incentives: round2(input.incentives),
      bonus: round2(input.bonus),
      gross: round2(gross),
    },
    deductions: {
      pf: round2(pfPr),
      professional_tax: round2(ptPr),
      tds: round2(tdsPr),
      other: round2(otherDed),
      loan_emi: round2(input.loanEmi),
      ncns_penalty_days: ncnsPenaltyDays,
      ncns_penalty_amount: round2(ncnsPenaltyAmount),
      total: round2(deductions),
    },
    net_salary: round2(net),
  };
}
