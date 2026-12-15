export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");

  try {
    const catalogIds = [48, 161];
    const articles = [];

    for (const catalogId of catalogIds) {
      for (let pageNo = 1; pageNo <= 3; pageNo += 1) {
        const url = `https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?type=1&catalogId=${catalogId}&pageNo=${pageNo}&pageSize=20`;
        const response = await fetch(url, {
          headers: { "User-Agent": "MGL-Signal/1.0", "Accept": "application/json" },
          signal: AbortSignal.timeout(12000)
        });
        if (!response.ok) {
          throw new Error(`Binance announcements returned ${response.status}`);
        }

        const payload = await response.json();
        const catalog = payload?.data?.catalogs?.find((item) => item.catalogId === catalogId);
        if (!catalog?.articles?.length) break;
        articles.push(...catalog.articles);
      }
    }

    const unique = [...new Map(articles.map((article) => [article.code || article.id, article])).values()];
    const events = [];

    for (const article of unique) {
      const title = String(article.title || "");
      const isDelisting = /(delist|remove.{0,50}(coin|token|spot trading|trading pair)|cease.{0,30}trading)/i.test(title);
      const isFutures = /(futures|usd.?m|coin.?m|perpetual)/i.test(title);
      const isMargin = /margin/i.test(title);
      const isListing = /(will list|will launch.{0,40}(futures|perpetual)|will add.{0,50}(trading pair|spot)|adds? new .{0,30}trading pairs|new trading pairs|opens trading for)/i.test(title);
      if (!isListing && !isDelisting) continue;

      let body = "";
      const detailUrl = `https://www.binance.com/bapi/composite/v1/public/cms/article/detail/query?articleCode=${encodeURIComponent(article.code)}`;
      const detailResponse = await fetch(detailUrl, {
        headers: { "User-Agent": "MGL-Signal/1.0", "Accept": "application/json" },
        signal: AbortSignal.timeout(10000)
      });
      if (!detailResponse.ok) {
        throw new Error(`Binance article detail returned ${detailResponse.status}`);
      }
      const detailPayload = await detailResponse.json();
      body = detailPayload?.data?.body || "";

      let documentBody;
      try {
        documentBody = JSON.parse(body);
      } catch {
        documentBody = null;
      }

      const textParts = [];
      const links = [];
      function collectContent(node) {
        if (!node || typeof node !== "object") return;
        if (node.node === "text" && typeof node.text === "string") textParts.push(node.text);
        if (node.tag === "a" && typeof node.attr?.href === "string") links.push(node.attr.href);
        if (Array.isArray(node.child)) node.child.forEach(collectContent);
      }
      if (documentBody) collectContent(documentBody);

      const plainBody = (textParts.length ? textParts.join(" ") : body)
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&#x20;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

      const schedules = [...plainBody.matchAll(/\b(20\d{2}-\d{2}-\d{2})[\sT]+(\d{1,2}:\d{2})\s*\((?:UTC|GMT)(?:\+0)?\)/gi)]
        .map((match) => ({
          match,
          time: Date.parse(`${match[1]}T${match[2].padStart(5, "0")}:00Z`)
        }))
        .filter((schedule) => Number.isFinite(schedule.time));
      const titleDate = title.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];
      const matchingTitleDate = titleDate
        ? schedules.filter((schedule) => schedule.match[1] === titleDate)
        : [];
      const futureSchedules = schedules.filter((schedule) => schedule.time >= Date.now());
      const selectedSchedule = (matchingTitleDate.length ? matchingTitleDate : futureSchedules)
        .sort((a, b) => a.time - b.time)[0] || schedules[0];
      let scheduledAt = null;
      if (selectedSchedule) {
        scheduledAt = new Date(selectedSchedule.time).toISOString();
      }

      const pairSet = new Set();
      for (const match of title.matchAll(/\(([A-Z][A-Z0-9]{1,11})\)/g)) pairSet.add(match[1]);
      const delistedTitleTokens = title.match(/(?:will\s+delist|delisting of)\s+(.+?)(?:\s+on\s+20\d{2}-\d{2}-\d{2}|$)/i)?.[1];
      if (delistedTitleTokens) {
        for (const token of delistedTitleTokens.match(/\b[A-Z0-9]{2,12}\b/g) || []) {
          if (token !== "USD") pairSet.add(token);
        }
      }
      for (let index = 0; index < schedules.length; index += 1) {
        const start = schedules[index].match.index + schedules[index].match[0].length;
        const end = schedules[index + 1]?.match.index ?? Math.min(plainBody.length, start + 240);
        const scheduleText = plainBody.slice(start, end);
        for (const match of scheduleText.matchAll(/\b([A-Z0-9]{2,15}(?:USDT|USDC))\b/g)) {
          pairSet.add(match[1]);
        }
      }
      for (const href of links) {
        const contract = href.match(/\/futures\/([A-Z0-9]{3,20})(?:[/?#]|$)/i);
        if (contract) pairSet.add(contract[1].toUpperCase());
      }

      const publishedAt = article.releaseDate
        ? new Date(Number(article.releaseDate)).toISOString()
        : null;

      const eventTime = scheduledAt ? Date.parse(scheduledAt) : Date.parse(publishedAt || 0);
      if (scheduledAt ? eventTime < Date.now() : eventTime < Date.now() - 14 * 24 * 60 * 60 * 1000) continue;

      events.push({
        id: article.code || String(article.id),
        title,
        type: isDelisting ? "delisting" : isFutures ? "futures_listing" : "spot_listing",
        market: isFutures ? "Futures" : isMargin ? "Margin" : "Spot",
        pairs: [...pairSet].slice(0, 20),
        scheduledAt,
        publishedAt,
        url: `https://www.binance.com/en/support/announcement/detail/${article.code || article.id}`,
      });
    }

    events.sort((a, b) => {
      const aTime = a.scheduledAt ? Date.parse(a.scheduledAt) : Date.parse(a.publishedAt || 0);
      const bTime = b.scheduledAt ? Date.parse(b.scheduledAt) : Date.parse(b.publishedAt || 0);
      return aTime - bTime;
    });

    return res.status(200).json({
      source: "Binance official announcements",
      updatedAt: new Date().toISOString(),
      events
    });
  } catch (error) {
    console.error("Binance announcement fetch failed:", error);
    return res.status(502).json({
      source: "Binance official announcements",
      updatedAt: new Date().toISOString(),
      events: [],
      error: "Binance CMS мэдээлэл татаж чадсангүй"
    });
  }
}
