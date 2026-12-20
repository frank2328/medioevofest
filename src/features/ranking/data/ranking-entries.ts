export type RankingEntry = {
  position: number;
  userId: string;
  participant: string;
  guild: string;
  ticketType?: "leon" | "lobo" | "kraken" | "bosque";
  ticketNumber?: number;
  score: number;
};
