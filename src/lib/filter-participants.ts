function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
}

type SearchableParticipant = {
  participant: string;
  ticketType?: string;
  ticketNumber?: number;
};

export function filterParticipants<T extends SearchableParticipant>(entries: T[], query: string): T[] {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);

  return entries.filter((entry) => {
    const name = normalizeSearch(entry.participant);
    const ticketType = normalizeSearch(entry.ticketType ?? "");

    return terms.every((term) =>
      /^\d+$/.test(term)
        ? entry.ticketNumber === Number(term)
        : name.includes(term) || ticketType.includes(term),
    );
  });
}
