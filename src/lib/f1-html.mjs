import * as cheerio from "cheerio";

function normalizedText($, element) {
  return $(element).text().replace(/\s+/g, " ").trim();
}

export function extractSchedulePage(html) {
  const $ = cheerio.load(html);
  const tables = $("table")
    .toArray()
    .map((table) =>
      $(table)
        .find("tr")
        .toArray()
        .map((row) =>
          $(row)
            .children("th, td")
            .toArray()
            .map((cell) => normalizedText($, cell)),
        )
        .filter((row) => row.length > 0),
    );

  return {
    text: normalizedText($, $("body").get(0) ?? $.root().get(0)),
    eventId: $("input[name=event_id]").val(),
    groupId: $("input[name=group]").val(),
    dateFilter: $("input[name=date]").val(),
    eventLinkVerified: $("a.navbar-brand-event").toArray().some((link) => {
      const href = $(link).attr("href");
      try {
        const url = new URL(href);
        return url.origin === "https://system.gotsport.com" &&
          url.pathname === "/org_event/events/48745" &&
          normalizedText($, link).includes("SOCAL Fall League 2");
      } catch {
        return false;
      }
    }),
    tables,
  };
}
