export function formatPriceDZD(amount: number): string {
  return `${new Intl.NumberFormat('fr-DZ', {
    maximumFractionDigits: 0,
  }).format(amount)} DA`;
}

export function formatHours(hours: number): string {
  return `${hours} h`;
}

