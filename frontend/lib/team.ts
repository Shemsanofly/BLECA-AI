/**
 * The BLECA SMARTLABS team, shown on the home page. The section stays hidden while this list
 * is empty. Add only real people, with their agreement, and only roles they actually hold.
 *
 * Example:
 *   { name: "Full Name", role: "AI engineer", focus: "Tutor retrieval and evaluation" },
 */
export interface TeamMember { name: string; role: string; focus?: string }

export const TEAM: TeamMember[] = [];
