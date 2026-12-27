import { MutationCache, QueryClient } from "@tanstack/react-query";
import { notifyAction } from "@/shared/lib/action-feedback";
import {
	isNotificationAction,
	NotificationKind,
	resolveNotificationAction,
} from "@/shared/lib/notification-messages";

export function createQueryClient() {
	return new QueryClient({
		mutationCache: new MutationCache({
			onSuccess: (_data, _variables, _result, mutation) => {
				const action = mutation.meta?.notificationAction;
				if (isNotificationAction(action))
					notifyAction({
						kind: NotificationKind.Success,
						action: resolveNotificationAction(action, _variables),
					});
			},
			onError: (_error, variables, _result, mutation) => {
				const action = mutation.meta?.notificationAction;
				if (isNotificationAction(action))
					notifyAction({
						kind: NotificationKind.Error,
						action: resolveNotificationAction(action, variables),
					});
			},
		}),
		defaultOptions: {
			queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
			mutations: { retry: false },
		},
	});
}
