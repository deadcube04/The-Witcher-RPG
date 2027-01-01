import { Button, Checkbox, Input, InputNumber, Select } from "antd";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useId, useState } from "react";
import { PiCaretDownBold, PiCaretDownThin } from "react-icons/pi";
import { useReadiness } from "@/components/layout/ReadinessContext";

const rpgSelectScrollbarClasses =
	"[scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-3 [&::-webkit-scrollbar-track]:bg-(--canvas) [&::-webkit-scrollbar-thumb]:bg-(--edge) [&::-webkit-scrollbar-thumb:hover]:bg-(--accent) [&_.rc-virtual-list-holder]:[scrollbar-color:var(--edge)_var(--canvas)] [&_.rc-virtual-list-holder::-webkit-scrollbar]:w-3 [&_.rc-virtual-list-holder::-webkit-scrollbar-track]:bg-(--canvas) [&_.rc-virtual-list-holder::-webkit-scrollbar-thumb]:bg-(--edge) [&_.rc-virtual-list-holder::-webkit-scrollbar-thumb:hover]:bg-(--accent)";
const rpgSelectPopupAlign = {
	points: ["tl", "bl"],
	offset: [0, 4],
	overflow: { adjustX: false, adjustY: false },
};

function getRpgSelectPopupContainer(triggerNode: HTMLElement): HTMLElement {
	return triggerNode.parentElement ?? document.body;
}

const readinessSelectPopupAlign = {
	...rpgSelectPopupAlign,
	overflow: { adjustX: true, adjustY: true },
};

function getReadinessSelectPopupContainer(
	triggerNode: HTMLElement,
): HTMLElement {
	// Keep the popup in the themed sheet/modals, above the independently scrolling panes.
	return (
		triggerNode.closest<HTMLElement>(".ant-modal-wrap") ??
		triggerNode.closest<HTMLElement>("[data-readiness-contained]") ??
		getRpgSelectPopupContainer(triggerNode)
	);
}

type ButtonProps = {
	children: ReactNode;
	onClick?: () => void;
	disabled?: boolean;
	loading?: boolean;
	submit?: boolean;
	secondary?: boolean;
	danger?: boolean;
};
const ActionButton = motion.create(Button);

export function RpgButton({
	children,
	onClick,
	disabled,
	loading,
	submit,
	secondary,
	danger,
}: ButtonProps) {
	const reduced = useReducedMotion();
	const readiness = useReadiness();
	return (
		<ActionButton
			whileTap={reduced || disabled || loading ? undefined : { scale: 0.96 }}
			whileHover={reduced || disabled || loading ? undefined : { y: -2 }}
			htmlType={submit ? "submit" : "button"}
			onClick={onClick}
			disabled={disabled}
			loading={loading}
			danger={danger}
			type={secondary ? "default" : "primary"}
			className={
				"min-h-11! px-5! font-semibold! shadow-none! focus-visible:outline-2! focus-visible:outline-offset-4! " +
				(readiness ? "rounded-sm! font-serif! text-base! " : "rounded-lg! ") +
				(!secondary && !danger && !disabled
					? readiness
						? "bg-[color:var(--archive-action,var(--accent))]! text-[color:var(--archive-action-ink,var(--on-accent))]!"
						: "bg-(--accent)! text-(--on-accent)!"
					: "")
			}
		>
			{children}
		</ActionButton>
	);
}
type FieldProps = {
	label: string;
	labelAccessory?: ReactNode;
	error?: string;
	hint?: string;
	children: (id: string) => ReactNode;
};
export function RpgField({
	label,
	labelAccessory,
	error,
	hint,
	children,
}: FieldProps) {
	const id = useId();
	return (
		<div className="min-w-0 space-y-2">
			<div className="flex min-w-0 items-center justify-between gap-2">
				<label htmlFor={id} className="block text-sm font-semibold">
					{label}
				</label>
				{labelAccessory}
			</div>
			{children(id)}
			{hint && <p className="text-xs opacity-75">{hint}</p>}
			{error && (
				<p id={`${id}-error`} role="alert" className="text-sm text-(--danger)">
					{error}
				</p>
			)}
		</div>
	);
}
type InputProps = {
	label: string;
	labelAccessory?: ReactNode;
	value: string;
	onChange: (value: string) => void;
	onBlur?: () => void;
	disabled?: boolean;
	error?: string;
	multiline?: boolean;
	hint?: string;
	appearance?: "paper" | "paper-title";
};
export function RpgInput({
	label,
	labelAccessory,
	value,
	onChange,
	onBlur,
	disabled,
	error,
	multiline,
	hint,
	appearance,
}: InputProps) {
	const inputClasses =
		appearance === "paper-title"
			? "rounded-none! border-x-0! border-t-0! border-b-(--ink)! bg-transparent! px-0! font-serif! text-xl! font-bold! focus-visible:outline-2!"
			: appearance === "paper"
				? "rounded-none!"
				: "rounded-lg!";

	return (
		<RpgField
			label={label}
			labelAccessory={labelAccessory}
			error={error}
			hint={hint}
		>
			{(id) =>
				multiline ? (
					<Input.TextArea
						id={id}
						value={value}
						onChange={(event) => onChange(event.target.value)}
						onBlur={onBlur}
						disabled={disabled}
						rows={4}
						aria-invalid={!!error}
						aria-describedby={error ? `${id}-error` : undefined}
						className="rounded-lg! [&_textarea]:text-base!"
					/>
				) : (
					<Input
						id={id}
						value={value}
						onChange={(event) => onChange(event.target.value)}
						onBlur={onBlur}
						disabled={disabled}
						aria-invalid={!!error}
						aria-describedby={error ? `${id}-error` : undefined}
						className={`min-h-11! [&_input]:text-base! ${inputClasses}`}
					/>
				)
			}
		</RpgField>
	);
}
export type SelectOption = { value: string; label: string; disabled?: boolean };
export function RpgSelect({
	label,
	value,
	onChange,
	options,
	searchable,
	disabled,
}: {
	searchable?: boolean;
	label: string;
	value: string;
	onChange: (value: string) => void;
	options: SelectOption[];
	disabled?: boolean;
}) {
	const readiness = useReadiness();
	return (
		<RpgField label={label}>
			{(id) => (
				<Select
					id={id}
					value={value}
					onChange={onChange}
					options={options}
					showSearch={searchable ? { optionFilterProp: "label" } : false}
					notFoundContent="Nenhum resultado"
					suffixIcon={
						<PiCaretDownBold
							aria-hidden="true"
							className="pointer-events-none size-4 text-(--ink)"
						/>
					}
					disabled={disabled}
					getPopupContainer={
						readiness
							? getReadinessSelectPopupContainer
							: getRpgSelectPopupContainer
					}
					classNames={{ popup: { root: rpgSelectScrollbarClasses } }}
					popupAlign={
						readiness ? readinessSelectPopupAlign : rpgSelectPopupAlign
					}
					className="min-h-11! w-full! [&_.ant-select-selector]:rounded-lg!"
					virtual={false}
				/>
			)}
		</RpgField>
	);
}
export function RpgNumber({
	label,
	value,
	onChange,
	min,
	max,
	disabled,
}: {
	label: string;
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	disabled?: boolean;
}) {
	return (
		<RpgField label={label}>
			{(id) => (
				<InputNumber
					id={id}
					value={value}
					onChange={(next) => onChange(next ?? 0)}
					min={min}
					max={max}
					precision={0}
					disabled={disabled}
					className="min-h-11! w-full! rounded-lg!"
				/>
			)}
		</RpgField>
	);
}
export function RpgTextNumber({
	label,
	value,
	onChange,
	min,
	max,
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	min: number;
	max: number;
}) {
	return (
		<RpgField label={label}>
			{(id) => (
				<Input
					id={id}
					type="number"
					inputMode="numeric"
					min={min}
					max={max}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					className="min-h-11! rounded-lg!"
				/>
			)}
		</RpgField>
	);
}
export function RpgInlineNumber({
	label,
	value,
	onChange,
	min,
	max,
	paper = false,
}: {
	label: string;
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	paper?: boolean;
}) {
	return (
		<InputNumber
			aria-label={label}
			value={value}
			onChange={(next) => {
				if (next !== null) onChange(next);
			}}
			min={min}
			max={max}
			precision={0}
			className={`min-h-10! rounded-sm! [&_input]:text-center! ${paper ? "w-full! max-w-16" : "w-20!"}`}
		/>
	);
}
export function RpgInlineSelect({
	label,
	value,
	onChange,
	options,
	paper = false,
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	options: SelectOption[];
	paper?: boolean;
}) {
	const readiness = useReadiness();
	const [open, setOpen] = useState(false);
	const [closing, setClosing] = useState(false);
	const reduced = useReducedMotion();
	const popupOpen = open || closing;
	const transition = { duration: reduced ? 0 : 0.18 };

	return (
		<Select
			aria-label={label}
			value={value}
			onChange={onChange}
			options={options}
			virtual={false}
			getPopupContainer={
				readiness
					? getReadinessSelectPopupContainer
					: getRpgSelectPopupContainer
			}
			classNames={{ popup: { root: rpgSelectScrollbarClasses } }}
			popupAlign={readiness ? readinessSelectPopupAlign : rpgSelectPopupAlign}
			open={popupOpen}
			onOpenChange={(nextOpen) => {
				if (nextOpen) {
					setClosing(false);
					setOpen(true);
				} else {
					setClosing(true);
				}
			}}
			suffixIcon={
				<motion.span
					initial={false}
					animate={{ rotate: open ? 180 : 0 }}
					transition={transition}
					className="inline-flex text-base"
				>
					<PiCaretDownThin aria-hidden="true" />
				</motion.span>
			}
			popupRender={(menu) => (
				<AnimatePresence
					initial={false}
					onExitComplete={() => {
						if (closing) {
							setClosing(false);
							setOpen(false);
						}
					}}
				>
					{!closing && (
						<motion.div
							key="inline-select-menu"
							initial={reduced ? false : { opacity: 0, y: -6, scaleY: 0.96 }}
							animate={{ opacity: 1, y: 0, scaleY: 1 }}
							exit={reduced ? undefined : { opacity: 0, y: -6, scaleY: 0.96 }}
							transition={transition}
							className="origin-top overflow-hidden"
						>
							{menu}
						</motion.div>
					)}
				</AnimatePresence>
			)}
			className={`min-h-10! [&_.ant-select-selection-item]:text-center! ${paper ? "w-full! rounded-none!" : "w-32!"}`}
		/>
	);
}
export function RpgAttributeNumber({
	maximum = 5,
	label,
	value,
	onChange,
}: {
	maximum?: number;
	label: string;
	value: number;
	onChange: (value: number) => void;
}) {
	return (
		<InputNumber
			aria-label={label}
			value={value}
			onChange={(next) => {
				if (next !== null) onChange(next);
			}}
			min={0}
			max={maximum}
			precision={0}
			controls={false}
			variant="borderless"
			className="w-16! bg-transparent! shadow-none! hover:bg-(--panel)! focus-within:bg-(--panel)! focus-within:outline-2! focus-within:outline-(--accent)! [&_input]:cursor-text! [&_input]:text-center! [&_input]:font-mono! [&_input]:text-2xl! [&_input]:font-semibold! [&_input]:text-(--accent)!"
		/>
	);
}

export function RpgCheckbox({
	label,
	compact,
	checked,
	onChange,
	disabled,
}: {
	label: string;
	compact?: boolean;
	checked: boolean;
	onChange: (checked: boolean) => void;
	disabled?: boolean;
}) {
	return (
		<Checkbox
			checked={checked}
			disabled={disabled}
			onChange={(event) => onChange(event.target.checked)}
			className={
				compact ? "min-h-11! min-w-11! justify-center!" : "text-(--ink)!"
			}
		>
			{compact ? <span className="sr-only">{label}</span> : label}
		</Checkbox>
	);
}
