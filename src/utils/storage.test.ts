import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  loadStoredData,
  saveStoredData,
  getAccounts,
  saveAccounts,
  getPendingAuth,
  savePendingAuth,
  clearPendingAuth,
  getShowUnifiedTimeline,
  saveShowUnifiedTimeline,
  getShowUnifiedLocalTimeline,
  saveShowUnifiedLocalTimeline,
  getDefaultVisibility,
  saveDefaultVisibility,
  getSidebarCollapsed,
  saveSidebarCollapsed,
} from "./storage";
import type { Account, PendingAuth, StoredData } from "../types";

const mockLocalStorage = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(globalThis, "localStorage", { value: mockLocalStorage });

describe("storage", () => {
  beforeEach(() => {
    mockLocalStorage.clear();
    vi.clearAllMocks();
  });

  describe("loadStoredData / saveStoredData", () => {
    it("returns default data when localStorage is empty", () => {
      const data = loadStoredData();
      expect(data).toEqual({ accounts: [], pendingAuth: null });
    });

    it("saves and loads data correctly", () => {
      const testData: StoredData = {
        accounts: [
          {
            id: "1",
            instance: "mastodon.social",
            accessToken: "token123",
            clientId: "client1",
            clientSecret: "secret1",
            user: null,
          },
        ],
        pendingAuth: null,
      };

      saveStoredData(testData);
      const loaded = loadStoredData();
      expect(loaded).toEqual(testData);
    });
  });

  describe("getAccounts / saveAccounts", () => {
    it("returns empty array when no accounts exist", () => {
      const accounts = getAccounts();
      expect(accounts).toEqual([]);
    });

    it("saves and retrieves accounts", () => {
      const accounts: Account[] = [
        {
          id: "1",
          instance: "mastodon.social",
          accessToken: "token1",
          clientId: "client1",
          clientSecret: "secret1",
          user: null,
        },
        {
          id: "2",
          instance: "mstdn.jp",
          accessToken: "token2",
          clientId: "client2",
          clientSecret: "secret2",
          user: null,
        },
      ];

      saveAccounts(accounts);
      const loaded = getAccounts();
      expect(loaded).toEqual(accounts);
    });
  });

  describe("pendingAuth", () => {
    it("returns null when no pending auth exists", () => {
      const pending = getPendingAuth();
      expect(pending).toBeNull();
    });

    it("saves and retrieves pending auth", () => {
      const auth: PendingAuth = {
        instance: "mastodon.social",
        clientId: "client1",
        clientSecret: "secret1",
      };

      savePendingAuth(auth);
      const loaded = getPendingAuth();
      expect(loaded).toEqual(auth);
    });

    it("clears pending auth", () => {
      const auth: PendingAuth = {
        instance: "mastodon.social",
        clientId: "client1",
        clientSecret: "secret1",
      };

      savePendingAuth(auth);
      clearPendingAuth();
      const loaded = getPendingAuth();
      expect(loaded).toBeNull();
    });
  });

  describe("unified timeline flags", () => {
    it("are hidden by default", () => {
      expect(getShowUnifiedTimeline()).toBe(false);
      expect(getShowUnifiedLocalTimeline()).toBe(false);
    });

    it("are saved independently of each other", () => {
      saveShowUnifiedTimeline(true);
      expect(getShowUnifiedTimeline()).toBe(true);
      expect(getShowUnifiedLocalTimeline()).toBe(false);

      saveShowUnifiedLocalTimeline(true);
      saveShowUnifiedTimeline(false);
      expect(getShowUnifiedTimeline()).toBe(false);
      expect(getShowUnifiedLocalTimeline()).toBe(true);
    });
  });

  describe("getDefaultVisibility / saveDefaultVisibility", () => {
    it("returns null when nothing is saved", () => {
      expect(getDefaultVisibility("account1")).toBeNull();
    });

    it("keeps a separate visibility per account", () => {
      saveDefaultVisibility("account1", "unlisted");
      saveDefaultVisibility("account2", "private");
      saveDefaultVisibility("account1", "direct");

      expect(getDefaultVisibility("account1")).toBe("direct");
      expect(getDefaultVisibility("account2")).toBe("private");
      expect(getDefaultVisibility("account3")).toBeNull();
    });

    it("returns null when the stored value is not valid JSON", () => {
      mockLocalStorage.setItem("fuckdeck_visibility", "not json");
      expect(getDefaultVisibility("account1")).toBeNull();
    });
  });

  describe("getSidebarCollapsed / saveSidebarCollapsed", () => {
    it("is expanded by default", () => {
      expect(getSidebarCollapsed()).toBe(false);
    });

    it("saves and loads the collapsed state", () => {
      saveSidebarCollapsed(true);
      expect(getSidebarCollapsed()).toBe(true);
      saveSidebarCollapsed(false);
      expect(getSidebarCollapsed()).toBe(false);
    });
  });
});
