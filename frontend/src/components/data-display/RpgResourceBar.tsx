import { Button, InputNumber } from "antd";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

type ResourceValue = { current: number; maximum: number; temporary: number };
type Props = ResourceValue & {
	label: string;
	abbreviation: string;
	tone: ResourceTone;
	onChange?: (value: ResourceValue) => void;
	editable?: boolean;
	readiness?: boolean;
};

type ResourceTone = "health" | "sanity" | "effort" | "determination";

const colors = {
	health: "bg-[#8e2c31]",
	sanity: "bg-[#59426d]",
	effort: "bg-[#805020]",
	determination: "bg-[#1040F0]",
} satisfies Record<ResourceTone, string>;
const temporaryColors = {
	health: "bg-[#7f1d1d]",
	sanity: "bg-[#581c87]",
	effort: "bg-[#9a4a00]",
	determination: "bg-blue-800",
} satisfies Record<ResourceTone, string>;
const steps = [-5, -1, 1, 5] as const;

function toNonNegativeInteger(value: number) {
	return Math.max(0, Math.trunc(value));
}

export function RpgResourceBar({
	label,
	abbreviation,
	tone,
	current,
	maximum,
	temporary,
	onChange,
	editable = false,
	readiness = false,
}: Props) {
	const reduced = useReducedMotion();
	const limit = toNonNegativeInteger(maximum);
	const health = tone === "health";
	const amount = health
		? toNonNegativeInteger(current)
		: Math.min(toNonNegativeInteger(current), limit);
	const temporaryAmount = health ? 0 : toNonNegativeInteger(temporary);
	const updateCurrent = (next: number) => {
		if (!Number.isFinite(next)) return;
		const normalized = toNonNegativeInteger(next);
		const overflow = Math.max(0, normalized - limit);
		onChange?.({
			current: health ? normalized : Math.min(normalized, limit),
			maximum: limit,
			temporary: health ? 0 : Math.max(temporaryAmount, overflow),
		});
	};
	const updateMaximum = (next: number) => {
		if (!Number.isFinite(next)) return;
		const nextMaximum = toNonNegativeInteger(next);
		onChange?.({
			current: health ? amount : Math.min(amount, nextMaximum),
			maximum: nextMaximum,
			temporary: temporaryAmount,
		});
	};
	const applyStep = (step: (typeof steps)[number]) => {
		if (step < 0) {
			const damage = Math.abs(step);
			const temporaryDamage = Math.min(temporaryAmount, damage);
			onChange?.({
				current: Math.max(0, amount - (damage - temporaryDamage)),
				maximum: limit,
				temporary: temporaryAmount - temporaryDamage,
			});
			return;
		}

		if (health) {
			updateCurrent(Math.max(amount, Math.min(limit, amount + step)));
			return;
		}
		const nextCurrent = Math.min(amount + step, limit);
		const overflow = Math.max(0, amount + step - limit);
		onChange?.({
			current: nextCurrent,
			maximum: limit,
			temporary: Math.max(temporaryAmount, overflow),
		});
	};
	const isControlDisabled = (step: (typeof steps)[number]) => {
		if (!onChange) return true;
		if (health && step > 0) return amount >= limit;
		if (step < 0) return amount === 0 && temporaryAmount === 0;
		const nextCurrent = Math.min(amount + step, limit);
		const nextTemporary = Math.max(
			temporaryAmount,
			Math.max(0, amount + step - limit),
		);
		return nextCurrent === amount && nextTemporary === temporaryAmount;
	};
	const control = (step: (typeof steps)[number]) => (
		<Button
			key={step}
			type="text"
			htmlType="button"
			aria-label={`${label}: ${step < 0 ? "diminuir" : health ? "curar" : "aumentar"} ${Math.abs(step)}`}
			disabled={isControlDisabled(step)}
			onClick={() => applyStep(step)}
			className={
				readiness
					? "h-10! min-w-8! shrink-0! rounded-none! border! border-(--edge)! bg-(--canvas)! px-1! font-mono! text-xs! text-(--ink)! shadow-none! hover:border-(--accent)! hover:text-(--accent)! disabled:opacity-35! focus-visible:outline-2! focus-visible:outline-(--accent)!"
					: "h-11! w-7! min-w-0! shrink-0! rounded-none! border-0! p-0! text-white! shadow-none! transition-none! hover:bg-white/15! disabled:opacity-35! focus-visible:outline-2! focus-visible:-outline-offset-2! focus-visible:outline-white!"
			}
		>
			{readiness ? (
				step > 0 ? (
					`+${step}`
				) : (
					String(step)
				)
			) : (
				<svg
					aria-hidden="true"
					viewBox="0 0 24 24"
					className={`size-5 ${step < 0 ? "rotate-180" : ""}`}
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<path
						d={
							Math.abs(step) === 5
								? "m5 5 7 7-7 7 M12 5l7 7-7 7"
								: "m9 5 7 7-7 7"
						}
					/>
				</svg>
			)}
		</Button>
	);

	if (readiness) {
		const fill =
			tone === "determination"
				? "bg-[#bca887]"
				: tone === "health"
					? "bg-[#a33e34]"
					: tone === "effort"
						? "bg-[#aa7743]"
						: "bg-[#715681]";
		return (
			<div className="min-w-0 space-y-1.5">
				<div className="flex flex-wrap items-baseline justify-between gap-x-2">
					<p className="min-w-0 font-serif text-sm font-semibold uppercase tracking-wide sm:text-base">
						<abbr title={label} className="no-underline">
							{abbreviation}
						</abbr>
						<span className="ml-2 font-serif text-xs normal-case tracking-normal text-(--muted)">
							{label}
						</span>
					</p>
					<span
						aria-hidden="true"
						className="font-serif text-base font-semibold tabular-nums"
					>
						{amount} / {limit}
					</span>
				</div>
				<div className="relative isolate h-3 overflow-hidden border border-(--edge) bg-(--canvas) p-0.5">
					<motion.div
						role="progressbar"
						aria-label={label}
						aria-valuemin={0}
						aria-valuemax={limit}
						aria-valuenow={Math.min(amount, limit)}
						aria-valuetext={`${amount} de ${limit}`}
						className={`h-full origin-left ${fill}`}
						initial={false}
						animate={{ scaleX: limit === 0 ? 0 : Math.min(1, amount / limit) }}
						transition={
							reduced
								? { duration: 0 }
								: { type: "spring", stiffness: 180, damping: 28 }
						}
					/>
				</div>
				{temporaryAmount > 0 && (
					<div
						role="status"
						aria-label={`${label}: ${temporaryAmount} pontos temporários`}
						className="font-mono text-[11px] font-semibold text-(--accent)"
					>
						TEMP +{temporaryAmount}
					</div>
				)}
				<div className="flex min-w-0 flex-wrap items-center justify-between gap-1">
					{onChange && steps.slice(0, 2).map(control)}
					<div className="flex min-w-0 flex-1 basis-16 items-center justify-center font-serif text-base font-semibold">
						{editable && onChange ? (
							<>
								<InputNumber
									aria-label={`${label} atual`}
									value={amount}
									min={0}
									precision={0}
									controls={false}
									variant="borderless"
									onChange={(next) => {
										if (next !== null) updateCurrent(next);
									}}
									className="w-9! min-w-0! rounded-none! bg-(--canvas)! p-0! shadow-none! [&_input]:h-9! [&_input]:px-0! [&_input]:text-center! [&_input]:font-serif! [&_input]:text-(--ink)!"
								/>
								<span aria-hidden="true" className="px-0.5 text-(--muted)">
									/
								</span>
								<InputNumber
									aria-label={`${label} máxima`}
									value={limit}
									min={0}
									precision={0}
									controls={false}
									variant="borderless"
									onChange={(next) => {
										if (next !== null) updateMaximum(next);
									}}
									className="w-9! min-w-0! rounded-none! bg-(--canvas)! p-0! shadow-none! [&_input]:h-9! [&_input]:px-0! [&_input]:text-center! [&_input]:font-serif! [&_input]:text-(--ink)!"
								/>
							</>
						) : (
							<span className="tabular-nums">
								{amount} / {limit}
							</span>
						)}
					</div>
					{onChange && steps.slice(2).map(control)}
				</div>
			</div>
		);
	}

	return (
		<div className="min-w-0 border border-(--ink) bg-(--canvas)">
			<p className="flex min-w-0 items-center bg-(--ink) font-serif text-xs font-bold uppercase text-(--surface)">
				<span
					aria-hidden="true"
					className="min-w-11 border-r border-(--surface)/30 px-2 py-1 text-center"
				>
					{abbreviation}
				</span>
				<span className="min-w-0 px-2">{label}</span>
			</p>
			<div className="m-1 overflow-hidden bg-[#121212]">
				<AnimatePresence initial={false}>
					{temporaryAmount > 0 && (
						<motion.div
							role="status"
							aria-label={`${label}: ${temporaryAmount} pontos temporários`}
							className={`flex h-5 origin-top items-center justify-center overflow-hidden text-[0.625rem] font-bold tracking-wider text-white ${temporaryColors[tone]}`}
							initial={reduced ? false : { scaleY: 0, opacity: 0 }}
							animate={{ scaleY: 1, opacity: 1 }}
							exit={reduced ? { opacity: 0 } : { scaleY: 0, opacity: 0 }}
							transition={reduced ? { duration: 0 } : { duration: 0.18 }}
						>
							<span aria-hidden="true" className="tabular-nums">
								TEMP +{temporaryAmount}
							</span>
						</motion.div>
					)}
				</AnimatePresence>
				<div
					className={`relative isolate bg-[#121212] ${temporaryAmount > 0 ? "border-t border-white/45" : ""}`}
				>
					<motion.div
						role="progressbar"
						aria-label={label}
						aria-valuemin={0}
						aria-valuemax={limit}
						aria-valuenow={Math.min(amount, limit)}
						aria-valuetext={`${amount} de ${limit}`}
						className={`absolute inset-0 -z-10 origin-left ${colors[tone]}`}
						initial={false}
						animate={{ scaleX: limit === 0 ? 0 : Math.min(1, amount / limit) }}
						transition={
							reduced
								? { duration: 0 }
								: { type: "spring", stiffness: 180, damping: 28 }
						}
					/>
					<div className="flex min-h-11 items-center px-0.5">
						{onChange && steps.slice(0, 2).map(control)}
						<div className="flex min-w-0 flex-1 items-center justify-center text-base font-semibold text-white">
							{editable && onChange ? (
								<>
									<InputNumber
										aria-label={`${label} atual`}
										value={amount}
										min={0}
										precision={0}
										controls={false}
										variant="borderless"
										onChange={(next) => {
											if (next !== null) updateCurrent(next);
										}}
										className="w-11! min-w-0! rounded-sm! bg-transparent! p-0! shadow-none! transition-none! focus-within:bg-black/25! [&_input]:h-10! [&_input]:px-0! [&_input]:text-center! [&_input]:font-semibold! [&_input]:text-white!"
									/>
									<span aria-hidden="true">/</span>
									<InputNumber
										aria-label={`${label} máxima`}
										value={limit}
										min={0}
										precision={0}
										controls={false}
										variant="borderless"
										onChange={(next) => {
											if (next !== null) updateMaximum(next);
										}}
										className="w-11! min-w-0! rounded-sm! bg-transparent! p-0! shadow-none! transition-none! focus-within:bg-black/25! [&_input]:h-10! [&_input]:px-0! [&_input]:text-center! [&_input]:font-semibold! [&_input]:text-white!"
									/>
								</>
							) : (
								<span className="tabular-nums">
									{amount} / {limit}
								</span>
							)}
						</div>
						{onChange && steps.slice(2).map(control)}
					</div>
				</div>
			</div>
		</div>
	);
}
