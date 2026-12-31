import { Tabs } from "antd";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export type SheetTab = {
	key: string;
	label: string;
	icon?: ReactNode;
	children: ReactNode;
	/** False delegates contained scrolling to the panel itself. */
	scroll?: boolean;
};

type Props = {
	items: SheetTab[];
	activeKey?: string;
	onChange?: (key: string) => void;
	secondary?: boolean;
	paper?: boolean;
	readiness?: boolean;
	contained?: boolean;
};

const primaryClasses =
	"[&_.ant-tabs-nav]:mb-0! [&_.ant-tabs-nav]:w-full! [&_.ant-tabs-nav]:px-1! [&_.ant-tabs-nav::before]:border-(--edge)/50! [&_.ant-tabs-nav-wrap]:w-full! [&_.ant-tabs-nav-list]:flex! [&_.ant-tabs-nav-list]:w-full! [&_.ant-tabs-tab]:m-0! [&_.ant-tabs-tab]:min-h-12! [&_.ant-tabs-tab]:min-w-0! [&_.ant-tabs-tab]:flex-1! [&_.ant-tabs-tab]:justify-center! [&_.ant-tabs-tab]:px-1! [&_.ant-tabs-tab-btn]:w-full! [&_.ant-tabs-tab-btn]:whitespace-nowrap! [&_.ant-tabs-tab-btn]:text-center! [&_.ant-tabs-tab-btn]:text-xs! [&_.ant-tabs-tab-btn]:font-semibold! [&_.ant-tabs-tab-btn]:text-(--muted)! [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:text-(--accent)! [&_.ant-tabs-ink-bar]:bg-(--accent)! [&_.ant-tabs-content-holder]:min-w-0! [&_.ant-tabs-tabpane]:min-w-0! sm:[&_.ant-tabs-tab]:px-3! sm:[&_.ant-tabs-tab-btn]:text-sm!";
const secondaryClasses =
	"[&_.ant-tabs-nav]:mb-4! [&_.ant-tabs-nav]:w-full! [&_.ant-tabs-nav::before]:border-(--edge)/40! [&_.ant-tabs-nav-wrap]:w-full! [&_.ant-tabs-nav-list]:flex! [&_.ant-tabs-nav-list]:w-full! [&_.ant-tabs-tab]:m-0! [&_.ant-tabs-tab]:min-h-11! [&_.ant-tabs-tab]:min-w-0! [&_.ant-tabs-tab]:flex-1! [&_.ant-tabs-tab]:justify-center! [&_.ant-tabs-tab]:px-2! [&_.ant-tabs-tab-btn]:w-full! [&_.ant-tabs-tab-btn]:whitespace-nowrap! [&_.ant-tabs-tab-btn]:text-center! [&_.ant-tabs-tab-btn]:text-sm! [&_.ant-tabs-tab-btn]:font-medium! [&_.ant-tabs-tab-btn]:text-(--muted)! [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:text-(--ink)! [&_.ant-tabs-ink-bar]:bg-(--accent)! [&_.ant-tabs-content-holder]:min-w-0! [&_.ant-tabs-tabpane]:min-w-0!";

const paperClasses =
	"[&_.ant-tabs-nav]:bg-(--ink) [&_.ant-tabs-nav]:px-0! [&_.ant-tabs-nav::before]:border-0! [&_.ant-tabs-tab]:border-r [&_.ant-tabs-tab]:border-(--surface)/25 [&_.ant-tabs-tab-btn]:tracking-wide [&_.ant-tabs-tab:not(.ant-tabs-tab-active)_.ant-tabs-tab-btn]:text-(--surface)! [&_.ant-tabs-tab.ant-tabs-tab-active]:bg-(--surface)! [&_.ant-tabs-tab.ant-tabs-tab-active_.ant-tabs-tab-btn]:text-(--ink)! [&_.ant-tabs-ink-bar]:hidden! [&_.ant-tabs-nav-more]:text-(--surface)! max-sm:[&_.ant-tabs-nav-list]:w-max! max-sm:[&_.ant-tabs-tab]:flex-none! max-sm:[&_.ant-tabs-tab]:px-2!";

const paperFocusClasses =
	"[&_.ant-tabs-tab-btn:focus-visible]:outline-2! [&_.ant-tabs-tab-btn:focus-visible]:outline-offset-1! [&_.ant-tabs-tab:not(.ant-tabs-tab-active)_.ant-tabs-tab-btn:focus-visible]:outline-(--surface)! [&_.ant-tabs-tab.ant-tabs-tab-active_.ant-tabs-tab-btn:focus-visible]:outline-(--ink)! [&_.ant-tabs-nav-more:focus-visible]:outline-2! [&_.ant-tabs-nav-more:focus-visible]:-outline-offset-2! [&_.ant-tabs-nav-more:focus-visible]:outline-(--surface)!";

// Direct-child selectors prevent outer tabs from styling nested Ações tabs.
const readinessShared =
	"[&>.ant-tabs-nav]:mb-0! [&>.ant-tabs-nav]:shrink-0 [&>.ant-tabs-nav]:w-full! [&>.ant-tabs-nav]:border-y [&>.ant-tabs-nav]:border-(--edge) [&>.ant-tabs-nav_.ant-tabs-nav-wrap]:min-w-0! [&>.ant-tabs-nav_.ant-tabs-nav-list]:flex! [&>.ant-tabs-nav_.ant-tabs-nav-list]:min-w-max! [&>.ant-tabs-nav_.ant-tabs-nav-list]:w-full! [&>.ant-tabs-nav_.ant-tabs-tab]:m-0! [&>.ant-tabs-nav_.ant-tabs-tab]:min-h-11! [&>.ant-tabs-nav_.ant-tabs-tab]:flex-1! [&>.ant-tabs-nav_.ant-tabs-tab]:justify-center! [&>.ant-tabs-nav_.ant-tabs-tab]:border-r [&>.ant-tabs-nav_.ant-tabs-tab]:border-(--edge)/60 [&>.ant-tabs-nav_.ant-tabs-tab]:px-3! [&>.ant-tabs-nav_.ant-tabs-tab-btn]:font-serif! [&>.ant-tabs-nav_.ant-tabs-tab-btn]:text-base! [&>.ant-tabs-nav_.ant-tabs-tab-btn]:font-semibold! [&>.ant-tabs-nav_.ant-tabs-tab-btn]:text-(--ink)! [&>.ant-tabs-nav_.ant-tabs-tab-btn]:focus-visible:outline-2! [&>.ant-tabs-nav_.ant-tabs-tab-btn]:focus-visible:outline-(--accent)! [&>.ant-tabs-nav_.ant-tabs-tab-btn]:focus-visible:outline-offset-[-3px]! [&>.ant-tabs-nav_.ant-tabs-nav-more]:text-(--ink)! [&>.ant-tabs-nav::before]:hidden! [&>.ant-tabs-content-holder]:min-w-0! [&>.ant-tabs-content-holder>.ant-tabs-content>.ant-tabs-tabpane]:min-w-0! sm:[&>.ant-tabs-nav_.ant-tabs-tab-btn]:text-lg! [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:[&>.ant-tabs-nav_.ant-tabs-tab]:min-h-10! [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:[&>.ant-tabs-nav_.ant-tabs-tab]:py-1.5! [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:[&>.ant-tabs-nav_.ant-tabs-tab-btn]:text-base!";
const readinessPrimary =
	"[&>.ant-tabs-nav]:bg-(--canvas)/70 [&>.ant-tabs-nav_.ant-tabs-ink-bar]:h-[3px]! [&>.ant-tabs-nav_.ant-tabs-ink-bar]:bg-(--accent)! [&>.ant-tabs-nav_.ant-tabs-tab-active]:bg-(--surface-raised)/60";
const readinessSecondary =
	"border border-(--edge) [&>.ant-tabs-nav]:border-t-0 [&>.ant-tabs-nav]:bg-(--surface) [&>.ant-tabs-nav_.ant-tabs-ink-bar]:hidden! [&>.ant-tabs-nav_.ant-tabs-tab-active]:bg-[color:var(--archive-action,var(--accent))]! [&>.ant-tabs-nav_.ant-tabs-tab-active_.ant-tabs-tab-btn]:text-[color:var(--archive-action-ink,var(--on-accent))]! [&>.ant-tabs-nav_.ant-tabs-tab-active_.ant-tabs-tab-btn]:focus-visible:outline-[color:var(--archive-action-ink,var(--on-accent))]!";
// Ant Design 6 uses body-holder > body > content-active (the active tabpanel).
const containedClasses =
	"[@media(min-width:1024px)_and_(min-height:700px)]:flex [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0 [@media(min-width:1024px)_and_(min-height:700px)]:flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:flex-col [@media(min-width:1024px)_and_(min-height:700px)]:overflow-hidden [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder]:flex! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder]:min-h-0! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder]:min-w-0! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder]:flex-1! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder]:flex-col! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder]:overflow-hidden! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body]:flex! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body]:min-h-0! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body]:min-w-0! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body]:flex-1! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body]:flex-col! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body]:overflow-hidden! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body>.ant-tabs-content-active]:flex! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body>.ant-tabs-content-active]:min-h-0! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body>.ant-tabs-content-active]:min-w-0! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body>.ant-tabs-content-active]:flex-1! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body>.ant-tabs-content-active]:flex-col! [@media(min-width:1024px)_and_(min-height:700px)]:[&>.ant-tabs-body-holder>.ant-tabs-body>.ant-tabs-content-active]:overflow-hidden!";

export function RpgSheetTabs({
	items,
	activeKey,
	onChange,
	secondary = false,
	paper = false,
	readiness = false,
	contained = false,
}: Props) {
	return (
		<Tabs
			activeKey={activeKey}
			onChange={onChange}
			defaultActiveKey={items[0]?.key}
			animated={false}
			destroyOnHidden={false}
			className={`min-w-0 ${readiness ? `${readinessShared} ${secondary ? readinessSecondary : readinessPrimary}` : `${secondary ? secondaryClasses : primaryClasses} ${paper ? `${paperClasses} ${paperFocusClasses}` : ""}`} ${contained ? containedClasses : ""}`}
			items={items.map(({ key, label, icon, children, scroll = true }) => ({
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
					<SheetTabContent
						secondary={secondary}
						readiness={readiness}
						contained={contained}
						scroll={scroll}
						label={label}
					>
						{children}
					</SheetTabContent>
				),
			}))}
		/>
	);
}

function SheetTabContent({
	children,
	secondary,
	readiness,
	contained,
	scroll,
	label,
}: {
	children: ReactNode;
	secondary: boolean;
	readiness: boolean;
	contained: boolean;
	scroll: boolean;
	label: string;
}) {
	const reduced = useReducedMotion();
	return (
		<motion.div
			initial={reduced ? false : { opacity: 0, y: 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: reduced ? 0 : 0.26, ease: [0.32, 0.72, 0, 1] }}
			role={contained && scroll ? "region" : undefined}
			aria-label={contained && scroll ? label : undefined}
			tabIndex={contained && scroll ? 0 : undefined}
			className={`min-w-0 ${readiness ? (secondary ? "p-2 sm:p-3 [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:py-1.5" : "pt-3 [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:pt-1.5") : secondary ? "" : "p-3 sm:p-5"} ${contained ? `[@media(min-width:1024px)_and_(min-height:700px)]:flex [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0 [@media(min-width:1024px)_and_(min-height:700px)]:flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:flex-col ${scroll ? "[@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto focus-visible:outline-2" : "[@media(min-width:1024px)_and_(min-height:700px)]:overflow-hidden"}` : ""}`}
		>
			{children}
		</motion.div>
	);
}
