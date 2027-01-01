import { RpgTermHelp } from "@/components/primitives/RpgTermHelp";
import {
	initialAttributeHelp,
	remainingAttributePoints,
} from "@/features/characters/creation/attribute-budget";
import { useState } from "react";
import {
	RpgInput,
	RpgNumber,
	RpgSelect,
} from "@/components/primitives/RpgControls";
import { OrdemAttributeDiagram } from "@/features/characters/ordem/OrdemAttributeDiagram";
import { attributeFields } from "@/features/characters/ordem/fields";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import type {
	CreationContext,
	Selections,
} from "@/features/characters/creation/model";

const descriptions = {
	agility: "Coordenação, reflexos e precisão.",
	strength: "Potência física e esforço muscular.",
	intellect: "Raciocínio, memória e investigação.",
	presence: "Influência, percepção e força de vontade.",
	vigor: "Resistência física e vitalidade.",
};
type Props = {
	data: OrdemData;
	onChange: (data: OrdemData) => void;
	options: CreationContext["options"];
	skills: Selections["skills"];
	onSkills: (value: Selections["skills"]) => void;
	skip: () => void;
	open: boolean;
};
function Skills({
	skills,
	options,
	onSkills,
}: Pick<Props, "skills" | "options" | "onSkills">) {
	const [search, setSearch] = useState("");
	const available = options.skills.filter((s) =>
		s.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
	);
	return (
		<div className="space-y-4">
			<RpgInput label="Buscar perícia" value={search} onChange={setSearch} />
			{!available.length && <p>Nenhuma perícia encontrada.</p>}
			{available.map(({ id, name, baseAttributeId }) => {
				const selected =
					skills.find((s) => s.id === id) ??
					(baseAttributeId
						? {
								id,
								attributeId: baseAttributeId,
								trainingLevelId: null,
								otherBonus: 0,
							}
						: undefined);
				const others = skills.filter((s) => s.id !== id);
				const change = (patch: Partial<Selections["skills"][number]>) => {
					const attributeId = patch.attributeId ?? selected?.attributeId;
					if (attributeId)
						onSkills([
							...others,
							{
								id,
								attributeId,
								trainingLevelId: null,
								otherBonus: 0,
								...selected,
								...patch,
							},
						]);
				};
				return (
					<fieldset
						key={id}
						className="grid min-w-0 gap-3 border-b border-(--edge) pb-4 @min-[28rem]:grid-cols-2"
					>
						<legend className="mb-2 font-serif text-xl">{name}</legend>
						<RpgSelect
							label="Atributo"
							value={selected?.attributeId ?? ""}
							options={[
								{ label: "Escolher", value: "", disabled: true },
								...options.attributes.map((a) => ({
									label: a.name,
									value: a.id,
								})),
							]}
							onChange={(attributeId) => change({ attributeId })}
						/>
						<RpgSelect
							disabled={!selected}
							label="Treinamento"
							value={selected?.trainingLevelId ?? ""}
							options={[
								{ label: "Leigo", value: "" },
								...options.trainingLevels
									.filter((t) => t.bonus > 0)
									.map((t) => ({
										label: `${t.name} (+${t.bonus})`,
										value: t.id,
									})),
							]}
							onChange={(trainingLevelId) =>
								change({ trainingLevelId: trainingLevelId || null })
							}
						/>
						{selected && (
							<>
								<RpgNumber
									label="Outros bônus"
									min={-100}
									max={100}
									value={selected.otherBonus}
									onChange={(otherBonus) => change({ otherBonus })}
								/>
								<button
									type="button"
									className="min-h-11 self-end text-sm underline"
									onClick={() => onSkills(others)}
								>
									Restaurar padrão
								</button>
							</>
						)}
					</fieldset>
				);
			})}
		</div>
	);
}
export function CreationAttributes(props: Props) {
	const { data, onChange, skills, skip, open } = props;
	const remaining = remainingAttributePoints(data.attributes);
	const hasZero = Object.values(data.attributes).includes(0);
	const paired = props.options.origins.some(
		(origin) =>
			origin.id === data.originId &&
			origin.slug === "as09-treinado-pela-hell-hunters",
	);
	const choosePair = (slugs: string[]) => {
		const trained = props.options.trainingLevels.find(
			(level) => level.bonus === 5,
		);
		if (!trained) return;
		const updates = [...skills];
		for (const slug of slugs) {
			const skill = props.options.skills.find((item) => item.slug === slug);
			if (!skill?.baseAttributeId) continue;
			const existing = updates.findIndex((entry) => entry.id === skill.id);
			if (existing >= 0) {
				const bonus =
					props.options.trainingLevels.find(
						(level) => level.id === updates[existing].trainingLevelId,
					)?.bonus ?? 0;
				if (bonus < 5)
					updates[existing] = {
						...updates[existing],
						trainingLevelId: trained.id,
					};
			} else
				updates.push({
					id: skill.id,
					attributeId: skill.baseAttributeId,
					trainingLevelId: trained.id,
					otherBonus: 0,
				});
		}
		props.onSkills(updates);
	};
	return (
		<div className="@container space-y-5">
			<div className="flex items-center justify-between gap-3 border-b border-(--edge) pb-3">
				<p role="status" className="font-semibold">
					Pontos disponíveis {remaining} / {hasZero ? 5 : 4}
				</p>
				<RpgTermHelp
					term="distribuição dos atributos iniciais"
					explanation={initialAttributeHelp}
				/>
			</div>
			<OrdemAttributeDiagram
				minimum={hasZero ? 1 : 0}
				maximum={3}
				increasesDisabled={remaining <= 0}
				value={data.attributes}
				variant="creation"
				onChange={(attributes) => onChange({ ...data, attributes })}
			/>
			<dl className="space-y-1 text-sm leading-6">
				{attributeFields.map((f) => (
					<div key={f.key}>
						<dt className="inline font-semibold">{f.label} </dt>
						<dd className="inline text-(--muted)">{descriptions[f.key]}</dd>
					</div>
				))}
			</dl>
			<div className="border-t border-(--edge)">
				<button
					type="button"
					onClick={skip}
					className="float-right min-h-14 text-sm text-(--accent) underline underline-offset-4"
				>
					Fazer depois
				</button>
				<details open={open} id="creation-skills">
					<summary className="min-h-14 cursor-pointer py-3 font-serif text-2xl">
						Perícias ({skills.length})
					</summary>
					{paired && (
						<div className="my-3 space-y-2 border border-(--edge) bg-(--surface) p-3">
							<p className="font-semibold">
								Treinado pela Hell Hunters · escolha um par completo
							</p>
							<p className="text-sm text-(--muted)">
								A origem concede um destes pares. As outras perícias treinadas
								por classe continuam disponíveis.
							</p>
							<div className="flex flex-wrap gap-2">
								<button
									type="button"
									className="border border-(--accent) px-3 py-2"
									onClick={() => choosePair(["luta", "fortitude"])}
								>
									Luta + Fortitude
								</button>
								<button
									type="button"
									className="border border-(--accent) px-3 py-2"
									onClick={() => choosePair(["pontaria", "reflexos"])}
								>
									Pontaria + Reflexos
								</button>
							</div>
						</div>
					)}
					<Skills {...props} />
				</details>
			</div>
		</div>
	);
}
