import {
	isNotificationAction,
	NotificationKind,
	type NotificationAction,
} from "@/shared/lib/notification-messages";

export type ActionFeedback = {
	kind: NotificationKind;
	action: NotificationAction;
};
const eventName = "nexus:action-feedback";

export function notifyAction(feedback: ActionFeedback): void {
	window.dispatchEvent(
		new CustomEvent<ActionFeedback>(eventName, { detail: feedback }),
	);
}

export function subscribeActionFeedback(
	listener: (feedback: ActionFeedback) => void,
): () => void {
	const handle = (event: Event) => {
		if (event instanceof CustomEvent) {
			const detail: unknown = event.detail;
			if (
				typeof detail === "object" &&
				detail !== null &&
				"kind" in detail &&
				"action" in detail &&
				(detail.kind === NotificationKind.Success ||
					detail.kind === NotificationKind.Error) &&
				isNotificationAction(detail.action)
			) {
				listener({ kind: detail.kind, action: detail.action });
			}
		}
	};
	window.addEventListener(eventName, handle);
	return () => window.removeEventListener(eventName, handle);
}
