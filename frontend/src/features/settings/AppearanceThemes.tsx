import { RpgCheckbox } from "@/components/primitives/RpgControls";
import {
	defaultTheme,
	nexusArchiveDark,
	nexusLight,
	themes,
} from "@/features/themes/definitions";
import { AppearanceThemeCard } from "@/features/settings/AppearanceThemeCard";
import { SettingsSectionHeading } from "@/features/settings/SettingsLayout";
import type {
	PreferencesPatch,
	ThemeId,
	UserPreferences,
} from "@/shared/contracts/preferences";

type Props = {
	preferences: UserPreferences;
	available: ThemeId[];
	pending: boolean;
	onSelect: (patch: PreferencesPatch) => void;
};
export function AppearanceThemes({
	preferences,
	available,
	pending,
	onSelect,
}: Props) {
	const automatic =
		preferences.activeThemeId === "nexus" && preferences.colorMode === "system";
	return (
		<div className="space-y-8">
			<section aria-label="Temas NEXUS">
				<SettingsSectionHeading
					title="NEXUS"
					description="Uma identidade para todas as suas histórias."
				/>
				<div className="mb-5 border border-(--edge)/70 bg-(--surface) px-4 py-3">
					<RpgCheckbox
						label="Seguir o sistema"
						checked={automatic}
						disabled={pending}
						onChange={(checked) =>
							onSelect({
								activeThemeId: "nexus",
								colorMode: checked
									? "system"
									: window.matchMedia("(prefers-color-scheme: dark)").matches
										? "dark"
										: "light",
							})
						}
					/>
					<p className="mt-2 text-xs text-(--muted)">
						Alterna entre claro e escuro conforme a preferência do dispositivo.
						Escolher uma opção abaixo desativa o automático.
					</p>
				</div>
				<div className="grid gap-3 @min-[34rem]:grid-cols-2">
					{[
						nexusLight,
						{
							...nexusArchiveDark,
							description: "Papel escuro, marfim e vermelho de impressão.",
						},
					].map((theme) => (
						<AppearanceThemeCard
							key={theme.mode}
							theme={theme}
							active={
								preferences.activeThemeId === "nexus" &&
								preferences.colorMode === theme.mode
							}
							pending={pending}
							onSelect={() =>
								onSelect({ activeThemeId: "nexus", colorMode: theme.mode })
							}
						/>
					))}
				</div>
			</section>
			<section aria-label="Temas Ordem">
				<SettingsSectionHeading
					title="Ordem"
					description="Arquivo e os cinco elementos. Todos mantêm sua aparência escura; Arquivo pode ser usado em qualquer sistema."
				/>
				<div className="grid gap-3 @min-[34rem]:grid-cols-2 @min-[54rem]:grid-cols-3">
					{[defaultTheme, ...themes].map((theme) => {
						const id = theme.id === "neutral" ? null : theme.id;
						return (
							<AppearanceThemeCard
								key={theme.id}
								theme={theme}
								active={preferences.activeThemeId === id}
								pending={pending}
								unavailable={id !== null && !available.includes(id)}
								onSelect={() => onSelect({ activeThemeId: id })}
							/>
						);
					})}
				</div>
			</section>
		</div>
	);
}
