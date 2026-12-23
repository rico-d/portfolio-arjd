const INTAKE_RULE_CONFIG = Object.freeze({
  ruleVersion: 'intake-v2-phase1-v1',
  incomeMismatchThreshold: 0.05,
  stalePayPeriodDays: 60,
  minimumConfidence: 0.9,
  dtiThreshold: 0.4,
  annualInterestRate: 0.08,
})

const FIELD_LABELS = Object.freeze({
  employeeName: 'Employee name',
  employer: 'Employer',
  payPeriod: 'Pay period',
  grossPay: 'Gross pay',
  netPay: 'Net pay',
  payFrequency: 'Pay frequency',
  accountHolderName: 'Account holder name',
  statementPeriod: 'Statement period',
  salaryDeposits: 'Salary deposits',
  recurringDebtPayments: 'Recurring debt payments',
})

const REQUIRED_FIELDS = Object.freeze(Object.keys(FIELD_LABELS))

const MONTHLY_FREQUENCY_MULTIPLIERS = Object.freeze({
  monthly: 1,
  semimonthly: 2,
  biweekly: 26 / 12,
  weekly: 52 / 12,
  annual: 1 / 12,
  yearly: 1 / 12,
})

function normalizeText(value) {
  return value === null || value === undefined
    ? ''
    : String(value).trim().replace(/\s+/g, ' ').toLowerCase()
}

function finiteNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function normalizeMonthlyGross(extracted) {
  const grossPay = finiteNumber(extracted.grossPay?.value)
  const frequency = normalizeText(extracted.payFrequency?.value)
  const multiplier = MONTHLY_FREQUENCY_MULTIPLIERS[frequency]

  if (grossPay === null || !multiplier) return null
  return grossPay * multiplier
}

function createFinding(code, severity, title, message, field, details = {}) {
  return { code, severity, title, message, field, details }
}

function evaluatePackageDocuments({ application, extractedDocuments, config = INTAKE_RULE_CONFIG }) {
  const findings = []
  const thresholdConfig = { ...INTAKE_RULE_CONFIG, ...config }
  const documentExtractions = extractedDocuments
    .map((document) => document.extracted)
    .filter(Boolean)

  if (documentExtractions.length < 2) return findings

  const nameValues = documentExtractions.map((extracted) => extracted.employeeName?.value)
  if (nameValues.some((value) => value !== null && value !== undefined
    && normalizeText(value) !== normalizeText(nameValues[0]))) {
    findings.push(createFinding(
      'package-name-mismatch',
      'warning',
      'Employee name differs across package documents',
      'The employee name is inconsistent across uploaded package documents.',
      'employeeName',
      { values: nameValues },
    ))
  }

  const employerValues = documentExtractions.map((extracted) => extracted.employer?.value)
  if (employerValues.some((value) => value !== null && value !== undefined
    && normalizeText(value) !== normalizeText(employerValues[0]))) {
    findings.push(createFinding(
      'package-employer-mismatch',
      'warning',
      'Employer differs across package documents',
      'The employer is inconsistent across uploaded package documents.',
      'employer',
      { values: employerValues },
    ))
  }

  const normalizedGrossValues = documentExtractions
    .map((extracted) => normalizeMonthlyGross(extracted))
    .filter((value) => value !== null)
  if (normalizedGrossValues.length > 1) {
    const reference = normalizedGrossValues[0]
    const mismatch = normalizedGrossValues.some((value) => {
      const difference = reference === 0
        ? (value === 0 ? 0 : 1)
        : Math.abs(value - reference) / Math.abs(reference)
      return difference > thresholdConfig.incomeMismatchThreshold
    })
    if (mismatch) {
      findings.push(createFinding(
        'package-income-mismatch',
        'warning',
        'Income differs across package documents',
        'Monthly-normalized gross pay is inconsistent across uploaded package documents.',
        'grossPay',
        { values: normalizedGrossValues },
      ))
    }
  }

  return findings
}

function evaluateIntake({
  application,
  extracted,
  today = new Date(),
  config = INTAKE_RULE_CONFIG,
  packageExtractions = [],
}) {
  const findings = []
  const thresholdConfig = { ...INTAKE_RULE_CONFIG, ...config }
  const now = new Date(today)
  now.setUTCHours(0, 0, 0, 0)

  findings.push(...evaluatePackageDocuments({
    application,
    extractedDocuments: packageExtractions,
    config: thresholdConfig,
  }))

  for (const fieldName of REQUIRED_FIELDS) {
    const field = extracted[fieldName]
    if (!field || field.value === null || field.value === undefined || field.value === '') {
      findings.push(createFinding(
        'missing-field',
        'blocked',
        `Missing ${FIELD_LABELS[fieldName].toLowerCase()}`,
        `${FIELD_LABELS[fieldName]} was not extracted from the document.`,
        fieldName,
      ))
      continue
    }

    if (finiteNumber(field.confidence) !== null && finiteNumber(field.confidence) < thresholdConfig.minimumConfidence) {
      findings.push(createFinding(
        'low-confidence',
        'warning',
        `Low confidence: ${FIELD_LABELS[fieldName]}`,
        `${FIELD_LABELS[fieldName]} confidence is ${Math.round(field.confidence * 100)}%, below the ${Math.round(thresholdConfig.minimumConfidence * 100)}% threshold.`,
        fieldName,
        { confidence: field.confidence, threshold: thresholdConfig.minimumConfidence },
      ))
    }
  }

  const employeeName = extracted.employeeName?.value
  if (employeeName !== null && employeeName !== undefined && normalizeText(employeeName) !== normalizeText(application.fullName)) {
    findings.push(createFinding(
      'name-mismatch',
      'warning',
      'Employee name mismatch',
      'The employee name differs from the declared application name.',
      'employeeName',
      { declared: application.fullName, extracted: employeeName },
    ))
  }

  const employer = extracted.employer?.value
  if (employer !== null && employer !== undefined && normalizeText(employer) !== normalizeText(application.employer)) {
    findings.push(createFinding(
      'employer-mismatch',
      'warning',
      'Employer mismatch',
      'The employer differs from the declared application employer.',
      'employer',
      { declared: application.employer, extracted: employer },
    ))
  }

  const monthlyGross = normalizeMonthlyGross(extracted)
  const declaredIncome = finiteNumber(application.declaredMonthlyIncome)
  if (monthlyGross !== null && declaredIncome !== null) {
    const difference = declaredIncome === 0
      ? (monthlyGross === 0 ? 0 : 1)
      : Math.abs(monthlyGross - declaredIncome) / Math.abs(declaredIncome)

    if (difference > thresholdConfig.incomeMismatchThreshold) {
      findings.push(createFinding(
        'income-mismatch',
        'warning',
        'Income mismatch',
        `Monthly-normalized gross pay differs by ${Math.round(difference * 100)}%, above the ${Math.round(thresholdConfig.incomeMismatchThreshold * 100)}% threshold.`,
        'grossPay',
        { declared: declaredIncome, extracted: monthlyGross, difference },
      ))
    }
  } else if (extracted.grossPay?.value !== null && extracted.grossPay?.value !== undefined
    && extracted.payFrequency?.value !== null && extracted.payFrequency?.value !== undefined) {
    findings.push(createFinding(
      'unsupported-pay-frequency',
      'blocked',
      'Unsupported pay frequency',
      'The extracted pay frequency cannot be normalized to monthly gross pay.',
      'payFrequency',
    ))
  }

  const payPeriod = extracted.payPeriod?.value
  if (typeof payPeriod === 'string') {
    const match = payPeriod.match(/(\d{4}-\d{2}-\d{2})\s+to\s+(\d{4}-\d{2}-\d{2})/)
    if (!match) {
      findings.push(createFinding(
        'invalid-pay-period',
        'blocked',
        'Invalid pay period',
        'The pay period could not be read.',
        'payPeriod',
      ))
    } else {
      const periodEnd = new Date(`${match[2]}T00:00:00.000Z`)
      const ageInDays = Math.floor((now.getTime() - periodEnd.getTime()) / 86400000)

      if (Number.isNaN(periodEnd.getTime())) {
        findings.push(createFinding(
          'invalid-pay-period',
          'blocked',
          'Invalid pay period',
          'The pay period could not be read.',
          'payPeriod',
        ))
      } else if (periodEnd.getTime() > now.getTime()) {
        findings.push(createFinding(
          'pay-period-future',
          'warning',
          'Pay period ends in the future',
          'The pay period end date is later than today.',
          'payPeriod',
          { periodEnd: match[2] },
        ))
      } else if (ageInDays > thresholdConfig.stalePayPeriodDays) {
        findings.push(createFinding(
          'pay-period-stale',
          'warning',
          'Pay period is stale',
          `The pay period ended ${ageInDays} days ago, above the ${thresholdConfig.stalePayPeriodDays}-day limit.`,
          'payPeriod',
          { periodEnd: match[2], ageInDays },
        ))
      }
    }
  }

  const grossPay = finiteNumber(extracted.grossPay?.value)
  const netPay = finiteNumber(extracted.netPay?.value)
  if (grossPay !== null && netPay !== null && netPay > grossPay) {
    findings.push(createFinding(
      'net-greater-than-gross',
      'blocked',
      'Net pay exceeds gross pay',
      'Net pay is greater than gross pay.',
      'netPay',
      { grossPay, netPay },
    ))
  }

  const principal = finiteNumber(application.requestedAmount)
  const termMonths = finiteNumber(application.termMonths)
  const monthlyDebt = finiteNumber(application.declaredMonthlyDebtPayments)
  const annualRate = finiteNumber(thresholdConfig.annualInterestRate)
  let monthlyPayment = null

  if (principal !== null && termMonths !== null && termMonths > 0 && annualRate !== null) {
    const monthlyRate = annualRate / 12
    monthlyPayment = monthlyRate === 0
      ? principal / termMonths
      : principal * monthlyRate * ((1 + monthlyRate) ** termMonths)
        / (((1 + monthlyRate) ** termMonths) - 1)
  }

  if (declaredIncome !== null && monthlyDebt !== null && monthlyPayment !== null) {
    const dti = declaredIncome === 0
      ? (monthlyDebt + monthlyPayment === 0 ? 0 : 1)
      : (monthlyDebt + monthlyPayment) / declaredIncome

    if (dti > thresholdConfig.dtiThreshold) {
      findings.push(createFinding(
        'dti-over-limit',
        'warning',
        'Debt-to-income exceeds 40%',
        `Debt-to-income is ${Math.round(dti * 100)}%, including the amortized new loan payment.`,
        'requestedAmount',
        {
          dti,
          threshold: thresholdConfig.dtiThreshold,
          monthlyPayment,
          annualInterestRate: annualRate,
        },
      ))
    }
  }

  const confidenceValues = REQUIRED_FIELDS
    .map((fieldName) => finiteNumber(extracted[fieldName]?.confidence))
    .filter((confidence) => confidence !== null)
  const overallConfidence = confidenceValues.length
    ? confidenceValues.reduce((sum, confidence) => sum + confidence, 0) / confidenceValues.length
    : 0

  const status = findings.some((finding) => finding.severity === 'blocked')
    ? 'Blocked'
    : findings.length > 0 ? 'Needs review' : 'Clear'

  const comparisonStatus = (declared, extractedValue, matches) => {
    if (extractedValue === null || extractedValue === undefined || extractedValue === '') return 'missing'
    return matches(declared, extractedValue) ? 'match' : 'mismatch'
  }

  const comparisons = [
    {
      field: 'name',
      label: 'Employee name',
      declared: application.fullName,
      extracted: employeeName ?? null,
      status: comparisonStatus(application.fullName, employeeName, (declared, actual) => normalizeText(declared) === normalizeText(actual)),
    },
    {
      field: 'employer',
      label: 'Employer',
      declared: application.employer,
      extracted: employer ?? null,
      status: comparisonStatus(application.employer, employer, (declared, actual) => normalizeText(declared) === normalizeText(actual)),
    },
    {
      field: 'income',
      label: 'Monthly income',
      declared: declaredIncome,
      extracted: monthlyGross,
      status: monthlyGross === null
        ? 'missing'
        : comparisonStatus(declaredIncome, monthlyGross, (declared, actual) => {
          const difference = declared === 0 ? (actual === 0 ? 0 : 1) : Math.abs(actual - declared) / Math.abs(declared)
          return difference <= thresholdConfig.incomeMismatchThreshold
        }),
    },
  ]

  return {
    summary: {
      status,
      findingCount: findings.length,
      overallConfidence,
    },
    findings,
    comparisons,
    ruleVersion: thresholdConfig.ruleVersion,
  }
}

module.exports = {
  INTAKE_RULE_CONFIG,
  FIELD_LABELS,
  evaluateIntake,
  normalizeText,
  normalizeMonthlyGross,
  evaluatePackageDocuments,
}
