import { NotificationAction } from "@/shared/lib/notification-messages";
import { useState } from "react";
import { PhotoField } from "@/features/media/PhotoField";
import { useForm } from "@tanstack/react-form";
import { MutationFeedback } from "@/components/feedback/RemoteState";
import { RpgForm } from "@/components/forms/RpgForm";
import { RpgButton, RpgInput } from "@/components/primitives/RpgControls";
import { userApi } from "@/shared/api/domains";
import { keys, useDomainMutation } from "@/shared/api/queries";
import { profileInputSchema, type User } from "@/shared/contracts/user";
import { fieldError } from "@/shared/lib/form-error";

export function ProfileForm({ user }: { user: User }) {
	const [photoBusy, setPhotoBusy] = useState(false);
	const mutation = useDomainMutation(
		userApi.update,
		[keys.user],
		NotificationAction.ProfileSave,
	);
	const form = useForm({
		defaultValues: {
			name: user.name,
			username: user.username,
			avatarUrl: user.avatarUrl,
		},
		validators: { onSubmit: profileInputSchema },
		onSubmit: async ({ value }) => {
			await mutation.mutateAsync(value).catch(() => undefined);
		},
	});
	return (
		<RpgForm onSubmit={() => form.handleSubmit()}>
			<div className="grid gap-5 @min-[36rem]:grid-cols-2">
				<form.Field name="name">
					{(field) => (
						<RpgInput
							label="Nome"
							value={field.state.value}
							onChange={field.handleChange}
							onBlur={field.handleBlur}
							disabled={mutation.isPending}
							error={fieldError(field.state.meta.errors)}
						/>
					)}
				</form.Field>
				<form.Field name="username">
					{(field) => (
						<RpgInput
							label="Nome de usuário"
							value={field.state.value}
							onChange={field.handleChange}
							onBlur={field.handleBlur}
							disabled
							hint="O administrador gerencia o nome de acesso."
							error={fieldError(field.state.meta.errors)}
						/>
					)}
				</form.Field>
			</div>
			<div className="border-t border-(--edge)/70 pt-5 [&_section>div:first-of-type]:rounded-xs">
				<form.Field name="avatarUrl">
					{(field) => (
						<PhotoField
							purpose="profile"
							value={field.state.value}
							onChange={field.handleChange}
							disabled={mutation.isPending}
							onBusyChange={setPhotoBusy}
						/>
					)}
				</form.Field>
			</div>
			<MutationFeedback error={mutation.error} success={mutation.isSuccess} />
			<div className="flex justify-end border-t border-(--edge)/70 pt-4">
				<RpgButton submit disabled={photoBusy} loading={mutation.isPending}>
					Salvar perfil
				</RpgButton>
			</div>
		</RpgForm>
	);
}
