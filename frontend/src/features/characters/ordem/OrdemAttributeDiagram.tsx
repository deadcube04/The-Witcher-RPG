import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";
import { PiMinus, PiPlus } from "react-icons/pi";
import { RpgAttributeNumber } from "@/components/primitives/RpgControls";
import { attributeFields } from "@/features/characters/ordem/fields";
import type { OrdemData } from "@/shared/contracts/character-sheet";

type Attributes = OrdemData["attributes"];

const positions = {
	agility: "col-start-3 row-start-1",
	strength: "col-start-1 row-start-2",
	intellect: "col-start-5 row-start-2",
	presence: "col-start-2 row-start-3",
	vigor: "col-start-4 row-start-3",
} satisfies Record<keyof Attributes, string>;

export function OrdemAttributeDiagram({
	value,
	onChange,
	variant = "sheet",
	minimum = 0,
	maximum = 5,
	increasesDisabled = false,
}: {
	value: Attributes;
	minimum?: number;
	maximum?: number;
	increasesDisabled?: boolean;
	variant?: "sheet" | "compact" | "creation" | "preview" | "readiness";
	onChange?: (value: Attributes) => void;
}) {
	const title = useId();
	const reduced = useReducedMotion();
	const compact = variant === "compact";
	const preview = variant === "preview";
	const creation = variant === "creation";
	if (variant === "readiness") {
		return (
			<section aria-labelledby={title} className="min-w-0">
				<h2 id={title} className="sr-only">
					Atributos
				</h2>
				<dl className="grid grid-cols-5 gap-1.5">
					{attributeFields.map(({ key, label, abbreviation }) => (
						<div
							key={key}
							className="relative isolate flex min-h-[4.5rem] min-w-0 flex-col items-center justify-center px-1 text-center"
						>
							<span
								aria-hidden="true"
								className="pointer-events-none absolute inset-0 -z-10 bg-(--edge) [clip-path:polygon(50%_0,98%_24%,98%_76%,50%_100%,2%_76%,2%_24%)] after:absolute after:inset-px after:bg-(--canvas) after:[clip-path:inherit] after:content-['']"
							/>
							<dt className="font-serif text-sm font-semibold leading-none">
								<abbr title={label} className="no-underline">
									{abbreviation}
								</abbr>
							</dt>
							<dd className="flex h-8 w-full max-w-10 min-w-0 items-center justify-center [&_.ant-input-number]:h-8! [&_.ant-input-number]:min-h-0! [&_.ant-input-number]:w-full! [&_.ant-input-number]:max-w-full! [&_.ant-input-number]:-outline-offset-2! [&_input]:h-8! [&_input]:min-h-0! [&_input]:px-0! [&_input]:py-0! [&_input]:font-serif! [&_input]:text-2xl! [&_input]:leading-8!">
								{onChange ? (
									<RpgAttributeNumber
										maximum={maximum}
										label={label}
										value={value[key]}
										onChange={(next) => onChange({ ...value, [key]: next })}
									/>
								) : (
									<span className="font-serif text-2xl font-semibold">
										{value[key]}
									</span>
								)}
							</dd>
						</div>
					))}
				</dl>
			</section>
		);
	}
	return (
		<section
			aria-labelledby={title}
			className={`relative mx-auto w-full ${compact ? "max-w-52" : creation ? "max-w-104" : "max-w-88"}`}
		>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-x-[18%] top-[14%] bottom-[11%] rounded-full border border-(--edge) before:absolute before:inset-3 before:rounded-full before:border before:border-(--edge)/60 before:content-['']"
			/>
			<h2
				id={title}
				className={
					compact
						? "sr-only"
						: "absolute top-[45%] left-1/2 z-10 -translate-x-1/2 bg-(--ink) px-1 py-1.5 @max-[16rem]:sr-only font-serif text-[0.6875rem] font-bold tracking-wide text-(--surface) uppercase sm:text-xs"
				}
			>
				Atributos
			</h2>
			<dl
				className={`relative grid grid-cols-6 ${compact ? "auto-rows-[clamp(2.85rem,15cqw,4rem)]" : creation ? "auto-rows-[clamp(6.125rem,31cqw,7rem)]" : preview ? "auto-rows-[clamp(4.5rem,28cqw,6rem)]" : "grid-rows-[5.625rem_5.625rem_6.25rem]"}`}
			>
				{attributeFields.map(({ key, label, abbreviation }) => (
					<div
						key={key}
						className={`relative isolate col-span-2 flex ${compact || creation || preview ? "h-full" : "h-25"} min-w-0 flex-col items-center justify-center text-center ${positions[key]}`}
					>
						<motion.div
							key={value[key]}
							initial={reduced || variant === "sheet" ? false : { scale: 0.97 }}
							animate={
								reduced || variant === "sheet"
									? undefined
									: { scale: [0.97, 1.055, 1] }
							}
							transition={{ duration: 0.25 }}
							aria-hidden="true"
							className="pointer-events-none absolute inset-0 -z-10 bg-(--ink) [clip-path:polygon(50%_0,96%_24%,96%_76%,50%_100%,4%_76%,4%_24%)] after:absolute after:inset-0.5 after:bg-(--surface) after:[clip-path:inherit] after:content-['']"
						/>
						<dt
							className={`font-serif leading-none font-black ${compact ? "text-[0.65rem]" : preview ? "text-sm" : "text-lg"}`}
						>
							<abbr title={label} className="no-underline">
								{abbreviation}
							</abbr>
						</dt>
						<dd
							className={`flex items-center justify-center ${compact ? "" : preview ? "h-8" : "h-11"}`}
						>
							{onChange && !creation ? (
								<RpgAttributeNumber
									maximum={maximum}
									label={label}
									value={value[key]}
									onChange={(next) => onChange({ ...value, [key]: next })}
								/>
							) : (
								<>
									{creation && onChange && (
										<button
											type="button"
											disabled={value[key] <= minimum}
											className="grid h-11 w-8 place-items-center text-xl hover:text-(--accent) disabled:opacity-35"
											aria-label={`Diminuir ${label}`}
											onClick={() =>
												onChange({ ...value, [key]: value[key] - 1 })
											}
										>
											<PiMinus />
										</button>
									)}
									<motion.span
										key={value[key]}
										initial={
											reduced || variant === "sheet"
												? false
												: { opacity: 0.4, y: 3 }
										}
										animate={{ opacity: 1, y: 0 }}
										transition={{ duration: 0.2 }}
										className={`font-mono font-semibold tabular-nums ${compact ? "text-base leading-none" : "text-2xl"}`}
										aria-live={creation ? "polite" : undefined}
									>
										{value[key]}
									</motion.span>
									{creation && onChange && (
										<button
											type="button"
											disabled={value[key] >= maximum || increasesDisabled}
											className="grid h-11 w-8 place-items-center text-xl hover:text-(--accent) disabled:opacity-35"
											aria-label={`Aumentar ${label}`}
											onClick={() =>
												onChange({ ...value, [key]: value[key] + 1 })
											}
										>
											<PiPlus />
										</button>
									)}
								</>
							)}
						</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
