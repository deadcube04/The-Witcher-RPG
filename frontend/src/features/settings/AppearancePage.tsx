import { NotificationAction } from "@/shared/lib/notification-messages";
import { useQuery } from "@tanstack/react-query";
import {
	MutationFeedback,
	RpgErrorState,
	RpgSkeleton,
} from "@/components/feedback/RemoteState";
import {
	SettingsLayout,
	SettingsSectionHeading,
} from "@/features/settings/SettingsLayout";
import { RpgSelect } from "@/components/primitives/RpgControls";
import { preferencesApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import { AppearanceThemes } from "@/features/settings/AppearanceThemes";
import { useThemeMutation } from "@/features/themes/useThemeMutation";

export function AppearancePage() {
	const preferences = useQuery(queries.preferences);
	const systems = useQuery(queries.systems);
	const mutation = useThemeMutation();
	const sidebarMutation = useDomainMutation(
		preferencesApi.update,
		[keys.preferences],
		NotificationAction.SidebarSave,
	);
	if (preferences.isPending || systems.isPending) return <RpgSkeleton />;
	if (preferences.isError)
		return (
			<RpgErrorState
				error={preferences.error}
				retry={() => void preferences.refetch()}
			/>
		);
	if (systems.isError)
		return (
			<RpgErrorState
				error={systems.error}
				retry={() => void systems.refetch()}
			/>
		);
	const available =
		systems.data.find((system) => system.id === preferences.data.activeSystemId)
			?.availableThemes ?? [];
	const pending = mutation.isPending || sidebarMutation.isPending;
	return (
		<SettingsLayout
			active="/settings/appearance"
			title="Aparência"
			description="Escolha a aparência do NEXUS e mantenha suas histórias por perto."
		>
			<section className="mb-8 border border-(--edge)/70 bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay p-4 sm:p-5">
				<SettingsSectionHeading title="Menu lateral" />
				<div className="grid items-center gap-4 @min-[44rem]:grid-cols-[minmax(0,1fr)_minmax(16rem,0.8fr)]">
					<div>
						<p className="max-w-[55ch] text-sm leading-6 text-(--muted)">
							Escolha se o menu lateral permanece aberto ou expande apenas
							durante a interação.
						</p>
					</div>
					<RpgSelect
						label="Exibição do menu"
						value={preferences.data.sidebarMode}
						onChange={(value) => {
							if (
								value === "collapsed" ||
								value === "expanded" ||
								value === "always-collapsed"
							)
								sidebarMutation.mutate({ sidebarMode: value });
						}}
						disabled={pending}
						options={[
							{
								value: "collapsed",
								label: "Retraída (expande ao passar o mouse)",
							},
							{ value: "expanded", label: "Expandida" },
							{ value: "always-collapsed", label: "Sempre retraída" },
						]}
					/>
				</div>
				<MutationFeedback
					error={sidebarMutation.error}
					success={sidebarMutation.isSuccess}
				/>
			</section>
			<AppearanceThemes
				preferences={preferences.data}
				available={available}
				pending={pending}
				onSelect={(patch) => mutation.mutate(patch)}
			/>
			<div className="mt-6">
				<MutationFeedback error={mutation.error} success={mutation.isSuccess} />
			</div>
		</SettingsLayout>
	);
}
