import { NotificationAction } from "@/shared/lib/notification-messages";
import { z } from "zod";
import { useState } from "react";
import { Link, useBlocker } from "@tanstack/react-router";
import { useForm, useStore } from "@tanstack/react-form";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
	RpgButton,
	RpgInput,
	RpgSelect,
} from "@/components/primitives/RpgControls";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import {
	accounts,
	changeAccount,
	client,
	type Account,
} from "@/shared/api/access";

const rules = {
	name: z.string().trim().min(1).max(160),
	username: z.string().regex(/^[A-Za-z0-9_.-]{2,40}$/),
	email: z.union([z.literal(""), z.email().max(255)]),
};
const feedback = {
	name: "Informe um nome de até 160 caracteres.",
	username: "Use de 2 a 40 letras, números, pontos, traços ou sublinhados.",
	email: "Confira o endereço de e-mail.",
};
const roles = [
	{ label: "Usuário (USER)", value: "USER" },
	{ label: "Administrador (ADMIN)", value: "ADMIN" },
];
const statuses = [
	{ label: "Ativo", value: "ACTIVE" },
	{ label: "Suspenso", value: "SUSPENDED" },
	{ label: "Inativo", value: "INACTIVE" },
];
function AccountEditor({
	account,
	close,
}: {
	account: Account | null;
	close: () => void;
}) {
	const action = useMutation({
		meta: { notificationAction: NotificationAction.AccountSave },
		mutationFn: changeAccount,
		gcTime: 0,
		onSuccess: async () => {
			await client.invalidateQueries({ queryKey: accounts.queryKey });
		},
	});
	const form = useForm({
		defaultValues: {
			name: account?.name ?? "",
			username: account?.username ?? "",
			email: account?.email ?? "",
			role: String(account?.role ?? "USER"),
			status: String(account?.status ?? "ACTIVE"),
		},
		onSubmit: ({ value }) => {
			if (
				account &&
				(account.role !== value.role || account.status !== value.status) &&
				!confirm("Alterar o acesso e encerrar as sessões deste usuário?")
			)
				return;
			action.mutate(
				{
					id: account?.id,
					input: { ...value, name: value.name.trim() },
				},
				{ onSuccess: () => form.reset({ ...value, name: value.name.trim() }) },
			);
		},
	});
	const dirty =
		useStore(form.store, (state) => !state.isDefaultValue) &&
		!action.data?.temporaryPassword;
	const discard = () =>
		!dirty || confirm("Descartar as alterações desta conta?");
	useBlocker({ shouldBlockFn: () => !discard(), enableBeforeUnload: dirty });
	return (
		<section className="my-6 border-y border-(--edge) py-6">
			<h2 className="mb-5 wrap-anywhere font-serif text-3xl">
				{account ? "Editar conta de " + account.name : "Nova conta"}
			</h2>
			{!action.data?.temporaryPassword && (
				<form
					onSubmit={(event) => {
						event.preventDefault();
						void form.handleSubmit();
					}}
					className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
				>
					{(["name", "username", "email"] as const).map((key) => (
						<form.Field
							key={key}
							name={key}
							validators={{
								onSubmit: ({ value }) =>
									rules[key].safeParse(value).success
										? undefined
										: feedback[key],
							}}
						>
							{(f) => (
								<RpgInput
									error={f.state.meta.errors[0]}
									label={
										{
											name: "Nome",
											username: "Nome de usuário",
											email: "E-mail (opcional)",
										}[key]
									}
									value={f.state.value}
									onChange={(next) => {
										action.reset();
										f.handleChange(next);
									}}
									disabled={action.isPending}
								/>
							)}
						</form.Field>
					))}
					<form.Field name="role">
						{(f) => (
							<RpgSelect
								disabled={action.isPending}
								label="Perfil"
								options={roles}
								value={f.state.value}
								onChange={(next) => {
									action.reset();
									f.handleChange(next);
								}}
							/>
						)}
					</form.Field>
					<form.Field name="status">
						{(f) => (
							<RpgSelect
								disabled={action.isPending}
								label="Status"
								options={statuses}
								value={f.state.value}
								onChange={(next) => {
									action.reset();
									f.handleChange(next);
								}}
							/>
						)}
					</form.Field>
					<div className="flex flex-wrap items-end gap-2">
						<RpgButton submit loading={action.isPending}>
							{account ? "Salvar alterações" : "Criar conta"}
						</RpgButton>
						<RpgButton
							secondary
							disabled={action.isPending}
							onClick={() => {
								if (discard()) close();
							}}
						>
							Fechar
						</RpgButton>
					</div>
					{account && (
						<div className="flex flex-wrap gap-3 sm:col-span-2">
							<RpgButton
								secondary
								disabled={action.isPending}
								onClick={() => {
									if (confirm("Encerrar todas as sessões desta conta?"))
										action.mutate({
											id: account.id,
											action: "revoke-sessions",
										});
								}}
							>
								Revogar sessões
							</RpgButton>
							<RpgButton
								secondary
								disabled={action.isPending}
								onClick={() => {
									if (
										confirm(
											"Substituir a senha atual e encerrar todas as sessões?",
										)
									)
										action.mutate({
											id: account.id,
											action: "reset-credential",
										});
								}}
							>
								Gerar senha temporária
							</RpgButton>
						</div>
					)}
				</form>
			)}
			{action.isError && (
				<p role="alert" className="mt-4 text-(--danger)">
					{action.error.message}
				</p>
			)}
			{action.data &&
				(action.data.temporaryPassword ? (
					<div className="space-y-4">
						<p role="status">
							Senha temporária gerada. Guarde-a agora e envie ao jogador por um
							canal seguro.
						</p>
						<code className="block wrap-anywhere">
							{action.data.temporaryPassword}
						</code>
						<RpgButton onClick={close}>Concluir</RpgButton>
					</div>
				) : (
					<p role="status" className="mt-4">
						{action.variables?.action === "revoke-sessions"
							? "Sessões encerradas para " + account?.name + "."
							: "Alterações salvas na conta de " + account?.name + "."}
					</p>
				))}
		</section>
	);
}
function useListFilter(field: string) {
	const key = ["admin", "user-filter", field];
	const [value, set] = useState(() => client.getQueryData<string>(key) ?? "");
	return [
		value,
		(next: string) => {
			client.setQueryData(key, next);
			set(next);
		},
	] as const;
}
export function UsersPage() {
	const users = useQuery(accounts);
	const [edit, setEdit] = useState<string>();
	const [search, find] = useListFilter("search");
	const [role, setRole] = useListFilter("role");
	const [status, setStatus] = useListFilter("status");
	if (users.isPending) return <RpgSkeleton />;
	if (users.isError)
		return (
			<RpgErrorState error={users.error} retry={() => void users.refetch()} />
		);
	const list = users.data.filter(
		(u) =>
			(!role || u.role === role) &&
			(!status || u.status === status) &&
			(u.name + " " + u.username)
				.toLowerCase()
				.includes(search.toLowerCase().trim()),
	);
	return (
		<div className="mx-auto max-w-6xl">
			<Link
				to="/admin"
				className="inline-flex min-h-11 items-center text-(--accent) underline"
			>
				Administração
			</Link>
			<header className="mb-8 flex flex-wrap items-center justify-between gap-4">
				<h1 className="font-serif text-5xl">Usuários</h1>
				{edit === undefined && (
					<RpgButton onClick={() => setEdit("")}>Novo usuário</RpgButton>
				)}
			</header>
			{edit !== undefined ? (
				<AccountEditor
					key={edit}
					account={users.data.find((u) => u.id === edit) ?? null}
					close={() => setEdit(undefined)}
				/>
			) : (
				<>
					<div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-[2fr_1fr_1fr]">
						<div className="col-span-2 md:col-span-1">
							<RpgInput
								label="Buscar por nome ou usuário"
								value={search}
								onChange={find}
							/>
						</div>
						<RpgSelect
							label="Perfil"
							value={role}
							onChange={setRole}
							options={[{ label: "Todos", value: "" }, ...roles]}
						/>
						<RpgSelect
							label="Status"
							value={status}
							onChange={setStatus}
							options={[{ label: "Todos", value: "" }, ...statuses]}
						/>
					</div>
					{!list.length && (
						<p role="status">Nenhum usuário encontrado. Confira os filtros.</p>
					)}
					<ul className="divide-y divide-(--edge) border-y border-(--edge)">
						{list.map((u) => (
							<li
								key={u.id}
								className="grid items-center gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_10rem_auto]"
							>
								<div className="wrap-anywhere">
									<h2 className="font-serif text-2xl">{u.name}</h2>
									<p className="text-sm text-(--muted)">@{u.username}</p>
								</div>
								<p className="text-sm">
									{u.role} · {statuses.find((s) => s.value === u.status)?.label}
								</p>
								<div className="flex items-center gap-6">
									<Link
										className="inline-flex min-h-11 items-center font-semibold text-(--accent) underline"
										to="/admin/users/$userId/characters"
										params={{ userId: u.id }}
									>
										Ver fichas
									</Link>
									<RpgButton secondary onClick={() => setEdit(u.id)}>
										Editar
									</RpgButton>
								</div>
							</li>
						))}
					</ul>
				</>
			)}
		</div>
	);
}
