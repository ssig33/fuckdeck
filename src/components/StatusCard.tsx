import { useMemo, useReducer, useState } from "react";
import { BORDER } from "./styles";
import { Card, Group, Avatar, Text, Stack, Image, Box, Anchor, ActionIcon } from "@mantine/core";
import { Account, MastodonStatus, MediaAttachment } from "../types";
import { statusAction } from "../utils/api";
import { extractGyazoIds } from "../utils/gyazo";
import { emojifyHtml } from "../utils/emoji";
import { EmojiText } from "./EmojiText";
import { ReplyModal } from "./ReplyModal";
import { MediaModal } from "./MediaModal";
import { GyazoImage } from "./GyazoImage";

interface StatusCardProps {
  status: MastodonStatus;
  /** The account the status was fetched with; actions are taken as it. */
  account: Account;
  showVia?: boolean;
}

interface ReplyTarget {
  status: MastodonStatus;
  sourceInstance: string;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleString();
}

export function StatusCard({ status, account, showVia }: StatusCardProps) {
  const displayStatus = status.reblog ?? status;
  const isReblog = status.reblog !== null;
  // The list reuses a row for another status when it shifts. Favourites and
  // boosts are therefore kept on the status itself, not in the row's state,
  // and the modals remember what they were opened for.
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [replyModalOpened, setReplyModalOpened] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [mediaModalOpened, setMediaModalOpened] = useState(false);
  const [openedMedia, setOpenedMedia] = useState<MediaAttachment[] | null>(null);
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);

  const handleFavourite = async () => {
    try {
      if (displayStatus.favourited) {
        await statusAction(account, displayStatus.id, "unfavourite");
        displayStatus.favourited = false;
      } else {
        await statusAction(account, displayStatus.id, "favourite");
        displayStatus.favourited = true;
      }
      rerender();
    } catch (e) {
      console.error("Failed to toggle favourite:", e);
    }
  };

  const handleReblog = async () => {
    try {
      if (displayStatus.reblogged) {
        await statusAction(account, displayStatus.id, "unreblog");
        displayStatus.reblogged = false;
      } else {
        await statusAction(account, displayStatus.id, "reblog");
        displayStatus.reblogged = true;
      }
      rerender();
    } catch (e) {
      console.error("Failed to toggle reblog:", e);
    }
  };

  const handleReply = () => {
    setReplyTarget({ status: displayStatus, sourceInstance: account.instance });
    setReplyModalOpened(true);
  };

  const handleCloseReply = () => {
    setReplyModalOpened(false);
    setReplyTarget(null);
  };

  const handleMediaClick = (index: number) => {
    setOpenedMedia(displayStatus.media_attachments);
    setSelectedMediaIndex(index);
    setMediaModalOpened(true);
  };

  const gyazoIds = useMemo(
    () => extractGyazoIds(displayStatus.content),
    [displayStatus.content]
  );

  const contentHtml = useMemo(
    () => emojifyHtml(displayStatus.content, displayStatus.emojis),
    [displayStatus.content, displayStatus.emojis]
  );

  return (
    <Card p="sm" style={{ borderBottom: BORDER }} radius={0}>
      {showVia && (
        <Text size="xs" c="dimmed" mb={4}>
          via @{account.user?.username ?? "?"}@{account.instance}
        </Text>
      )}
      {isReblog && (
        <Text size="xs" c="dimmed" mb="xs">
          <EmojiText
            text={status.account.display_name || status.account.username}
            emojis={status.account.emojis}
          />{" "}
          reblogged
        </Text>
      )}
      <Group align="flex-start" gap="sm">
        <Anchor href={displayStatus.account.url} target="_blank" rel="noopener noreferrer">
          <Avatar src={displayStatus.account.avatar} radius="xl" size="md" />
        </Anchor>
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Group gap="xs">
            <Text size="sm" fw={600}>
              <EmojiText
                text={displayStatus.account.display_name || displayStatus.account.username}
                emojis={displayStatus.account.emojis}
              />
            </Text>
            <Text size="xs" c="dimmed">
              @{displayStatus.account.acct}
            </Text>
          </Group>
          <Group gap="xs">
            <Text size="xs" c="dimmed">
              {displayStatus.visibility === "public" && "🌐"}
              {displayStatus.visibility === "unlisted" && "🔓"}
              {displayStatus.visibility === "private" && "🔒"}
              {displayStatus.visibility === "direct" && "✉️"}
            </Text>
            <Anchor
              href={displayStatus.url}
              target="_blank"
              rel="noopener noreferrer"
              size="xs"
              c="dimmed"
            >
              {formatDate(displayStatus.created_at)}
            </Anchor>
            <ActionIcon
              variant="subtle"
              size="xs"
              color="gray"
              onClick={handleReply}
            >
              💬
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              size="xs"
              color={displayStatus.favourited ? "yellow" : "gray"}
              onClick={handleFavourite}
            >
              {displayStatus.favourited ? "★" : "☆"}
            </ActionIcon>
{(displayStatus.visibility === "public" || displayStatus.visibility === "unlisted") && (
              <ActionIcon
                variant="subtle"
                size="xs"
                color={displayStatus.reblogged ? "green" : "gray"}
                onClick={handleReblog}
              >
                🔁
              </ActionIcon>
            )}
          </Group>
          {displayStatus.spoiler_text && (
            <Text size="sm" c="yellow">
              CW: <EmojiText text={displayStatus.spoiler_text} emojis={displayStatus.emojis} />
            </Text>
          )}
          <Box
            style={{ wordBreak: "break-word" }}
            dangerouslySetInnerHTML={{ __html: contentHtml }}
          />
          {displayStatus.media_attachments.length > 0 && (
            <Group gap="xs" mt="xs">
              {displayStatus.media_attachments.map((media, index) => (
                <Image
                  key={media.id}
                  src={media.preview_url}
                  alt={media.description ?? ""}
                  w={100}
                  h={100}
                  fit="cover"
                  radius="sm"
                  onClick={() => handleMediaClick(index)}
                  style={{ cursor: "pointer" }}
                />
              ))}
            </Group>
          )}
          {gyazoIds.length > 0 && (
            <Group gap="xs" mt="xs">
              {gyazoIds.map((id) => (
                <GyazoImage key={id} gyazoId={id} />
              ))}
            </Group>
          )}
        </Stack>
      </Group>
      <ReplyModal
        opened={replyModalOpened}
        onClose={handleCloseReply}
        replyTo={replyTarget?.status ?? null}
        sourceInstance={replyTarget?.sourceInstance ?? account.instance}
      />
      <MediaModal
        opened={mediaModalOpened}
        onClose={() => setMediaModalOpened(false)}
        media={openedMedia ?? displayStatus.media_attachments}
        initialIndex={selectedMediaIndex}
      />
    </Card>
  );
}
