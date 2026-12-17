import { useQuery } from "@tanstack/react-query";
import { userApi } from "../api/admin";
import { useAuthStore } from "../stores/authStore";
import type { User } from "../types";

// Stable empty list so consumers' memo deps don't change while loading.
const EMPTY_USERS: User[] = [];

/**
 * Org-wide user list (up to 1000) used to resolve user ids to names,
 * departments and phones. Server data lives in React Query; it replaces the
 * former Redux usersSlice. Keyed under ["users"] so invalidating that prefix
 * (e.g. after a user is edited) refreshes it too, and keyed by the signed-in
 * user so a different login never sees the previous session's list.
 */
export function useAllUsers() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id);

  const query = useQuery({
    queryKey: ["users", "all", userId],
    queryFn: async () => {
      const response = await userApi.list(1, 1000);
      return response.data || [];
    },
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  return {
    users: query.data ?? EMPTY_USERS,
    isLoading: query.isLoading,
    error: query.error,
  };
}
