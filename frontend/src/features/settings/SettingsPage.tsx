import { Link } from "@tanstack/react-router";
import {
	PiArrowRightThin,
	PiBooksThin,
	PiPaletteThin,
	PiUserCircleThin,
} from "react-icons/pi";
import { ArchiveEyebrow } from "@/components/layout/ArchiveSurface";
import { PageHeader } from "@/components/navigation/PageHeader";

const preferences = [
	{
		to: "/settings/profile",
		title: "Perfil",
		description: "Nome, identificação e avatar usados no NEXUS.",
		Icon: PiUserCircleThin,
		index: "01",
	},
	{
		to: "/settings/appearance",
		title: "Aparência",
		description: "Tema global, atmosfera e comportamento da rail de navegação.",
		Icon: PiPaletteThin,
		index: "02",
	},
	{
		to: "/settings/systems",
		title: "Sistemas",
		description:
			"Sistema padrão: Ordem Paranormal. Consulte os sistemas disponíveis e escolha o sistema ativo.",
		Icon: PiBooksThin,
		index: "03",
	},
] as const;

export function SettingsPage() {
	return (
		<>
			<PageHeader
				eyebrow="05 / Preferências"
				title="Configurações"
				description="Configure seu perfil, a aparência e o sistema de jogo usado nos novos registros."
			/>
			<section className="overflow-hidden rounded-2xl border border-(--edge)/60 bg-(--surface)">
				<div className="border-b border-(--edge)/60 px-6 py-4">
					<ArchiveEyebrow>Índice de configurações</ArchiveEyebrow>
				</div>
				<ul className="grid gap-px bg-(--edge)/60 @min-[46rem]:grid-cols-2">
					{preferences.map(({ to, title, description, Icon, index }) => (
						<li
							key={to}
							className={
								to === "/settings/systems"
									? "@min-[46rem]:col-span-2"
									: undefined
							}
						>
							<Link
								to={to}
								className="group grid h-full min-h-32 grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-4 bg-(--surface) p-5 hover:bg-(--surface-raised) focus-visible:outline-2"
							>
								<span className="sr-only">{index}</span>
								<Icon aria-hidden="true" className="size-8 text-(--accent)" />
								<span>
									<span className="block font-serif text-3xl">{title}</span>
									<span className="mt-2 block text-sm text-(--muted)">
										{description}
									</span>
								</span>
								<PiArrowRightThin aria-hidden="true" className="size-5" />
							</Link>
						</li>
					))}
				</ul>
			</section>
		</>
	);
}
