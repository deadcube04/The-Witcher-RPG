import {
	NexusEncyclopediaIcon,
	NexusSettingsIcon,
	NexusSheetIcon,
} from "@/components/primitives/NexusFieldIcon";
import { Link } from "@tanstack/react-router";
import { PiArrowRightThin } from "react-icons/pi";
import {
	SettingsLayout,
	SettingsSectionHeading,
} from "@/features/settings/SettingsLayout";

const preferences = [
	{
		to: "/settings/profile",
		title: "Perfil",
		description: "Nome, identificação e avatar usados no NEXUS.",
		Icon: NexusSheetIcon,
	},
	{
		to: "/settings/appearance",
		title: "Aparência",
		description: "Tema global, atmosfera e comportamento do menu lateral.",
		Icon: NexusSettingsIcon,
	},
	{
		to: "/settings/systems",
		title: "Sistemas",
		description:
			"Consulte os sistemas disponíveis e escolha o sistema ativo. Ordem Paranormal é o padrão.",
		Icon: NexusEncyclopediaIcon,
	},
] as const;

export function SettingsPage() {
	return (
		<SettingsLayout
			title="Configurações"
			description="Ajuste sua identidade, a atmosfera da mesa e o sistema dos novos registros."
		>
			<section className="max-w-5xl">
				<SettingsSectionHeading title="Preferências" />
				<ul className="divide-y divide-(--edge)/70 border border-(--edge)/70 bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay">
					{preferences.map(({ to, title, description, Icon }) => (
						<li key={to}>
							<Link
								to={to}
								className="group grid min-h-28 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-4 p-4 hover:bg-(--surface-raised)/70 focus-visible:outline-2 focus-visible:outline-offset-[-3px] sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:p-6"
							>
								<span className="grid aspect-square place-items-center border border-(--edge)/70 bg-(--canvas)/50">
									<Icon
										aria-hidden="true"
										className="size-6 text-(--accent) sm:size-9"
									/>
								</span>
								<span>
									<span className="block font-serif text-3xl font-semibold leading-tight">
										{title}
									</span>
									<span className="mt-1 block text-sm leading-6 text-(--muted)">
										{description}
									</span>
								</span>
								<PiArrowRightThin
									aria-hidden="true"
									className="size-6 shrink-0 text-(--accent) group-hover:text-(--ink)"
								/>
							</Link>
						</li>
					))}
				</ul>
			</section>
		</SettingsLayout>
	);
}
