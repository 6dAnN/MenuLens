function cleanDishName(value: string) {
  return value
    .replace(/[*_`#>\[\]()（）]/g, "")
    .replace(/\s*[-—：:]\s*(招牌|主推|推荐|辣|微辣).*$/i, "")
    .replace(/[，,。；;].*$/, "")
    .trim()
    .slice(0, 60);
}

function pushCandidate(list: string[], value: string, max: number) {
  const name = cleanDishName(value);
  if (!name || name.length < 2) return;
  if (/^(菜品|推荐组合|预估总价|预算|人数|口味|建议|总价|说明)$/.test(name)) return;
  if (!list.includes(name)) list.push(name);
  if (list.length > max) list.length = max;
}

export function extractVoteCandidates(markdown: string, max = 8) {
  const lines = markdown.split("\n");
  const recommendationStart = lines.findIndex((line) =>
    /^#{1,4}\s*(推荐点单方案|推荐组合|点单建议|推荐)/.test(line.trim())
  );
  const section: string[] = [];
  if (recommendationStart >= 0) {
    for (const line of lines.slice(recommendationStart + 1)) {
      if (/^#{1,4}\s/.test(line.trim())) break;
      section.push(line);
    }
  }

  const candidates: string[] = [];
  for (const line of section) {
    const boldMatches = [...line.matchAll(/\*\*([^*]{2,60})\*\*/g)];
    for (const match of boldMatches) pushCandidate(candidates, match[1], max);
    if (candidates.length >= max) break;
  }

  if (candidates.length >= 2) return candidates;

  const tableRows = lines.filter((line) => /^\|[^-|]+\|/.test(line.trim()));
  for (const row of tableRows) {
    const firstCell = row.split("|")[1] || "";
    if (!firstCell || /^(菜名|原文菜名|名称|\s*-+\s*)$/.test(firstCell.trim())) continue;
    pushCandidate(candidates, firstCell, max);
    if (candidates.length >= max) break;
  }
  return candidates;
}
