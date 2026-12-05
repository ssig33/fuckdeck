import { Box, Group, Text, ActionIcon, Loader, Badge } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { BORDER } from "./styles";
import { List, RowComponentProps, useDynamicRowHeight } from "react-window";
import { useAccounts } from "../hooks/useAccounts";
import { useNotifications } from "../hooks/useNotifications";
import { NotificationCard } from "./NotificationCard";
import { UnifiedNotification } from "../types";

interface RowProps {
  notifications: UnifiedNotification[];
}

function Row({ index, style, notifications }: RowComponentProps<RowProps>) {
  const item = notifications[index];
  return (
    <div style={style}>
      <NotificationCard unified={item} />
    </div>
  );
}

export function NotificationColumn() {
  const { accounts } = useAccounts();
  const { notifications, isLoading, errors, refresh, connectionStatuses } =
    useNotifications(accounts);
  const { ref, height } = useElementSize();
  const rowHeight = useDynamicRowHeight({
    defaultRowHeight: 120,
  });

  const getStatusSummary = () => {
    const streaming = Array.from(connectionStatuses.values()).filter(
      (status) => status === 'streaming'
    ).length;
    const polling = Array.from(connectionStatuses.values()).filter(
      (status) => status === 'polling'
    ).length;

    if (streaming === 0 && polling === 0) {
      return null;
    }

    const allStreaming = streaming > 0 && polling === 0;
    const color = allStreaming ? 'green' : 'yellow';
    const text = `${streaming} streaming / ${polling} polling`;

    return <Badge size="xs" color={color} variant="dot">{text}</Badge>;
  };

  return (
    <Box
      style={{
        width: 350,
        minWidth: 350,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        borderRight: BORDER,
      }}
    >
      <Group
        p="sm"
        justify="space-between"
        style={{ borderBottom: BORDER, minHeight: 62 }}
      >
        <Text size="sm" fw={600}>
          Notifications
        </Text>
        <Group gap="xs">
          {getStatusSummary()}
          <ActionIcon variant="subtle" size="sm" onClick={refresh}>
            ↻
          </ActionIcon>
        </Group>
      </Group>

      {errors.size > 0 && (
        <Box p="xs" style={{ backgroundColor: "var(--mantine-color-red-light)" }}>
          <Text size="xs" c="red">
            {errors.size} account(s) failed to load
          </Text>
        </Box>
      )}

      <Box ref={ref} style={{ flex: 1, overflow: "hidden" }}>
        {isLoading && notifications.length === 0 && (
          <Box p="md" style={{ textAlign: "center" }}>
            <Loader size="sm" />
          </Box>
        )}

        {notifications.length === 0 && !isLoading && (
          <Box p="md" style={{ textAlign: "center" }}>
            <Text c="dimmed" size="sm">
              No notifications
            </Text>
          </Box>
        )}

        {notifications.length > 0 && height > 0 && (
          <List
            rowCount={notifications.length}
            rowHeight={rowHeight}
            rowComponent={Row}
            rowProps={{ notifications }}
          />
        )}
      </Box>
    </Box>
  );
}
