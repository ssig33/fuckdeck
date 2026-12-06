import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Account, MastodonStatus, ConnectionStatus } from "../types";
import { getHomeTimeline } from "../utils/api";
import { useAccounts } from "./useAccounts";

const POLL_INTERVAL = 60000;
const MAX_RECENT_STATUSES = 200;
const PAGE_SIZE = 40;
// Rows re-render on every streamed status; without a pause a failing page is refetched each time.
const LOAD_OLDER_RETRY_DELAY = 30000;

interface UseTimelineResult {
  statuses: MastodonStatus[];
  isLoading: boolean;
  isLoadingOlder: boolean;
  hasMore: boolean;
  error: string | null;
  refresh: () => void;
  loadOlder: () => void;
  trimOlder: () => void;
  connectionStatus: ConnectionStatus;
}

export function useTimeline(account: Account): UseTimelineResult {
  const { streamingStatuses, connectionStatuses, deletedStatusIds } = useAccounts();
  const [pollingStatuses, setPollingStatuses] = useState<MastodonStatus[]>([]);
  const [olderStatuses, setOlderStatuses] = useState<MastodonStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latestIdRef = useRef<string | null>(null);
  const oldestIdRef = useRef<string | null>(null);
  const isLoadingOlderRef = useRef(false);
  const loadOlderFailedAtRef = useRef<number | null>(null);
  const pollIntervalRef = useRef<number | null>(null);

  const connectionStatus = connectionStatuses.get(account.id) || 'connecting';
  const streamStatuses = streamingStatuses.get(account.id) || [];
  const deletedIds = deletedStatusIds.get(account.id);

  const statuses = useMemo(() => {
    const statusMap = new Map<string, MastodonStatus>();

    [...streamStatuses, ...pollingStatuses, ...olderStatuses].forEach(status => {
      if (!statusMap.has(status.id) && !deletedIds?.has(status.id)) {
        statusMap.set(status.id, status);
      }
    });

    return Array.from(statusMap.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [streamStatuses, pollingStatuses, olderStatuses, deletedIds]);

  useEffect(() => {
    if (statuses.length > 0) {
      oldestIdRef.current = statuses[statuses.length - 1].id;
    }
  }, [statuses]);

  const fetchTimeline = useCallback(
    async (sinceId?: string) => {
      try {
        const newStatuses = await getHomeTimeline(account, {
          sinceId,
          limit: PAGE_SIZE,
        });

        if (newStatuses.length > 0) {
          // A full page may not reach back to sinceId; merging would leave a gap.
          if (sinceId && newStatuses.length < PAGE_SIZE) {
            setPollingStatuses((prev) =>
              [...newStatuses, ...prev].slice(0, MAX_RECENT_STATUSES)
            );
          } else {
            setPollingStatuses(newStatuses);
            setOlderStatuses([]);
            setHasMore(true);
          }
          latestIdRef.current = newStatuses[0].id;
        }

        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load timeline");
      } finally {
        setIsLoading(false);
      }
    },
    [account]
  );

  const loadOlder = useCallback(async () => {
    if (isLoadingOlderRef.current || !hasMore || !oldestIdRef.current) {
      return;
    }
    const failedAt = loadOlderFailedAtRef.current;
    if (failedAt !== null && Date.now() - failedAt < LOAD_OLDER_RETRY_DELAY) {
      return;
    }

    isLoadingOlderRef.current = true;
    setIsLoadingOlder(true);

    try {
      const older = await getHomeTimeline(account, {
        maxId: oldestIdRef.current,
        limit: PAGE_SIZE,
      });

      loadOlderFailedAtRef.current = null;
      if (older.length > 0) {
        setOlderStatuses((prev) => [...prev, ...older]);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      loadOlderFailedAtRef.current = Date.now();
      setError(err instanceof Error ? err.message : "Failed to load older statuses");
    } finally {
      isLoadingOlderRef.current = false;
      setIsLoadingOlder(false);
    }
  }, [account, hasMore]);

  const trimOlder = useCallback(() => {
    setOlderStatuses((prev) => (prev.length > 0 ? [] : prev));
    setHasMore(true);
  }, []);

  const refresh = useCallback(() => {
    setIsLoading(true);
    fetchTimeline();
  }, [fetchTimeline]);

  useEffect(() => {
    fetchTimeline(latestIdRef.current ?? undefined);

    if (connectionStatus === 'streaming') {
      if (pollIntervalRef.current !== null) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    } else {
      if (pollIntervalRef.current === null) {
        pollIntervalRef.current = window.setInterval(() => {
          fetchTimeline(latestIdRef.current ?? undefined);
        }, POLL_INTERVAL);
      }
    }

    return () => {
      if (pollIntervalRef.current !== null) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [account.instance, account.accessToken, connectionStatus, fetchTimeline]);

  return {
    statuses,
    isLoading,
    isLoadingOlder,
    hasMore,
    error,
    refresh,
    loadOlder,
    trimOlder,
    connectionStatus,
  };
}
