export function absolutize(url, base) {
  if (!url) return url;
  try {
    return new URL(url, base || undefined).href;
  } catch {
    return url;
  }
}

export function bestFromSrcset(srcset) {
  if (!srcset) return "";
  // Note: splits on "," — adequate for scraped <img srcset> where URLs do not
  // contain unescaped commas. A missing descriptor defaults to weight 1; "x"
  // density is scaled by 1000 so it ranks sensibly against "w" width values.
  const candidates = srcset
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const [u, d] = part.split(/\s+/);
      let weight = 1;
      if (d) {
        if (d.endsWith("w")) weight = parseInt(d, 10);
        else if (d.endsWith("x")) weight = parseFloat(d) * 1000;
      }
      return { url: u, weight: Number.isNaN(weight) ? 1 : weight };
    });
  candidates.sort((a, b) => b.weight - a.weight);
  return candidates.length ? candidates[0].url : "";
}
