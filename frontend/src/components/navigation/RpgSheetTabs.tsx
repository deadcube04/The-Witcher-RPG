import { Tabs } from "antd";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export type SheetTab = {
	key: string;
	label: string;
	icon?: ReactNode;
	children: ReactNode;
};

type Props = {
	items: SheetTab[];
	activeKey?: string;
	onChange?: (key: string) => void;
	secondary?: boolean;
	paper?: boolean;
};

const primaryClasses =
	"[&_.ant-tabs-nav]:mb-0! [&_.ant-tabs-nav]:w-full! [&_.ant-tabs-nav]:px-1! [&_.ant-tabs-nav::before]:border-(--edge)/50! [&_.ant-tabs-nav-wrap]:w-full! [&_.ant-tabs-nav-list]:flex! [&_.ant-tabs-nav-list]:w-full! [&_.ant-tabs-tab]:m-0! [&_.ant-tabs-tab]:min-h-12! [&_.ant-tabs-tab]:min-w-0! [&_.ant-tabs-tab]:flex-1! [&_.ant-tabs-tab]:justify-center! [&_.ant-tabs-tab]:px-1! [&_.ant-tabs-tab-btn]:w-full! [&_.ant-tabs-tab-btn]:whitespace-nowrap! [&_.ant-tabs-tab-btn]:text-center! [&_.ant-tabs-tab-btn]:text-xs! [&_.ant-tabs-tab-btn]:font-semibold! [&_.ant-tabs-tab-btn]:text-(--muted)! [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:text-(--accent)! [&_.ant-tabs-ink-bar]:bg-(--accent)! [&_.ant-tabs-content-holder]:min-w-0! [&_.ant-tabs-tabpane]:min-w-0! sm:[&_.ant-tabs-tab]:px-3! sm:[&_.ant-tabs-tab-btn]:text-sm!";
const secondaryClasses =
	"[&_.ant-tabs-nav]:mb-4! [&_.ant-tabs-nav]:w-full! [&_.ant-tabs-nav::before]:border-(--edge)/40! [&_.ant-tabs-nav-wrap]:w-full! [&_.ant-tabs-nav-list]:flex! [&_.ant-tabs-nav-list]:w-full! [&_.ant-tabs-tab]:m-0! [&_.ant-tabs-tab]:min-h-11! [&_.ant-tabs-tab]:min-w-0! [&_.ant-tabs-tab]:flex-1! [&_.ant-tabs-tab]:justify-center! [&_.ant-tabs-tab]:px-2! [&_.ant-tabs-tab-btn]:w-full! [&_.ant-tabs-tab-btn]:whitespace-nowrap! [&_.ant-tabs-tab-btn]:text-center! [&_.ant-tabs-tab-btn]:text-sm! [&_.ant-tabs-tab-btn]:font-medium! [&_.ant-tabs-tab-btn]:text-(--muted)! [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:text-(--ink)! [&_.ant-tabs-ink-bar]:bg-(--accent)! [&_.ant-tabs-content-holder]:min-w-0! [&_.ant-tabs-tabpane]:min-w-0!";

const paperClasses =
	"[&_.ant-tabs-nav]:bg-(--ink) [&_.ant-tabs-nav]:px-0! [&_.ant-tabs-nav::before]:border-0! [&_.ant-tabs-tab]:border-r [&_.ant-tabs-tab]:border-(--surface)/25 [&_.ant-tabs-tab-btn]:tracking-wide [&_.ant-tabs-tab:not(.ant-tabs-tab-active)_.ant-tabs-tab-btn]:text-(--surface)! [&_.ant-tabs-tab.ant-tabs-tab-active]:bg-(--surface)! [&_.ant-tabs-tab.ant-tabs-tab-active_.ant-tabs-tab-btn]:text-(--ink)! [&_.ant-tabs-ink-bar]:hidden! [&_.ant-tabs-nav-more]:text-(--surface)! max-sm:[&_.ant-tabs-nav-list]:w-max! max-sm:[&_.ant-tabs-tab]:flex-none! max-sm:[&_.ant-tabs-tab]:px-2!";

const paperFocusClasses =
	"[&_.ant-tabs-tab-btn:focus-visible]:outline-2! [&_.ant-tabs-tab-btn:focus-visible]:outline-offset-1! [&_.ant-tabs-tab:not(.ant-tabs-tab-active)_.ant-tabs-tab-btn:focus-visible]:outline-(--surface)! [&_.ant-tabs-tab.ant-tabs-tab-active_.ant-tabs-tab-btn:focus-visible]:outline-(--ink)! [&_.ant-tabs-nav-more:focus-visible]:outline-2! [&_.ant-tabs-nav-more:focus-visible]:-outline-offset-2! [&_.ant-tabs-nav-more:focus-visible]:outline-(--surface)!";

export function RpgSheetTabs({
	items,
	activeKey,
	onChange,
	secondary = false,
	paper = false,
}: Props) {
	return (
		<Tabs
			activeKey={activeKey}
			onChange={onChange}
			defaultActiveKey={items[0]?.key}
			animated={false}
			destroyOnHidden={false}
			className={`min-w-0 ${secondary ? secondaryClasses : primaryClasses} ${paper ? `${paperClasses} ${paperFocusClasses}` : ""}`}
			items={items.map(({ key, label, icon, children }) => ({
				key,
				label: (
					<span className="inline-flex items-center gap-2 whitespace-nowrap max-[400px]:whitespace-normal">
						{icon && (
							<span aria-hidden="true" className="text-lg">
								{icon}
							</span>
						)}
						{label}
					</span>
				),
				children: (
					<SheetTabContent secondary={secondary}>{children}</SheetTabContent>
				),
			}))}
		/>
	);
}

function SheetTabContent({
	children,
	secondary,
}: {
	children: ReactNode;
	secondary: boolean;
}) {
	const reduced = useReducedMotion();
	return (
		<motion.div
			initial={reduced ? false : { opacity: 0, y: 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: reduced ? 0 : 0.26, ease: [0.32, 0.72, 0, 1] }}
			className={secondary ? "min-w-0" : "min-w-0 p-3 sm:p-5"}
		>
			{children}
		</motion.div>
	);
}
