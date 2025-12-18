# COMC Chrome Extension  
_Auto-Pricing & Auto-Add to Shipment_

![extension-banner](images/logo.png)

### What it does
1. **Auto-Add to Shipment**  
   * Finds every card whose status row shows  
     * **Asking Price Not Set** **or**  
     * **Not For Sale**  
   * Calls the site’s `FlagToShip(ID)` function on each item – no more clicking hundreds of “Add to Shipment” links.

2. **Auto-Pricing**  
   * Optionally sets each card’s asking price **$0.02 below** the current list (beta feature).

3. **Popup Controls**  
   * Shows a live **Items Found** counter.  
   * **Start** button begins the batch; **Stop** halts anytime.

4. **CSP-safe implementation**  
   * Uses `chrome.scripting.executeScript` in the page’s **MAIN** world (no inline scripts, no `javascript:` URLs).

---

## Installation

1. 🔗 Get it from the [Chrome Web Store](#) (or download the ZIP from Releases).  
2. Click **Add to Chrome** → **Add extension**.  
3. Pin the icon for quick access.

> _Developer build:_  
> `chrome://extensions` → **Load unpacked** → choose this folder.

---

## Usage

1. Navigate to your **Manage Inventory** page on COMC.  
2. Click the extension icon.  
3. The popup instantly counts eligible items (Asking Price Not Set / Not For Sale).  
4. Press **Start Adding to Shipment** – the extension will flag each card, one per second.  
5. Press **Stop** to pause.

---

## Permissions

| Permission | Why it’s needed |
|------------|-----------------|
| `activeTab` | Run code in the current COMC tab. |
| `scripting` | Inject code into the page to call `FlagToShip(...)`. |
| `host_permissions` (`*://*.comc.com/*`) | Access COMC pages only. |

_No browsing history, no external calls._

---

## Contribute

Pull requests and issues welcome!  
Clone, hack, and submit a PR.

```bash
git clone https://github.com/<your-user>/COMC-Chrome-Extension.git
cd COMC-Chrome-Extension
npm install   # if you add build tooling
