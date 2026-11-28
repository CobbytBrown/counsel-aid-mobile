export type Court = "supreme" | "appeal" | "high";
export const COURTS: Record<Court, { label: string; proceedings: Record<string, { label: string; sides: [string, string] }> }> = {
  supreme: { label: "Supreme Court", proceedings: {
    civil_appeal: { label: "Civil appeal", sides: ["Appellant", "Respondent"] },
    criminal_appeal: { label: "Criminal appeal", sides: ["Appellant", "Respondent (the Republic)"] },
    constitutional: { label: "Original constitutional jurisdiction", sides: ["Plaintiff", "Defendant"] },
  } },
  appeal: { label: "Court of Appeal", proceedings: {
    civil_appeal: { label: "Civil appeal", sides: ["Appellant", "Respondent"] },
    criminal_appeal: { label: "Criminal appeal", sides: ["Appellant", "Respondent (the Republic)"] },
  } },
  high: { label: "High Court", proceedings: {
    civil_trial: { label: "Civil action", sides: ["Plaintiff", "Defendant"] },
    criminal_trial: { label: "Criminal trial", sides: ["Prosecution", "Defence"] },
    judicial_review: { label: "Judicial review", sides: ["Applicant", "Respondent"] },
  } },
};
export function sidesFor(court: Court, proceeding: string): string[] {
  return COURTS[court]?.proceedings[proceeding]?.sides ?? [];
}
export function isValidSetup(court: string, proceeding: string, side: string) {
  return court in COURTS && sidesFor(court as Court, proceeding).includes(side);
}
export const CRITERIA = [
  { key: "structure", label: "Structure and clarity" },
  { key: "authority", label: "Use of authority" },
  { key: "bench", label: "Answering the bench" },
  { key: "etiquette", label: "Courtroom etiquette" },
] as const;
export const TIMER_OPTIONS = [null, 10, 15, 20] as const;
export const PRESET_PROBLEMS = [
  { id: "land-sale", title: "Disputed family land sale", court: "appeal" as Court, proceeding: "civil_appeal",
    problem: "FICTIONAL MOOT PROBLEM. Kofi Mensah bought a plot at Adenta from the head of the Asante-Boateng family after a search at the Lands Commission. Two family elders later sued, saying the principal members never consented to the sale. The High Court set the sale aside. Kofi appeals, arguing he was a purchaser in good faith who relied on the head of family's authority and paid full value. The family says consent of principal members is essential and he should have made further inquiries." },
  { id: "detention", title: "Detention beyond 48 hours", court: "supreme" as Court, proceeding: "constitutional",
    problem: "FICTIONAL MOOT PROBLEM. Ama Owusu, a journalist, was arrested on a Friday evening for alleged publication of false news and held until the following Wednesday before being brought before a court. Police say no magistrate was available over the weekend. She invokes the Supreme Court's original jurisdiction for a declaration that her detention was unconstitutional and that the police practice of weekend detention is void." },
  { id: "procurement", title: "Cancelled procurement contract", court: "high" as Court, proceeding: "judicial_review",
    problem: "FICTIONAL MOOT PROBLEM. A district assembly cancelled a road contract awarded to Volta Builders Ltd two weeks after award, citing 'public interest', without giving the company a hearing or written reasons. Volta Builders seeks certiorari to quash the cancellation, arguing breach of natural justice and of the administrative justice provisions of the Constitution. The assembly says it acted within its statutory powers." },
];
export function courtLabel(court: string, proceeding: string) { const c = COURTS[court as Court]; return c ? `${c.label} · ${c.proceedings[proceeding]?.label ?? ""}` : court; }
