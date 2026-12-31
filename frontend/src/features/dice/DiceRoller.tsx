import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { RpgForm } from "@/components/forms/RpgForm";
import { AnimatedResult } from "@/components/motion/AnimatedPage";
import {
	RpgButton,
	RpgNumber,
	RpgSelect,
} from "@/components/primitives/RpgControls";
import { fieldError } from "@/shared/lib/form-error";
import {
	diceInputSchema,
	diceSides,
	type RollResult,
	rollDice,
} from "@/features/dice/roll";

export function DiceRoller() {
	const [result, setResult] = useState<
		(RollResult & { sequence: number }) | null
	>(null);
	const form = useForm({
		defaultValues: { sides: 20, quantity: 1, modifier: 0 },
		validators: { onSubmit: diceInputSchema },
		onSubmit: ({ value }) => {
			const roll = rollDice(value);
			setResult((previous) => ({
				...roll,
				sequence: (previous?.sequence ?? 0) + 1,
			}));
		},
	});
	return (
		<section
			aria-label="Rolagem de dados"
			className="@container min-w-0 border-y-2 border-(--edge) bg-(--surface)/80"
		>
			<div className="border-b border-(--edge) px-3 py-3 sm:px-5">
				<h3 className="font-serif text-2xl font-semibold">Rolagem de dados</h3>
			</div>
			<div className="grid gap-0 @min-[37rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
				<div className="min-w-0 px-3 py-4 sm:px-5 @min-[37rem]:border-r @min-[37rem]:border-(--edge)">
					<RpgForm onSubmit={() => form.handleSubmit()}>
						<div className="grid gap-3 @min-[22rem]:grid-cols-2">
							<div className="@min-[22rem]:col-span-2">
								<form.Field name="sides">
									{(field) => (
										<RpgSelect
											label="Dado"
											value={String(field.state.value)}
											onChange={(value) => field.handleChange(Number(value))}
											options={diceSides.map((sides) => ({
												value: String(sides),
												label: `D${sides}`,
											}))}
										/>
									)}
								</form.Field>
							</div>
							<form.Field name="quantity">
								{(field) => (
									<RpgNumber
										label="Quantidade"
										value={field.state.value}
										onChange={field.handleChange}
										min={1}
										max={100}
									/>
								)}
							</form.Field>
							<form.Field name="modifier">
								{(field) => (
									<RpgNumber
										label="Modificador"
										value={field.state.value}
										onChange={field.handleChange}
										min={-999}
										max={999}
									/>
								)}
							</form.Field>
						</div>
						<form.Subscribe selector={(state) => state.errors}>
							{(errors) =>
								errors.length > 0 ? (
									<p
										role="alert"
										className="border-y border-(--danger) py-2 text-sm text-(--danger)"
									>
										{fieldError(errors) ||
											"Confira a quantidade e o modificador."}
									</p>
								) : null
							}
						</form.Subscribe>
						<RpgButton submit>Rolar dados</RpgButton>
					</RpgForm>
				</div>
				<section
					aria-label="Resultado da rolagem"
					aria-live="polite"
					aria-atomic="true"
					className="min-w-0 border-t border-(--edge) bg-(--canvas)/45 px-4 py-4 sm:px-5 @min-[37rem]:border-t-0"
				>
					<h4 className="font-serif text-xl font-semibold">Resultado</h4>
					{result ? (
						<AnimatedResult resultKey={result.sequence}>
							<div className="mt-3 border-y border-(--edge) py-3">
								<p className="font-mono text-sm text-(--accent)">
									{result.expression}
								</p>
								<p className="mt-2 font-serif text-5xl leading-none tabular-nums">
									<span className="mr-3 font-mono text-xs uppercase text-(--muted)">
										Total
									</span>
									{result.total}
								</p>
							</div>
							<p className="mt-3 font-mono text-xs uppercase tracking-wide text-(--muted)">
								Resultados individuais
							</p>
							<div className="mt-2 [@media(min-width:1024px)_and_(min-height:700px)]:max-h-[30dvh] [@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto">
								<p className="font-mono text-sm leading-6 wrap-anywhere">
									{result.individual.join(", ")}
								</p>
							</div>
						</AnimatedResult>
					) : (
						<div className="mt-3 grid min-h-28 content-center justify-items-center border border-dashed border-(--edge) px-3 py-5 text-center">
							<p className="font-serif text-lg text-(--muted)">
								Aguardando rolagem
							</p>
							<p className="mt-1 text-xs text-(--muted)">
								Escolha o dado e role para consultar o resultado.
							</p>
						</div>
					)}
				</section>
			</div>
		</section>
	);
}
