export function calculateMonthlyPaymentMinor(
  principalMinor: number,
  termMonths: number,
  annualRateBps: number,
): number | null {
  if (!Number.isSafeInteger(principalMinor) || principalMinor <= 0) return null
  if (!Number.isSafeInteger(termMonths) || termMonths < 1 || termMonths > 360) return null
  if (!Number.isSafeInteger(annualRateBps) || annualRateBps < 0) return null

  if (annualRateBps === 0) {
    return Math.round(principalMinor / termMonths)
  }

  const monthlyRate = (annualRateBps / 10000) / 12
  const growth = (1 + monthlyRate) ** termMonths
  const payment = principalMinor * monthlyRate * growth / (growth - 1)
  return Number.isSafeInteger(Math.round(payment)) ? Math.round(payment) : null
}
