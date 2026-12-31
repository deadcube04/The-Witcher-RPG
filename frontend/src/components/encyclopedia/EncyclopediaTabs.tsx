import { Button } from "antd";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
	categories as catalog,
	categoryLabels,
	type EncyclopediaCategory,
} from "@/shared/contracts/encyclopedia";
const categories: readonly EncyclopediaCategory[] = catalog.filter(
	(item) => item !== "classes" && item !== "trails",
);
export function EncyclopediaTabs({
	active,
	onChange,
}: {
	active: EncyclopediaCategory;
	onChange: (category: EncyclopediaCategory) => void;
}) {
	const [focused, setFocused] = useState({ category: active, context: active });
	const tabs = useRef(new Map<EncyclopediaCategory, HTMLElement>());
	useEffect(() => {
		tabs.current
			.get(active)
			?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, [active]);
	const onKey = (
		event: KeyboardEvent<HTMLElement>,
		category: EncyclopediaCategory,
	) => {
		const index = categories.indexOf(category);
		const next =
			event.key === "ArrowRight"
				? (index + 1) % categories.length
				: event.key === "ArrowLeft"
					? (index + categories.length - 1) % categories.length
					: event.key === "Home"
						? 0
						: event.key === "End"
							? categories.length - 1
							: null;
		if (next === null) return;
		event.preventDefault();
		const target = categories[next];
		if (target) {
			setFocused({ category: target, context: active });
			tabs.current.get(target)?.focus();
			tabs.current
				.get(target)
				?.scrollIntoView({ block: "nearest", inline: "nearest" });
		}
	};
	return (
		<div className="min-w-0">
			<div
				role="tablist"
				aria-label="Categorias da enciclopédia"
				className="flex flex-wrap justify-start @min-[70rem]:justify-between gap-x-1 border-b-2 border-(--edge)"
			>
				{categories.map((category) => (
					<Button
						key={category}
						ref={(node) => {
							if (node) tabs.current.set(category, node);
							else tabs.current.delete(category);
						}}
						id={`encyclopedia-tab-${category}`}
						htmlType="button"
						type="text"
						role="tab"
						aria-selected={active === category}
						aria-controls="encyclopedia-results"
						tabIndex={
							(focused.context === active ? focused.category : active) ===
							category
								? 0
								: -1
						}
						onFocus={() => setFocused({ category, context: active })}
						onKeyDown={(event) => onKey(event, category)}
						onClick={() => onChange(category)}
						className={`min-h-11! h-auto! max-w-full! rounded-none! border-0! border-b-[3px]! px-3! py-1.5! whitespace-normal! font-serif! text-lg! font-semibold! focus-visible:outline-2! focus-visible:outline-offset-2! focus-visible:outline-(--accent)! ${active === category ? "border-(--accent)! bg-transparent! text-(--ink)!" : "border-transparent! bg-transparent! text-(--ink)! hover:border-(--edge)! hover:text-(--ink)!"}`}
					>
						{categoryLabels[category]}
					</Button>
				))}
			</div>
		</div>
	);
}
