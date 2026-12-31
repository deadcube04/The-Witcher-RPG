import { NotificationAction } from "@/shared/lib/notification-messages";
import { useQuery } from "@tanstack/react-query";
import { MediaFrame } from "@/components/layout/ArchiveSurface";
import {
	MutationFeedback,
	RpgErrorState,
	RpgSkeleton,
} from "@/components/feedback/RemoteState";
import {
	SettingsLayout,
	SettingsSectionHeading,
} from "@/features/settings/SettingsLayout";
import { RpgButton } from "@/components/primitives/RpgControls";
import { preferencesApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import { systemArt } from "@/shared/lib/system-art";

export function SystemsPage() {
	const systems = useQuery(queries.systemCatalog);
	const preferences = useQuery(queries.preferences);
	const mutation = useDomainMutation(
		preferencesApi.update,
		[keys.preferences],
		NotificationAction.SystemSelect,
	);
	if (systems.isPending || preferences.isPending) return <RpgSkeleton />;
	if (systems.isError)
		return (
			<RpgErrorState
				error={systems.error}
				retry={() => void systems.refetch()}
			/>
		);
	if (preferences.isError)
		return (
			<RpgErrorState
				error={preferences.error}
				retry={() => void preferences.refetch()}
			/>
		);
	const active =
		systems.data.find(
			(system) =>
				system.id === preferences.data.activeSystemId &&
				system.status === "available",
		) ??
		systems.data.find(
			(system) =>
				system.slug === "ordem-paranormal" && system.status === "available",
		);
	const remaining = systems.data.filter((system) => system.id !== active?.id);
	return (
		<SettingsLayout
			active="/settings/systems"
			title="Sistemas de jogo"
			description="Ordem Paranormal é o sistema padrão. O sistema ativo define o contexto dos novos registros."
		>
			<div className="grid gap-6 @min-[56rem]:grid-cols-[minmax(14rem,0.85fr)_minmax(0,1.4fr)] @min-[56rem]:items-start">
				{active && (
					<MediaFrame
						src={systemArt(active.slug)}
						alt={`Ilustração de ${active.name}`}
						priority
						className="rounded-sm! border-[5px] border-(--edge) [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_30_stretch] [[data-color-mode=light]_&]:[border-image:none]"
					>
						<div className="flex min-h-80 max-w-3xl flex-col justify-between gap-8 p-5 sm:p-6">
							<p className="w-fit border border-white/45 bg-black/50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
								Sistema ativo
							</p>
							<div>
								<h2 className="font-serif text-4xl leading-none text-white">
									{active.name}
								</h2>
								<p className="mt-5 max-w-xl text-base leading-7 text-white/70">
									{active.description}
								</p>
								<div className="mt-6 inline-flex border-t border-white/45 pt-3 text-xs font-semibold uppercase tracking-wider text-white">
									Sistema selecionado
								</div>
							</div>
						</div>
					</MediaFrame>
				)}
				<section aria-label="Outros sistemas">
					<SettingsSectionHeading title="Outros sistemas" />
					{remaining.length === 0 ? (
						<p className="border border-(--edge)/70 p-4 text-sm text-(--muted)">
							Não há outros sistemas listados.
						</p>
					) : (
						<ul className="divide-y divide-(--edge)/70 border border-(--edge)/70 bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay">
							{remaining.map((system) => (
								<li
									key={system.id}
									className="grid gap-4 p-4 sm:grid-cols-[6rem_minmax(0,1fr)]"
								>
									<img
										src={systemArt(system.slug)}
										alt=""
										loading="lazy"
										className="h-28 w-full border border-(--edge)/70 object-cover object-center sm:aspect-square sm:h-auto"
									/>
									<div className="min-w-0">
										<h3 className="font-serif text-3xl font-semibold leading-tight">
											{system.name}
										</h3>
										<p className="mt-1 text-sm leading-6 text-(--muted)">
											{system.description}
										</p>
										<p className="my-3 text-xs font-semibold text-(--muted)">
											{system.status === "available"
												? "Ficha completa disponível"
												: "Sistema indisponível · seleção desabilitada"}
										</p>
										<RpgButton
											secondary
											disabled={
												mutation.isPending || system.status !== "available"
											}
											onClick={() => {
												if (system.status !== "available") return;
												const currentTheme = preferences.data.activeThemeId;
												const activeThemeId =
													currentTheme === null ||
													system.availableThemes.includes(currentTheme)
														? currentTheme
														: "nexus";
												mutation.mutate({
													activeSystemId: system.id,
													activeThemeId,
												});
											}}
										>
											{system.status === "available"
												? `Selecionar ${system.name}`
												: "Indisponível para seleção"}
										</RpgButton>
									</div>
								</li>
							))}
						</ul>
					)}
				</section>
			</div>
			<div className="mt-5">
				<MutationFeedback error={mutation.error} success={mutation.isSuccess} />
			</div>
		</SettingsLayout>
	);
}
