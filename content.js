chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.command === "startProcess") {
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      startFlaggingAll();
    } else {
      document.addEventListener('DOMContentLoaded', startFlaggingAll);
    }
  }

  // Optional: auto-price + list (kept here in case you decide to wire popup -> content script later)
  if (request.command === "autoPrice") {
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      startAutoPriceAll();
    } else {
      document.addEventListener('DOMContentLoaded', startAutoPriceAll);
    }
  }
});

function startFlaggingAll() {
  // Get all links that invoke FlagToShip(...)
  const allLinks = document.querySelectorAll('a[href^="javascript:FlagToShip("]');
  if (allLinks.length === 0) {
    console.log('No "FlagToShip" links found on the page.');
    return;
  }

  // Extract IDs from the href attribute
  const ids = Array.from(allLinks).map(link => {
    const href = link.getAttribute('href');
    // href looks like: javascript:FlagToShip(230725178)
    const match = href.match(/FlagToShip\((\d+)\)/);
    return match ? match[1] : null;
  }).filter(id => id !== null);

  if (ids.length === 0) {
    console.log('No valid IDs found for FlagToShip.');
    return;
  }

  console.log(`Found ${ids.length} items to flag for shipment.`);

  // Recursively process each ID
  let index = 0;
  function processNext() {
    if (index < ids.length) {
      const currentId = ids[index];
      console.log(`Flagging item ${index + 1} of ${ids.length} (ID: ${currentId})`);
      
      // Call FlagToShip in page context
      runInPageContext(`FlagToShip(${currentId});`);

      index++;
      setTimeout(processNext, 1000); // Wait a second before processing the next
    } else {
      console.log('All items have been flagged for shipment!');
    }
  }

  processNext();
}

function startAutoPriceAll() {
  // Find rows with default $0.00 asking price and an Add to Shipment action (meaning: not shipped)
  const rows = Array.from(document.querySelectorAll('tr'));
  const items = [];

  const parseLowCentsFromRange = (text) => {
    if (!text) return null;
    const m = text.match(/\$\s*(\d+(?:\.\d{2})?)/);
    if (!m) return null;
    const dollars = Number(m[1]);
    if (Number.isNaN(dollars)) return null;
    return Math.round(dollars * 100);
  };

  for (const row of rows) {
    const ap = row.querySelector('input[id^="AP"][type="text"]');
    if (!ap) continue;

    const idMatch = ap.id.match(/^AP(\d+)$/);
    if (!idMatch) continue;
    const itemId = idMatch[1];

    const li = row.querySelector(`#LI_SI${itemId} a`);
    const hasAddToShipment = !!(li && li.textContent && li.textContent.trim() === 'Add to Shipment');
    if (!hasAddToShipment) continue;

    if ((ap.value || '').trim() !== '$0.00') continue;

    const goingRateLink = row.querySelector('.goingRate a');
    if (!goingRateLink) continue;

    const lowCents = parseLowCentsFromRange(goingRateLink.textContent);
    if (lowCents === null) continue;

    const key = goingRateLink.getAttribute('href') || `item:${itemId}`;
    items.push({ itemId, key, lowCents });
  }

  // compute 2¢ under market per unique key
  const targetByKey = new Map();
  for (const it of items) {
    if (!targetByKey.has(it.key)) {
      const low = Number(it.lowCents);
      const target = (low <= 2) ? low : (low - 2);
      targetByKey.set(it.key, target);
    }
  }

  console.log(`Auto-price: ${items.length} items, ${targetByKey.size} unique cards.`);

  let idx = 0;
  const format = (c) => `$${(c / 100).toFixed(2)}`;

  const next = () => {
    if (idx >= items.length) {
      console.log('Auto-price done.');
      return;
    }
    const { itemId, key } = items[idx];
    const cents = targetByKey.get(key);

    const priceStr = format(cents);
    // Set value + save via page context.
    runInPageContext(`(function(){
      var ap = document.getElementById('AP${itemId}');
      if (!ap) return;
      if ((ap.value||'').trim() !== '$0.00') return;
      ap.value = '${priceStr}';
      if (typeof SavePrice === 'function') { SavePrice(${itemId}); return; }
      var sp = document.getElementById('SP${itemId}');
      if (sp) sp.click();
    })();`);

    idx++;
    setTimeout(next, 900);
  };

  next();
}

/**
 * Injects a script into the page context to run code as if it were part of the page.
 * This allows calling page-defined functions like FlagToShip(...).
 */
function runInPageContext(code) {
  const script = document.createElement('script');
  script.textContent = code;
  (document.head || document.documentElement).appendChild(script);
  script.remove();
}
