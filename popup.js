let currentTabId = null;

document.addEventListener("DOMContentLoaded", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTabId = tab?.id ?? null;

  document.getElementById("startShipBtn").addEventListener("click", startShipProcess);
  document.getElementById("startSellBtn").addEventListener("click", startSellProcess);
  document.getElementById("stopBtn").addEventListener("click", stopAll);

  refreshCounts();
});

async function refreshCounts() {
  if (!currentTabId) return;

  const shipRes = await chrome.scripting.executeScript({
    target: { tabId: currentTabId },
    world: "MAIN",
    func: () =>
      Array.from(document.querySelectorAll("li[id^='LI_SI'] a"))
        .filter(a => a.textContent.trim() === "Add to Shipment").length
  });
  document.getElementById("shipCount").textContent = shipRes?.[0]?.result ?? "0";

  const sellRes = await chrome.scripting.executeScript({
    target: { tabId: currentTabId },
    world: "MAIN",
    func: () => {
      const rows = Array.from(document.querySelectorAll("input[id^='ROW']"));
      let c = 0;
      for (const r of rows) {
        const id = r.value;
        const ap = document.querySelector(`#AP${id}`);
        const ship = document.querySelector(`#LI_SI${id} a`);
        if (
          ap &&
          ap.value === "$0.00" &&
          ship &&
          ship.textContent.trim() === "Add to Shipment"
        ) c++;
      }
      return c;
    }
  });
  document.getElementById("sellCount").textContent = sellRes?.[0]?.result ?? "0";
}

async function stopAll() {
  if (!currentTabId) return;
  await chrome.scripting.executeScript({
    target: { tabId: currentTabId },
    world: "MAIN",
    func: () => { window.__comcStopRequested = true; }
  });
}

/* ---------------- SHIP ---------------- */

async function startShipProcess() {
  if (!currentTabId) return;

  await chrome.scripting.executeScript({
    target: { tabId: currentTabId },
    world: "MAIN",
    func: () => {
      window.__comcStopRequested = false;

      const ids = Array.from(document.querySelectorAll("li[id^='LI_SI'] a"))
        .filter(a => a.textContent.trim() === "Add to Shipment")
        .map(a => Number(a.href.match(/\((\d+)\)/)?.[1]))
        .filter(Boolean);

      let i = 0;
      const tick = () => {
        if (window.__comcStopRequested || i >= ids.length) return;
        FlagToShip(ids[i++]);
        setTimeout(tick, 900);
      };
      tick();
    }
  });
}

/* ---------------- SELL ---------------- */

async function startSellProcess() {
  if (!currentTabId) return;

  await chrome.scripting.executeScript({
    target: { tabId: currentTabId },
    world: "MAIN",
    func: () => {
      window.__comcStopRequested = false;

      const LOW_CONFIRM = "Click Save Price again";

      const parseLow = txt =>
        Math.round(Number(txt.match(/\$([\d.]+)/)?.[1]) * 100);

      const fmt = c => `$${(c / 100).toFixed(2)}`;

      const rows = Array.from(document.querySelectorAll("input[id^='ROW']"));

      const groups = new Map();

      for (const r of rows) {
        const id = r.value;
        const ap = document.querySelector(`#AP${id}`);
        const ship = document.querySelector(`#LI_SI${id} a`);
        if (!ap || ap.value !== "$0.00") continue;
        if (!ship || ship.textContent.trim() !== "Add to Shipment") continue;

        const row = r.closest("td")?.closest("tr");
        const a = row?.querySelector(".goingRate a");
        if (!a) continue;

        const low = parseLow(a.textContent);
        if (!Number.isFinite(low)) continue;

        const tgt = low <= 2 ? low : low - 2;
        const key = a.href;
        if (!groups.has(key)) groups.set(key, { tgt, ids: [] });
        groups.get(key).ids.push(Number(id));
      }

      const work = [];
      groups.forEach(g =>
        g.ids.forEach(id => work.push({ id, tgt: g.tgt }))
      );

      let i = 0;

      const saveOnce = id => {
        try { SavePrice(id); }
        catch { document.querySelector(`#SP${id}`)?.click(); }
      };

      const tick = () => {
        if (window.__comcStopRequested || i >= work.length) return;

        const { id, tgt } = work[i];
        const ap = document.querySelector(`#AP${id}`);
        if (!ap || ap.value !== "$0.00") {
          i++; return setTimeout(tick, 200);
        }

        ap.value = fmt(tgt);
        saveOnce(id);

        // ⏱️ wait 1400ms before checking confirmation text
        setTimeout(() => {
          const status = document.querySelector(`#IS${id}`)?.innerText || "";
          if (status.includes(LOW_CONFIRM)) {
            saveOnce(id); // second click confirm
          }
          i++;
          setTimeout(tick, 900);
        }, 1400);
      };

      tick();
    }
  });
}
