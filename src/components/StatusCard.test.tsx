import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { StatusCard } from "./StatusCard";
import { Account, MastodonStatus, MediaAttachment } from "../types";
import { statusAction } from "../utils/api";

vi.mock("../utils/api", () => ({ statusAction: vi.fn() }));

vi.mock("./ReplyModal", () => ({
  ReplyModal: ({
    opened,
    replyTo,
    sourceInstance,
  }: {
    opened: boolean;
    replyTo: MastodonStatus | null;
    sourceInstance: string;
  }) =>
    opened && replyTo ? (
      <div data-testid="reply">{`${replyTo.id}@${sourceInstance}`}</div>
    ) : null,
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
});

beforeEach(() => {
  vi.mocked(statusAction).mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

function makeAccount(id: string): Account {
  return {
    id,
    instance: `${id}.example.com`,
    accessToken: "token",
    clientId: "client",
    clientSecret: "secret",
    user: null,
  };
}

function makeMedia(id: string): MediaAttachment {
  return {
    id,
    type: "image",
    url: `https://example.com/${id}.png`,
    preview_url: `https://example.com/${id}-small.png`,
    description: id,
  };
}

function makeStatus(id: string, media: MediaAttachment[] = []): MastodonStatus {
  return {
    id,
    created_at: "2026-01-01T00:00:00Z",
    content: `<p>${id}</p>`,
    account: {
      id: "author",
      username: "author",
      acct: "author",
      display_name: "Author",
      avatar: "",
      avatar_static: "",
      url: "",
      emojis: [],
    },
    reblog: null,
    media_attachments: media,
    favourites_count: 0,
    reblogs_count: 0,
    replies_count: 0,
    uri: `https://example.com/${id}`,
    url: `https://example.com/${id}`,
    spoiler_text: "",
    sensitive: false,
    favourited: false,
    reblogged: false,
    visibility: "public",
    emojis: [],
  };
}

const accountA = makeAccount("a");
const accountB = makeAccount("b");

type Item = [MastodonStatus, Account];

// react-window keys rows by index, so a row is handed another status when the list shifts.
function Rows({ items }: { items: Item[] }) {
  return (
    <MantineProvider env="test">
      {items.map(([status, account], index) => (
        <div key={index} data-testid={`row-${index}`}>
          <StatusCard status={status} account={account} />
        </div>
      ))}
    </MantineProvider>
  );
}

function row(index: number) {
  return within(screen.getByTestId(`row-${index}`));
}

describe("StatusCard", () => {
  it("keeps a favourite on its status when a newer one is inserted above", async () => {
    const one: Item = [makeStatus("1"), accountA];
    const two: Item = [makeStatus("2"), accountA];
    const { rerender } = render(<Rows items={[one, two]} />);

    fireEvent.click(row(0).getByText("☆"));
    await waitFor(() => expect(row(0).queryByText("★")).not.toBeNull());

    rerender(<Rows items={[[makeStatus("3"), accountA], one, two]} />);

    expect(row(0).queryByText("★")).toBeNull();
    expect(row(1).queryByText("★")).not.toBeNull();
    expect(row(2).queryByText("★")).toBeNull();
  });

  it("does not mark another status when the list shifts before the request finishes", async () => {
    let finish = () => {};
    vi.mocked(statusAction).mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      })
    );
    const one: Item = [makeStatus("1"), accountA];
    const two: Item = [makeStatus("2"), accountA];
    const { rerender } = render(<Rows items={[one]} />);

    fireEvent.click(row(0).getByText("☆"));
    rerender(<Rows items={[two, one]} />);
    await act(async () => finish());
    expect(row(0).queryByText("★")).toBeNull();

    rerender(<Rows items={[[makeStatus("3"), accountA], two, one]} />);
    expect(row(1).queryByText("★")).toBeNull();
    expect(row(2).queryByText("★")).not.toBeNull();
  });

  it("keeps a favourite when the row is unmounted and mounted again", async () => {
    const one: Item = [makeStatus("1"), accountA];
    const { rerender } = render(<Rows items={[one]} />);

    fireEvent.click(row(0).getByText("☆"));
    await waitFor(() => expect(row(0).queryByText("★")).not.toBeNull());

    rerender(<Rows items={[]} />);
    rerender(<Rows items={[one]} />);
    expect(row(0).queryByText("★")).not.toBeNull();
  });

  it("undoes a boost made before the list shifted", async () => {
    const one: Item = [makeStatus("1"), accountA];
    const { rerender } = render(<Rows items={[one]} />);

    fireEvent.click(row(0).getByText("🔁"));
    await waitFor(() =>
      expect(statusAction).toHaveBeenLastCalledWith(accountA, "1", "reblog")
    );

    rerender(<Rows items={[[makeStatus("2"), accountA], one]} />);
    fireEvent.click(row(1).getByText("🔁"));
    await waitFor(() =>
      expect(statusAction).toHaveBeenLastCalledWith(accountA, "1", "unreblog")
    );
  });

  it("keeps an open reply on the status and instance it was opened for", () => {
    const one: Item = [makeStatus("1"), accountA];
    const { rerender } = render(<Rows items={[one]} />);

    fireEvent.click(row(0).getByText("💬"));
    rerender(<Rows items={[[makeStatus("2"), accountB], one]} />);

    expect(screen.getByTestId("reply").textContent).toBe("1@a.example.com");
  });

  it("keeps showing the opened media when the list shifts", async () => {
    const one: Item = [makeStatus("1", [makeMedia("m1"), makeMedia("m2")]), accountA];
    const { rerender } = render(<Rows items={[one]} />);

    fireEvent.click(row(0).getByAltText("m2"));
    const shown = () => within(screen.getByRole("dialog")).getByRole("img");
    await waitFor(() => expect(shown().getAttribute("alt")).toBe("m2"));

    rerender(<Rows items={[[makeStatus("2", [makeMedia("other")]), accountA], one]} />);

    expect(shown().getAttribute("alt")).toBe("m2");
  });
});
