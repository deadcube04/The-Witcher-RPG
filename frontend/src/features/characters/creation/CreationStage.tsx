import { motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
	PiCheckBold,
	PiWarningCircle,
	PiMinus,
	PiArrowLeft,
	PiArrowsOutSimple,
} from "react-icons/pi";
import { RpgButton } from "@/components/primitives/RpgControls";
import {
	phases,
	phaseLabels,
	tabs,
	type Draft,
	type Phase,
	type Issue,
	type Decision,
	type Go,
} from "@/features/characters/creation/model";

export function PhaseBar({
	draft,
	issues,
	go,
	disabled,
}: {
	draft: Draft;
	issues: Issue[];
	go: Go;
	disabled: boolean;
}) {
	const reduced = useReducedMotion();
	const done = phases.filter(
		(p) =>
			!issues.some((i) => i.phase === p) &&
			(draft.completed.includes(p) ||
				(p === "identity" && draft.input.name.trim()) ||
				(p === "class" &&
					draft.input.systemData.kind === "ordem-paranormal" &&
					(draft.input.systemData.classId ||
						draft.input.systemData.survivorClassId)) ||
				(p === "arsenal" &&
					tabs.every(
						(t) => draft.selections[t].length || draft.skipped.includes(t),
					))),
	);
	const labels = ["Identidade", "Classe", "Atributos", "Arsenal", "Revisão"];
	const current = phases.indexOf(draft.phase);
	return (
		<nav
			aria-label="Fases da criação"
			className="relative isolate mb-5 border border-(--edge) bg-(--surface) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light"
		>
			<div className="grid grid-cols-5 divide-x divide-(--edge)/60">
				{phases.map((p, index) => {
					const active = p === draft.phase;
					const needs =
						issues.some((i) => i.phase === p) &&
						(draft.completed.includes(p) ||
							index < current ||
							draft.phase === "review");
					const skipped =
						p === "arsenal" && tabs.every((tab) => draft.skipped.includes(tab));
					const state = needs
						? "Revisar"
						: skipped
							? "Ignorada"
							: done.includes(p)
								? "Concluída"
								: active
									? "Em andamento"
									: "Pendente";
					return (
						<button
							key={p}
							type="button"
							disabled={disabled}
							aria-label={`${phaseLabels[p]}, ${state}`}
							aria-current={active ? "step" : undefined}
							className={`relative flex min-h-14 items-center justify-center text-sm focus-visible:outline-2 focus-visible:outline-(--accent) ${active ? "bg-(--accent)/20 font-bold text-(--accent)" : "text-(--muted) hover:text-(--ink)"}`}
							onClick={() => go(p)}
						>
							<span className="flex items-center gap-2 px-1 @min-[38rem]:px-3">
								<span
									className={`grid size-7 place-items-center border font-mono text-xs ${active ? "border-(--accent) bg-(--accent) text-(--on-accent)" : needs ? "border-(--danger) text-(--danger)" : done.includes(p) ? "border-(--accent) text-(--accent)" : "border-(--edge)"}`}
								>
									{needs ? (
										<PiWarningCircle className="size-5" />
									) : skipped ? (
										<PiMinus />
									) : done.includes(p) ? (
										<PiCheckBold />
									) : (
										index + 1
									)}
								</span>
								<span className="hidden @min-[38rem]:block">
									{labels[index]}
									{(skipped || needs) && (
										<span className="block text-xs">{state}</span>
									)}
								</span>
							</span>
						</button>
					);
				})}
			</div>
			<div
				className="h-0.5 bg-(--edge)/60"
				role="progressbar"
				aria-label="Fases concluídas"
				aria-valuemin={0}
				aria-valuenow={done.length}
				aria-valuemax={phases.length}
			>
				<motion.div
					className="h-full origin-left bg-(--accent)"
					animate={{ scaleX: done.length / phases.length }}
					initial={false}
					transition={{ duration: reduced ? 0 : 0.28 }}
				/>
			</div>
			<div className="flex justify-between p-2 text-xs text-(--muted) @min-[38rem]:hidden">
				<span>{phaseLabels[draft.phase]}</span>
				<span>{current + 1} de 5</span>
			</div>
		</nav>
	);
}
const titles = {
	identity: "Quem é seu personagem?",
	class: "Qual é a sua classe?",
	attributes: "Distribua seus atributos",
	arsenal: "Prepare seu arsenal",
	review: "Confira sua ficha",
};
export function CreationStage({
	phase,
	direction,
	decision,
	children,
	survivor,
}: {
	phase: Phase;
	direction: number;
	decision?: Decision;
	children: ReactNode;
	survivor: boolean;
}) {
	const reduced = useReducedMotion();
	const heading = useRef<HTMLHeadingElement>(null);
	useLayoutEffect(() => {
		const region = decision && document.getElementById("creation-" + decision);
		const target =
			(region &&
				(region.querySelector<HTMLElement>("summary,input,button") ??
					region)) ||
			heading.current;
		target?.focus({ preventScroll: true });
		if (region) target?.scrollIntoView({ block: "center" });
		else
			document
				.getElementById("creation-top")
				?.scrollIntoView({ block: "start" });
	}, [decision]);
	return (
		<motion.section
			aria-label={phaseLabels[phase]}
			className="relative isolate min-w-0 space-y-5 border border-(--edge) bg-(--surface) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light p-4 md:p-5 [&_input]:rounded-none! [&_.ant-select-selector]:rounded-none!"
			initial={reduced ? false : { x: 14 * direction, opacity: 0.45 }}
			animate={{ x: 0, opacity: 1 }}
			transition={{ duration: 0.22 }}
		>
			<h2
				tabIndex={-1}
				ref={heading}
				className="border-b-2 border-(--edge) pb-3 font-serif text-3xl leading-tight tracking-tight text-balance outline-none @min-[52rem]:text-4xl"
			>
				{phase === "class" && survivor ? "Sobrevivente" : titles[phase]}
			</h2>
			{children}
		</motion.section>
	);
}
export function CreationFooter({
	phase,
	disabled,
	blocked,
	advanceBlocked = false,
	pending,
	go,
	advance,
	submit,
	enlarge,
}: {
	phase: Phase;
	disabled: boolean;
	blocked: boolean;
	advanceBlocked?: boolean;
	pending: boolean;
	go: Go;
	advance: (skip?: boolean) => void;
	submit: () => void;
	enlarge: () => void;
}) {
	return (
		<footer className="sticky bottom-[calc(5.875rem+env(safe-area-inset-bottom))] z-10 mt-auto flex min-h-17 flex-wrap items-center justify-between gap-1 isolate border-y border-(--edge) bg-(--canvas) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light px-3 py-2 md:bottom-0">
			<button
				aria-label="Anterior"
				type="button"
				disabled={disabled || phase === "identity"}
				onClick={() => go(phases[phases.indexOf(phase) - 1])}
				className="flex min-h-11 min-w-11 items-center gap-2 text-sm disabled:opacity-40"
			>
				<PiArrowLeft className="size-5" />
				<span className="hidden @min-[24rem]:inline">Anterior</span>
			</button>
			{phase !== "review" && (
				<button
					type="button"
					disabled={disabled}
					onClick={enlarge}
					aria-label="Ampliar ficha"
					className="flex min-h-11 items-center gap-1 text-sm font-semibold text-(--accent) @min-[46rem]:hidden"
				>
					<PiArrowsOutSimple />
					Ficha
				</button>
			)}
			{phase === "arsenal" && (
				<button
					type="button"
					disabled={disabled}
					aria-label="Pular arsenal"
					className="min-h-11 text-sm underline underline-offset-4"
					onClick={() => advance(true)}
				>
					Pular<span className="hidden @min-[28rem]:inline"> arsenal</span>
				</button>
			)}
			{phase === "review" ? (
				<RpgButton
					loading={pending}
					disabled={blocked || disabled}
					onClick={submit}
				>
					Criar personagem
				</RpgButton>
			) : (
				<RpgButton disabled={disabled || advanceBlocked} onClick={() => advance()}>
					Continuar
				</RpgButton>
			)}
		</footer>
	);
}
