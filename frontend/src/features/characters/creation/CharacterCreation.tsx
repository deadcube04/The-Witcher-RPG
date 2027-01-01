import { useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { PiArrowLeft, PiArrowsOutSimple, PiCheck, PiX } from "react-icons/pi";
import { RpgButton } from "@/components/primitives/RpgControls";
import { RpgModal } from "@/components/overlay/RpgModal";
import {
	MutationFeedback,
	RpgErrorState,
} from "@/components/feedback/RemoteState";
import { CreationIdentity } from "@/features/characters/creation/CreationIdentity";
import { CreationChoices } from "@/features/characters/creation/CreationChoices";
import { CreationOptional } from "@/features/characters/creation/CreationOptional";
import { CreationAttributes } from "@/features/characters/creation/CreationAttributes";
import { CreationSheet } from "@/features/characters/creation/CreationSheet";
import {
	PhaseBar,
	CreationStage,
	CreationFooter,
} from "@/features/characters/creation/CreationStage";
import { phaseLabels, type Go } from "@/features/characters/creation/model";
import {
	useCreation,
	type CreationProps,
} from "@/features/characters/creation/useCreation";
import type { RpgSystem } from "@/shared/contracts/rpg-system";

type Props = CreationProps & {
	systems: RpgSystem[];
	error: Error | null;
	systemLocked?: boolean;
};
export function CharacterCreation(props: Props) {
	const { pending, systemLocked = false, systems, campaigns, error } = props;
	const state = useCreation(props);
	const {
		draft,
		navigation,
		context,
		displayContext,
		assisted,
		assistedCreation,
		missingAssistedRules,
		modeMismatch,
		persistence,
		busy,
		go,
		advance,
		issues,
		update,
		select,
		supplement,
		campaign,
	} = state;
	const { input, phase, selections } = draft;
	const data = input.systemData;
	const review = phase === "review";
	const reduced = useReducedMotion();
	const navigate = useNavigate();
	const sheet = { draft, go, supplement, campaign, context: displayContext };
	const destination = useRef<Parameters<Go> | null>(null);
	const leavePreview: Go = (phase, decision) => {
		destination.current = [phase, decision];
		state.setEnlarged(false);
	};
	const exit =
		systemLocked && campaign ? `/campaigns/${campaign.id}` : "/characters";
	if (state.savedId)
		return (
			<motion.div
				role="status"
				initial={{ opacity: 0.7 }}
				animate={{ opacity: 1 }}
				transition={{ duration: reduced ? 0 : 0.28 }}
				onAnimationComplete={() =>
					void navigate({ to: `/characters/${state.savedId}` })
				}
				className="flex min-h-80 items-center justify-center gap-3 font-serif text-3xl"
			>
				<PiCheck /> Personagem criado
			</motion.div>
		);
	if (!state.ready)
		return (
			<section className="mx-auto max-w-2xl relative isolate space-y-5 border border-(--edge) bg-(--surface) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light px-6 py-10">
				<Link to={exit} className="text-sm underline">
					Sair da criação
				</Link>
				<h1 className="font-serif text-4xl">Sua criação está guardada</h1>
				<p className="wrap-anywhere">
					{input.name || "Personagem sem nome"} · {phaseLabels[phase]}
				</p>
				{state.recovery.error && <p role="alert">{state.recovery.error}</p>}
				<div className="flex flex-wrap gap-3">
					<RpgButton onClick={() => state.resume()}>
						Continuar criação
					</RpgButton>
					<RpgButton secondary onClick={() => state.resume(true)}>
						Começar novamente
					</RpgButton>
				</div>
			</section>
		);
	return (
		<div
			id="creation-top"
			className="@container mx-auto flex min-h-[calc(100dvh-11rem)] max-w-[1480px] flex-col md:min-h-[calc(100dvh-5rem)]"
		>
			<div className="relative isolate flex flex-wrap items-center justify-between gap-x-2 border-b-2 border-(--edge) bg-[image:var(--archive-header-image,url('/textures/nexus-archive-header.webp'))] bg-size-[auto_100%] bg-right bg-no-repeat py-3 text-sm before:absolute before:inset-0 before:-z-10 before:bg-linear-to-r before:from-(--canvas) before:via-(--canvas)/90 before:to-(--canvas)/40">
				<Link
					to={exit}
					disabled={busy}
					onClick={persistence.flush}
					className="flex min-h-11 items-center gap-2 hover:underline"
				>
					<PiArrowLeft />
					Sair da criação
				</Link>
				{!review && (
					<div className="ml-auto mr-5 hidden items-center gap-3 @min-[46rem]:flex">
						<span role="status" className="text-xs text-(--muted)">
							{context.isFetching ? "Calculando…" : ""}
						</span>
						<button
							type="button"
							onClick={() => state.setEnlarged(true)}
							className="flex min-h-11 items-center gap-2 text-sm hover:underline"
						>
							<PiArrowsOutSimple /> Ampliar ficha
						</button>
					</div>
				)}
				<span
					role="status"
					className="flex items-center gap-1 text-xs text-(--muted)"
				>
					{persistence.error ? (
						"Sem salvamento"
					) : !state.started ? (
						"Salvamento automático"
					) : persistence.saved ? (
						<>
							Rascunho salvo <PiCheck className="text-(--success)" />
						</>
					) : (
						"Salvando…"
					)}
				</span>
			</div>
			<h1 className="my-3 font-serif text-4xl font-semibold leading-none">
				Criar personagem
			</h1>
			<PhaseBar draft={draft} issues={issues} go={go} disabled={busy || modeMismatch} />
			{(persistence.error || state.recovery.error) && (
				<p role="alert">{persistence.error ?? state.recovery.error}</p>
			)}
			{state.notice && (
				<div
					role="alert"
					className="mb-3 flex items-center justify-between gap-2 border border-(--edge) bg-(--surface) px-3 py-2 text-sm"
				>
					{state.notice}
					<button
						type="button"
						className="size-11"
						aria-label="Fechar aviso"
						onClick={() => state.setNotice("")}
					>
						<PiX />
					</button>
				</div>
			)}
			{modeMismatch && (
				<div role="alert" className="mb-3 space-y-2 border border-(--danger) p-3 text-sm">
					<p>As regras da campanha e os dados do servidor não correspondem. Atualizando a campanha; a criação ficará bloqueada até reconciliar as regras e a progressão inicial.</p>
					<RpgButton secondary onClick={() => void state.refreshCampaignRules()}>
						Atualizar campanha e regras
					</RpgButton>
				</div>
			)}
			{missingAssistedRules && (
				<div role="alert" className="mb-3 space-y-2 border border-(--danger) p-3 text-sm">
					<p>Regras da criação assistida indisponíveis no servidor. As escolhas obrigatórias e a criação da ficha ficam bloqueadas até receber as regras.</p>
					<RpgButton secondary onClick={() => void context.refetch()}>
						Atualizar regras
					</RpgButton>
				</div>
			)}
			{context.isError && (
				<RpgErrorState
					error={context.error}
					retry={() => void context.refetch()}
				/>
			)}
			<div
				inert={pending || modeMismatch}
				className={`grid min-w-0 items-start gap-5 pb-6 ${review ? "" : "@min-[46rem]:grid-cols-[minmax(0,3fr)_minmax(18rem,2fr)] @min-[60rem]:gap-9"}`}
			>
				<CreationStage
					key={navigation.key}
					phase={phase}
					direction={navigation.direction}
					decision={navigation.decision}
					survivor={
						data.kind === "ordem-paranormal" &&
						data.progressionMode === "survivor"
					}
				>
					{phase === "identity" && (
						<CreationIdentity
							input={input}
							update={update}
							systems={systems}
							campaigns={campaigns}
							campaign={campaign}
							locked={systemLocked}
							busy={state.setPhotoBusy}
							decision={navigation.decision}
						/>
					)}
					{phase !== "identity" && context.isPending && (
						<p role="status">Carregando opções da ficha…</p>
					)}
					{context.data && data.kind === "ordem-paranormal" && (
						<>
							{phase === "class" && (
								<CreationChoices
									options={context.data.options}
									data={data}
									supplement={supplement}
									decision={navigation.decision}
									assisted={assisted}
									assistedCreation={assistedCreation}
									onChange={(systemData) => update({ ...input, systemData })}
								/>
							)}
							{phase === "attributes" && (
								<CreationAttributes
									options={context.data.options}
									data={data}
									skills={selections.skills}
									assisted={assisted}
									budget={assistedCreation?.skills}
									open={navigation.decision === "skills"}
									onChange={(systemData) => update({ ...input, systemData })}
									onSkills={(skills) =>
										select({ ...selections, skills }, "skills")
									}
									skip={() => advance(true)}
								/>
							)}
							{phase === "arsenal" && (context.isPlaceholderData || (assisted && !assistedCreation)) && (
								<p role="status">Atualizando opções do arsenal…</p>
							)}
							{phase === "arsenal" && !context.isPlaceholderData && (!assisted || !!assistedCreation) && (
								<CreationOptional
									context={displayContext ?? context.data}
									decision={navigation.decision}
									value={selections}
									onChange={select}
									skip={state.skipTab}
								/>
							)}
						</>
					)}
					{review && issues.length > 0 && (
						<div
							role="alert"
							className="flex flex-wrap items-center gap-x-5 text-sm"
						>
							<strong>Pendências</strong>
							{issues.map((i) => (
								<button
									type="button"
									key={i.decision}
									onClick={() => go(i.phase, i.decision)}
									className="min-h-11 text-(--accent) underline underline-offset-4"
								>
									{i.label}
								</button>
							))}
						</div>
					)}
					{review &&
						!issues.length &&
						context.data &&
						!context.data.resources &&
						!context.isFetching && (
							<button
								type="button"
								className="min-h-11 underline"
								onClick={() => go("identity", "progression")}
							>
								Recursos indisponíveis. Revise a progressão.
							</button>
						)}
				</CreationStage>
				<motion.aside
					layout={!reduced}
					layoutDependency={review}
					transition={{ duration: 0.3, ease: "easeOut" }}
					className={
						review
							? "mx-auto w-full max-w-5xl"
							: "sticky top-14 hidden max-h-[calc(100dvh-8.5rem)] min-w-0 overflow-y-auto [scrollbar-width:thin] @min-[46rem]:block"
					}
				>
					<CreationSheet {...sheet} expanded={review} />
				</motion.aside>
			</div>
			<MutationFeedback error={error} success={false} />
			<CreationFooter
				phase={phase}
				disabled={busy || modeMismatch}
				blocked={state.blocked}
				advanceBlocked={state.advanceBlocked}
				pending={pending}
				go={go}
				advance={advance}
				submit={state.submit}
				enlarge={() => state.setEnlarged(true)}
			/>
			<RpgModal
				open={state.enlarged}
				title="Prévia da ficha"
				width={960}
				onClose={() => state.setEnlarged(false)}
				afterClose={() => {
					const target = destination.current;
					destination.current = null;
					if (target) go(...target);
				}}
			>
				<CreationSheet {...sheet} go={leavePreview} expanded />
			</RpgModal>
		</div>
	);
}
