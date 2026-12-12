function normalizeName(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
}

export function filterParticipants<T extends { participant: string }>(entries: T[], query: string): T[] {
  const name = normalizeName(query);
  return entries.filter((entry) => normalizeName(entry.participant).includes(name));
}
