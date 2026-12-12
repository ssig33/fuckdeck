import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { ComposeForm } from "./ComposeForm";
import { Account } from "../types";
import { postStatus, uploadMedia } from "../utils/api";

let accounts: Account[] = [];

vi.mock("../hooks/useAccounts", () => ({ useAccounts: () => ({ accounts }) }));
vi.mock("../utils/api", () => ({
  postStatus: vi.fn(),
  uploadMedia: vi.fn(),
  getInstanceLimits: vi.fn(),
}));

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  // Mantine's autosize Textarea listens for font loads.
  Object.defineProperty(document, "fonts", {
    value: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
  });
  Element.prototype.scrollIntoView = vi.fn();
  URL.createObjectURL = vi.fn((file: Blob) => `blob:${(file as File).name}`);
  URL.revokeObjectURL = vi.fn();
});

function makeAccount(id: string): Account {
  return {
    id,
    instance: `${id}.example.com`,
    accessToken: "token",
    clientId: "client",
    clientSecret: "secret",
    user: null,
    limits: { maxCharacters: 500, maxMediaAttachments: 4 },
  };
}

const accountA = makeAccount("a");
const accountB = makeAccount("b");

beforeEach(() => {
  localStorage.clear();
  accounts = [accountA, accountB];
  vi.mocked(postStatus).mockReset();
  vi.mocked(uploadMedia)
    .mockReset()
    .mockImplementation(async (account, file) => ({
      id: `${account.id}-media`,
      type: "image",
      url: "",
      preview_url: "",
      description: file.name,
    }));
});

afterEach(cleanup);

const form = () => (
  <MantineProvider env="test">
    <ComposeForm />
  </MantineProvider>
);

const textarea = () => screen.getByPlaceholderText("What's on your mind?");

const accountInput = () =>
  screen.getByRole<HTMLInputElement>("combobox", { name: "Account" });

function selectAccount(account: Account) {
  fireEvent.click(accountInput());
  fireEvent.click(screen.getByRole("option", { name: `@...@${account.instance}` }));
}

async function attachImage() {
  const file = new File(["x"], "x.png", { type: "image/png" });
  fireEvent.paste(textarea(), {
    clipboardData: { items: [{ type: "image/png", getAsFile: () => file }] },
  });
  await screen.findByText("Add image (1/4)");
  await waitFor(() => expect(uploadMedia).toHaveBeenCalled());
}

async function post() {
  fireEvent.change(textarea(), { target: { value: "hello" } });
  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Post" });
  await waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.click(button);
  await waitFor(() => expect(postStatus).toHaveBeenCalled());
  return vi.mocked(postStatus).mock.calls[0];
}

describe("ComposeForm", () => {
  it("posts with the attached media", async () => {
    render(form());
    await attachImage();

    const [account, options] = await post();
    expect(account.id).toBe("a");
    expect(options.media_ids).toEqual(["a-media"]);
  });

  it("does not post media uploaded with another account", async () => {
    render(form());
    await attachImage();
    selectAccount(accountB);

    const [account, options] = await post();
    expect(account.id).toBe("b");
    expect(options.media_ids).toBeUndefined();
  });

  it("keeps the account and its media when the selected account is picked again", async () => {
    render(form());
    selectAccount(accountB);
    await attachImage();
    selectAccount(accountB);

    const [account, options] = await post();
    expect(account.id).toBe("b");
    expect(options.media_ids).toEqual(["b-media"]);
  });

  it("selects another account when the selected one is removed", async () => {
    const { rerender } = render(form());
    await attachImage();

    accounts = [accountB];
    rerender(form());

    const [account, options] = await post();
    expect(account.id).toBe("b");
    expect(options.media_ids).toBeUndefined();
  });
});
