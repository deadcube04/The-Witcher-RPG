import { useQuery } from "@tanstack/react-query";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { queries } from "@/shared/api/queries";
import { ProfileForm } from "@/features/settings/ProfileForm";
import {
	SettingsLayout,
	SettingsSectionHeading,
} from "@/features/settings/SettingsLayout";
import { Link } from "@tanstack/react-router";
import { Security } from "@/features/access/AccessPages";

export function ProfilePage() {
	const user = useQuery(queries.user);
	if (user.isPending) return <RpgSkeleton />;
	if (user.isError)
		return (
			<RpgErrorState error={user.error} retry={() => void user.refetch()} />
		);
	return (
		<SettingsLayout
			active="/settings/profile"
			title="Perfil"
			description="Sua identidade nas histórias que você compartilha."
		>
			<div className="grid gap-6 @min-[56rem]:grid-cols-[minmax(0,1.7fr)_minmax(15rem,0.9fr)] @min-[56rem]:items-start">
				<section
					aria-label="Editar perfil"
					className="border border-(--edge)/70 bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay p-4 sm:p-6"
				>
					<SettingsSectionHeading title="Dados pessoais" />
					<ProfileForm user={user.data} />
				</section>
				<aside
					aria-label="Resumo do perfil"
					className="min-w-0 border-[4px] border-(--edge) bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay p-5 [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_30_stretch] [[data-color-mode=light]_&]:[border-image:none]"
				>
					<h2 className="font-serif text-3xl font-semibold border-b border-(--edge) pb-3">
						Seu registro
					</h2>
					<dl className="mt-2 divide-y divide-(--edge)/65">
						<div className="py-3">
							<dt className="text-xs font-semibold uppercase tracking-wide text-(--muted)">
								Nome
							</dt>
							<dd className="mt-1 font-serif text-2xl wrap-anywhere">
								{user.data.name}
							</dd>
						</div>
						<div className="py-3">
							<dt className="text-xs font-semibold uppercase tracking-wide text-(--muted)">
								Acesso
							</dt>
							<dd className="mt-1 font-mono text-sm wrap-anywhere">
								@{user.data.username}
							</dd>
						</div>
					</dl>
					<p className="mt-4 text-sm leading-6 text-(--muted)">
						Essas informações identificam sua conta no NEXUS.
					</p>
				</aside>
			</div>
			<div className="mt-8 border border-(--edge)/70 bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay px-4 sm:px-6 [&>section]:mt-0 [&>section]:border-0">
				<Security />
			</div>
			{user.data.role === "ADMIN" && (
				<section className="mt-6 border border-(--edge)/70 bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay p-4 sm:p-6">
					<SettingsSectionHeading title="Administração" />
					<div className="flex flex-wrap items-center justify-between gap-4">
						<p className="max-w-2xl text-sm leading-6 text-(--muted)">
							Acompanhe falhas registradas e mantenha as regras de retenção.
						</p>
						<Link
							to="/admin"
							className="inline-flex min-h-11 items-center rounded-xs bg-[color:var(--archive-action,var(--accent))] px-5 font-semibold text-[color:var(--archive-action-ink,var(--on-accent))] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)"
						>
							Abrir administração
						</Link>
					</div>
				</section>
			)}
		</SettingsLayout>
	);
}
