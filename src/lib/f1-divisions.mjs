export const divisions = [
  { key: "sd", name: "BU10 - F1 SD", groupId: "526946", teams: 14, file: "f1sd-matches.json" },
  { key: "central", name: "BU10 - F1 Central", groupId: "523870", teams: 8, file: "f1-central-matches.json" },
  { key: "east", name: "BU10 - F1 East", groupId: "523865", teams: 14, file: "f1-east-matches.json" },
  { key: "north", name: "BU10 - F1 North", groupId: "523861", teams: 12, file: "f1-north-matches.json" },
  { key: "north-ii", name: "BU10 - F1 North II", groupId: "523863", teams: 6, file: "f1-north-ii-matches.json" },
  { key: "south", name: "BU10 - F1 South", groupId: "523867", teams: 13, file: "f1-south-matches.json" },
  { key: "west", name: "BU10 - F1 West", groupId: "523868", teams: 13, file: "f1-west-matches.json" },
].map((division) => ({ ...division, eventId: "48745", matchesPerTeam: 12 }));

export function divisionUrl(division) {
  return `https://system.gotsport.com/org_event/events/${division.eventId}/schedules?date=All&group=${division.groupId}`;
}
