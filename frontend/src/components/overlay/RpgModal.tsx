import { Modal } from "antd";
import { type ReactNode, useRef } from "react";

export function RpgModal({
	open,
	title,
	onClose,
	children,
	width = 720,
	footer = null,
	pending = false,
	afterClose,
	focusFirstField = false,
}: {
	open: boolean;
	title: string;
	onClose: () => void;
	children: ReactNode;
	width?: number;
	footer?: ReactNode;
	pending?: boolean;
	afterClose?: () => void;
	focusFirstField?: boolean;
}) {
	const content = useRef<HTMLDivElement>(null);
	return (
		<Modal
			open={open}
			title={title}
			width={width}
			footer={footer}
			destroyOnHidden
			focusTriggerAfterClose
			closable={!pending}
			keyboard={!pending}
			mask={{ closable: !pending }}
			onCancel={pending ? undefined : onClose}
			afterOpenChange={(nextOpen) => {
				if (!nextOpen) afterClose?.();
				if (nextOpen && focusFirstField)
					content.current
						?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
							"input:not([disabled]), textarea:not([disabled])",
						)
						?.focus();
			}}
		>
			<div ref={content} className="max-h-[72vh] overflow-y-auto py-4 pr-1">
				{children}
			</div>
		</Modal>
	);
}
