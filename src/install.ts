type Decision = "accepted" | "declined" | "unavailable";
export type Outcome = "installed" | "declined" | "unavailable" | "failed" | "interrupted";

export async function chooseInstallation(): Promise<Decision | undefined> {
  return "declined";
}

export async function install(_destination: string, decision: Decision): Promise<Outcome> {
  return decision === "unavailable" ? "unavailable" : "declined";
}
