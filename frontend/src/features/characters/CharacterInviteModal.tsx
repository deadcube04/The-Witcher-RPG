import { NotificationAction } from "@/shared/lib/notification-messages";
import { useRef, useState } from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RpgModal } from "@/components/overlay/RpgModal";
import { RpgButton, RpgInput } from "@/components/primitives/RpgControls";
import { can } from "@/shared/api/access";
import { campaignApi } from "@/shared/api/domains";
import { ApiError } from "@/shared/api/client";
import type { Campaign } from "@/shared/contracts/campaign";

type Validation =
	| { status: "idle" }
	| { status: "checking" }
	| { status: "valid"; campaign: Campaign }
	| { status: "error"; message: string };
type Props = {
	open: boolean;
	onClose: () => void;
	onContinue: (campaign?: Campaign) => void;
};

export function CharacterInviteModal(props: Props) {
	return (
		<RpgModal
			open={props.open}
			title="Criar ficha"
			onClose={props.onClose}
			width={480}
			focusFirstField
		>
			{props.open && <InviteForm onContinue={props.onContinue} />}
		</RpgModal>
	);
}

function InviteForm({ onContinue }: Pick<Props, "onContinue">) {
	const [validation, setValidation] = useState<Validation>({ status: "idle" });
	const generation = useRef(0);
	const queryClient = useQueryClient();
	const mutation = useMutation({
		meta: { notificationAction: NotificationAction.InviteValidate },
		mutationFn: (code: string) => campaignApi.resolveInvite(code),
	});
	const form = useForm({
		defaultValues: { code: "" },
		onSubmit: () => {
			if (validation.status === "valid") onContinue(validation.campaign);
		},
	});
	const validate = async (code: string) => {
		if (
			validation.status === "valid" &&
			validation.campaign.inviteCode === code
		)
			return;
		const request = ++generation.current;
		if (!code) {
			setValidation({ status: "idle" });
			return;
		}
		if (!/^[A-Za-z0-9_-]{22}$/.test(code)) {
			setValidation({
				status: "error",
				message: "Use o código de 22 caracteres enviado pelo mestre.",
			});
			return;
		}
		setValidation({ status: "checking" });
		try {
			const campaign = await mutation.mutateAsync(code);
			if (request !== generation.current) return;
			await queryClient.invalidateQueries({
				queryKey: ["character-campaigns"],
			});
			if (request === generation.current)
				setValidation({ status: "valid", campaign });
		} catch (error: unknown) {
			if (request !== generation.current) return;
			setValidation({
				status: "error",
				message:
					error instanceof ApiError &&
					(error.code === "CAMPAIGN_NOT_FOUND" ||
						error.code === "INVALID_REQUEST")
						? "Código inválido ou campanha indisponível. Confira com o mestre."
						: "Não foi possível validar. Saia do campo para tentar novamente.",
			});
		}
	};
	return (
		<form
			className="relative isolate space-y-5 border border-(--edge) bg-(--surface) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light p-4"
			onSubmit={(event) => {
				event.preventDefault();
				void form.handleSubmit();
			}}
		>
			<p className="border-b border-(--edge) pb-4 font-serif text-xl leading-6 text-(--ink)">
				Vai jogar em uma campanha? Insira o código enviado pelo mestre para
				criar sua ficha com as regras da mesa.
			</p>
			{can("linked") ? (
				<>
					<form.Field name="code">
						{(field) => (
							<RpgInput
								label="Código da campanha"
								value={field.state.value}
								hint="A validação acontece ao sair do campo."
								error={
									validation.status === "error" ? validation.message : undefined
								}
								onChange={(value) => {
									generation.current += 1;
									field.handleChange(value.trim());
									setValidation({ status: "idle" });
								}}
								onBlur={() => {
									field.handleBlur();
									void validate(field.state.value);
								}}
							/>
						)}
					</form.Field>
					<div
						role="status"
						aria-live="polite"
						className="min-h-6 text-sm leading-6"
					>
						{validation.status === "checking" && (
							<p className="text-(--muted)">Validando código…</p>
						)}
						{validation.status === "valid" && (
							<p>
								Campanha encontrada:{" "}
								<strong className="break-words text-(--accent)">
									{validation.campaign.name}
								</strong>
							</p>
						)}
					</div>
					<div className="[&>button]:w-full [&>button]:rounded-none!">
						<RpgButton
							submit
							disabled={validation.status !== "valid"}
							loading={validation.status === "checking"}
						>
							Criar ficha
						</RpgButton>
					</div>
				</>
			) : (
				<p className="text-sm text-(--muted)">
					Seu perfil permite criar fichas avulsas.
				</p>
			)}
			{can("sheets") && (
				<div className="border-t border-(--edge) pt-3 text-center">
					<button
						type="button"
						className="min-h-11 cursor-pointer text-sm text-(--muted) underline underline-offset-4 hover:text-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent)"
						onClick={() => onContinue()}
					>
						Criar ficha avulsa
					</button>
				</div>
			)}
		</form>
	);
}
