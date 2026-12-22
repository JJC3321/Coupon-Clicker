const OVERLAY_ID = "offer-clicker-overlay";

export interface Overlay {
  setMessage(message: string): void;
  stopped(): boolean;
  /** Shows the result; `keepOpen` leaves it up until the user closes it. */
  finish(message: string, keepOpen?: boolean): void;
}

export function showOfferOverlay(title: string): Overlay {
  removeOfferOverlay();
  const overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.style.cssText =
    "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:2147483647;display:flex;align-items:center;justify-content:center;";

  const modal = document.createElement("div");
  modal.style.cssText =
    "background:#fff;color:#111;padding:32px 48px;border-radius:12px;text-align:center;font-family:sans-serif;box-shadow:0 4px 24px rgba(0,0,0,0.3);max-width:420px;";

  const heading = document.createElement("h2");
  heading.style.cssText = "margin:0 0 12px;font-size:20px;";
  heading.textContent = title;

  const message = document.createElement("p");
  message.style.cssText = "margin:0 0 16px;color:#555;font-size:14px;";
  message.textContent = "Please wait and do not click anything or navigate away.";

  const button = document.createElement("button");
  button.style.cssText =
    "padding:8px 20px;font-size:14px;cursor:pointer;border:none;border-radius:8px;background:#ef4444;color:#fff;";
  button.textContent = "Stop";

  let stopped = false;
  button.onclick = () => {
    stopped = true;
    button.disabled = true;
    button.textContent = "Stopping...";
  };

  modal.append(heading, message, button);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  return {
    setMessage: (text) => (message.textContent = text),
    stopped: () => stopped,
    finish(text, keepOpen) {
      heading.textContent = "Finished";
      message.textContent = text;
      button.disabled = false;
      button.textContent = "Close";
      button.style.background = "#667eea";
      button.onclick = () => overlay.remove();
      if (!keepOpen) setTimeout(() => overlay.remove(), 5000);
    },
  };
}

export function removeOfferOverlay() {
  document.getElementById(OVERLAY_ID)?.remove();
}
