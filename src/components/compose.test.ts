import { describe, it, expect } from "vitest";
import { isComposeShortcut } from "./compose";

const keydownOn = (target: EventTarget, init: KeyboardEventInit) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, ...init });
  let result = false;
  window.addEventListener("keydown", (e) => (result = isComposeShortcut(e)), { once: true });
  target.dispatchEvent(event);
  return result;
};

describe("isComposeShortcut", () => {
  it("accepts a bare n on the page", () => {
    expect(keydownOn(document.body, { key: "n" })).toBe(true);
  });

  it("ignores n typed into a text field", () => {
    for (const tag of ["input", "textarea"]) {
      const el = document.createElement(tag);
      document.body.appendChild(el);
      expect(keydownOn(el, { key: "n" })).toBe(false);
      el.remove();
    }
  });

  it("ignores n with a modifier and other keys", () => {
    expect(keydownOn(document.body, { key: "n", ctrlKey: true })).toBe(false);
    expect(keydownOn(document.body, { key: "n", metaKey: true })).toBe(false);
    expect(keydownOn(document.body, { key: "N", shiftKey: true })).toBe(false);
    expect(keydownOn(document.body, { key: "m" })).toBe(false);
  });
});
