import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import {
	MutationFeedback,
	RpgErrorState,
	RpgSkeleton,
} from "@/components/feedback/RemoteState";
import type { CharacterOptions } from "@/shared/contracts/character-options";
import { RpgForm } from "@/components/forms/RpgForm";
import {
	RpgButton,
	RpgInput,
	RpgNumber,
	RpgSelect,
} from "@/components/primitives/RpgControls";
import { queries } from "@/shared/api/queries";
import {
	type OrdemAttackInput,
	ordemAttackInputSchema,
} from "@/shared/contracts/ordem-attack";
import { fieldError } from "@/shared/lib/form-error";
import { WeaponFormErrors } from "@/features/characters/ordem/content/WeaponFormErrors";

type AttackFormProps = {
	describeTest: (id: string) => string | null;
	initial: OrdemAttackInput;
	pending: boolean;
	error: Error | null;
	onSave: (input: OrdemAttackInput) => Promise<void>;
	submitLabel?: string;
};

export function AttackForm(props: AttackFormProps) {
	const options = useQuery(queries.characterOptions);
	if (options.isPending) return <RpgSkeleton />;
	if (options.isError)
		return (
			<RpgErrorState
				error={options.error}
				retry={() => void options.refetch()}
			/>
		);
	const skills = options.data.skills;
	const skill =
		skills.find((entry) => entry.id === props.initial.skillId) ??
		skills.find((entry) => entry.name === props.initial.skillName) ??
		skills.find((entry) => entry.slug === "luta");
	return (
		<AttackFields
			{...props}
			skills={skills}
			initial={{
				...props.initial,
				skillId: skill?.id ?? null,
				skillName: skill?.name ?? "",
			}}
		/>
	);
}

function AttackFields({
	describeTest,
	initial,
	pending,
	error,
	onSave,
	skills,
	submitLabel = "Salvar homebrew",
}: AttackFormProps & { skills: CharacterOptions["skills"] }) {
	const form = useForm({
		defaultValues: initial,
		validators: { onSubmit: ordemAttackInputSchema },
		onSubmit: ({ value }) => onSave(value),
	});
	return (
		<RpgForm onSubmit={() => form.handleSubmit()}>
			<div className="@container">
				<div className="grid gap-4 border-b border-(--edge) pb-4 @min-[28rem]:grid-cols-2">
					<form.Field name="name">
						{(field) => (
							<RpgInput
								label="Nome"
								value={field.state.value}
								onChange={field.handleChange}
								disabled={pending}
								error={fieldError(field.state.meta.errors)}
							/>
						)}
					</form.Field>
					<form.Field name="skillId">
						{(field) => (
							<div className="space-y-1">
								<RpgSelect
									label="Teste (perícia)"
									value={field.state.value ?? ""}
									onChange={(skillId) => {
										const skill = skills.find((entry) => entry.id === skillId);
										if (!skill) return;
										field.handleChange(skill.id);
										form.setFieldValue("skillName", skill.name);
									}}
									options={skills.map((entry) => ({
										value: entry.id,
										label: entry.name,
									}))}
									disabled={pending}
								/>
								<p
									aria-live="polite"
									className="min-h-5 font-mono text-sm text-(--accent)"
								>
									{describeTest(field.state.value ?? "")}
								</p>
							</div>
						)}
					</form.Field>
					<form.Field name="damageExpression">
						{(field) => (
							<RpgInput
								label="Dano"
								error={fieldError(field.state.meta.errors)}
								value={field.state.value}
								onChange={field.handleChange}
								disabled={pending}
								hint="Formato: XdY, com bônus opcional."
							/>
						)}
					</form.Field>
					<form.Field name="damageType">
						{(field) => (
							<RpgInput
								label="Tipo de dano"
								value={field.state.value}
								onChange={field.handleChange}
								disabled={pending}
							/>
						)}
					</form.Field>
					<form.Field name="rangeText">
						{(field) => (
							<RpgInput
								label="Alcance"
								value={field.state.value}
								onChange={field.handleChange}
								disabled={pending}
							/>
						)}
					</form.Field>
					<form.Field name="criticalThreshold">
						{(field) => (
							<RpgNumber
								label="Margem crítica"
								value={field.state.value}
								onChange={field.handleChange}
								min={2}
								max={20}
								disabled={pending}
							/>
						)}
					</form.Field>
					<form.Field name="criticalMultiplier">
						{(field) => (
							<RpgNumber
								label="Multiplicador crítico"
								value={field.state.value}
								onChange={field.handleChange}
								min={2}
								max={10}
								disabled={pending}
							/>
						)}
					</form.Field>
				</div>
			</div>
			<form.Field name="description">
				{(field) => (
					<RpgInput
						label="Descrição"
						value={field.state.value}
						onChange={field.handleChange}
						multiline
						disabled={pending}
					/>
				)}
			</form.Field>
			<form.Field name="special">
				{(field) => (
					<RpgInput
						label="Especial"
						value={field.state.value}
						onChange={field.handleChange}
						multiline
						disabled={pending}
					/>
				)}
			</form.Field>
			<form.Subscribe selector={(state) => state.errors}>
				{(errors) => <WeaponFormErrors errors={errors} />}
			</form.Subscribe>
			<MutationFeedback error={error} success={false} />
			<div className="flex justify-end border-t border-(--edge) pt-3">
				<RpgButton submit loading={pending}>
					{submitLabel}
				</RpgButton>
			</div>
		</RpgForm>
	);
}
