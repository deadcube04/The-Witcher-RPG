import { notification } from "antd";
import { useEffect } from "react";
import { subscribeActionFeedback } from "@/shared/lib/action-feedback";
import {
	notificationMessages,
	NotificationKind,
} from "@/shared/lib/notification-messages";

export function RpgActionFeedback() {
	const [api, holder] = notification.useNotification();
	useEffect(
		() =>
			subscribeActionFeedback(({ kind, action }) => {
				const messages = notificationMessages[action];
				api[kind]({
					key: `${kind}:${action}`,
					message:
						kind === NotificationKind.Success
							? messages.title
							: messages.errorTitle,
					description: messages[kind],
					placement: "topRight",
					duration: kind === NotificationKind.Error ? 8 : 4,
				});
			}),
		[api],
	);
	return (
		<div aria-live="polite" aria-atomic="true">
			{holder}
		</div>
	);
}
