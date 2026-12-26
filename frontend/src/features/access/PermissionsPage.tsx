import { NotificationAction } from "@/shared/lib/notification-messages";
import { useState } from "react";
import { Link, useBlocker } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PiLockSimple } from "react-icons/pi";
import { RpgButton, RpgCheckbox } from "@/components/primitives/RpgControls";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import {
	permissions,
	savePermissions,
	client,
	type Feature,
} from "@/shared/api/access";

function Fixed({ enabled = true }: { enabled?: boolean }) {
	return (
		<span className="flex items-center justify-center gap-1 text-sm">
			<PiLockSimple aria-label="Bloqueado" />
			{enabled ? "Sim" : "Não"}
		</span>
	);
}
function Matrix({ items }: { items: Feature[] }) {
	const [changes, set] = useState<Record<string, boolean>>({});
	const [beforeRestore, remember] = useState<Record<string, boolean>>();
	const save = useMutation({
		meta: { notificationAction: NotificationAction.PermissionsSave },
		mutationFn: savePermissions,
		onSuccess: async () => {
			await client.invalidateQueries({ queryKey: permissions.queryKey });
			set({});
			remember(undefined);
		},
	});
	const enabled = (f: Feature) => changes[f.code] ?? f.enabled;
	const changed = items.filter((f) => enabled(f) !== f.enabled);
	const pending = changed.length > 0;
	useBlocker({
		shouldBlockFn: () =>
			pending && !confirm("Descartar as alterações de permissões?"),
		enableBeforeUnload: pending,
	});
	const summary = changed
		.map((f) => (enabled(f) ? "Permitir " : "Revogar ") + f.name)
		.join("\n");
	const values = (defaults = false) =>
		Object.fromEntries(
			items
				.filter((f) => f.configurable)
				.map((f) => [f.code, defaults ? f.initial : enabled(f)]),
		);
	const conflict = items.find(
		(f) => enabled(f) && f.requires && !values()[f.requires],
	);
	const required = (f: Feature) =>
		items.find((item) => item.code === f.requires)?.name;
	return (
		<>
			<div className="sticky top-11 z-10 border-b border-(--edge) bg-(--canvas) py-2">
				<div className="flex flex-wrap items-center justify-between gap-1">
					<p role="status" className="text-sm">
						{save.isPending
							? "Salvando…"
							: conflict
								? conflict.name + " exige " + required(conflict)
								: save.isError
									? save.error.message
									: pending
										? "Alterações pendentes (" + changed.length + ")"
										: save.isSuccess
											? "Permissões salvas."
											: "Permissões atuais"}
					</p>
					{pending && (
						<button
							type="button"
							disabled={save.isPending}
							className="min-h-11 cursor-pointer text-sm text-(--accent) underline"
							onClick={() => {
								save.reset();
								set({});
								remember(undefined);
							}}
						>
							Descartar alterações
						</button>
					)}
				</div>
				<div className="flex flex-wrap justify-end gap-2">
					{beforeRestore ? (
						<RpgButton
							secondary
							disabled={save.isPending}
							onClick={() => {
								set(beforeRestore);
								remember(undefined);
								save.reset();
							}}
						>
							Desfazer
						</RpgButton>
					) : (
						<RpgButton
							secondary
							disabled={save.isPending}
							onClick={() => {
								save.reset();
								remember(changes);
								set(values(true));
							}}
						>
							Restaurar padrão
						</RpgButton>
					)}
					<RpgButton
						disabled={!pending || !!conflict}
						loading={save.isPending}
						onClick={() => {
							if (
								confirm(
									"Aplicar a todas as contas com perfil USER?\n\n" + summary,
								)
							)
								save.mutate(values());
						}}
					>
						Salvar alterações
					</RpgButton>
				</div>
			</div>
			<table className="w-full table-fixed text-left">
				<thead className="text-center text-sm">
					<tr className="border-b border-(--edge)">
						<th scope="col" className="py-4 text-left">
							Funcionalidade
						</th>
						<th scope="col" className="w-16 sm:w-32">
							ADMIN
						</th>
						<th scope="col" className="w-16 sm:w-32">
							USER
						</th>
					</tr>
				</thead>
				<tbody>
					{items.map((f) => (
						<tr key={f.code} className="border-b border-(--edge)">
							<th scope="row" className="py-3 font-normal">
								<details className="wrap-anywhere">
									<summary className="min-h-11 cursor-pointer py-2 font-semibold">
										{f.name}
									</summary>
									<p className="my-2 text-sm text-(--muted)">{f.description}</p>
									<code className="text-xs">{f.routes}</code>
								</details>
								{f.requires && (
									<p
										className={
											enabled(f) && !values()[f.requires]
												? "text-sm text-(--danger)"
												: "text-sm text-(--muted)"
										}
									>
										Exige {required(f)}
									</p>
								)}
							</th>
							<td>
								<Fixed />
							</td>
							<td>
								{f.configurable ? (
									<div className="flex justify-center">
										<RpgCheckbox
											disabled={save.isPending}
											label={f.name + " para USER"}
											checked={enabled(f)}
											onChange={(on) => {
												save.reset();
												set({ ...changes, [f.code]: on });
											}}
											compact
										/>
									</div>
								) : (
									<Fixed enabled={f.enabled} />
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</>
	);
}
export function PermissionsPage() {
	const result = useQuery(permissions);
	if (result.isPending) return <RpgSkeleton />;
	if (result.isError)
		return (
			<RpgErrorState error={result.error} retry={() => void result.refetch()} />
		);
	return (
		<div className="mx-auto max-w-5xl">
			<Link
				to="/admin"
				className="inline-flex min-h-11 items-center text-(--accent) underline"
			>
				Administração
			</Link>
			<h1 className="font-serif text-5xl">Permissões</h1>
			<p className="my-5 text-(--muted)">
				As mudanças afetam todas as contas com perfil USER. Abra uma
				funcionalidade para ver a descrição e as rotas disponíveis.
			</p>
			{result.data.length ? (
				<Matrix items={result.data} />
			) : (
				<p>Nenhuma funcionalidade cadastrada.</p>
			)}
		</div>
	);
}
