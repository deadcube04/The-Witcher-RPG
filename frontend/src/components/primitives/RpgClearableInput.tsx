import { Button, Input, type InputRef } from "antd";
import { useRef } from "react";
import { PiMagnifyingGlassThin } from "react-icons/pi";
import { RpgField } from "@/components/primitives/RpgControls";

type Props = {
	label: string;
	value: string;
	onChange: (value: string) => void;
	onClear: () => void;
	disabled?: boolean;
	appearance?: "paper" | "paper-title";
	type?: "text" | "number" | "datetime-local";
	archiveSearch?: boolean;
	min?: number;
	max?: number;
};

export function RpgClearableInput({
	label,
	value,
	onChange,
	onClear,
	disabled,
	appearance,
	type = "text",
	archiveSearch = false,
	min,
	max,
}: Props) {
	const input = useRef<InputRef>(null);
	const appearanceClasses =
		appearance === "paper-title"
			? "rounded-none! border-x-0! border-t-0! border-b-(--ink)! bg-transparent! font-serif! text-xl! font-bold!"
			: appearance === "paper"
				? "rounded-none!"
				: "rounded-xl!";
	return (
		<RpgField label={label}>
			{(id) => (
				<Input
					ref={input}
					id={id}
					type={type}
					min={min}
					max={max}
					value={value}
					placeholder={archiveSearch ? label : undefined}
					prefix={
						archiveSearch ? (
							<PiMagnifyingGlassThin
								aria-hidden="true"
								className="mr-1 size-5 text-(--muted)"
							/>
						) : undefined
					}
					disabled={disabled}
					onChange={(event) => onChange(event.target.value)}
					suffix={
						<span className="flex size-11 shrink-0 items-center justify-center">
							{value !== "" && !disabled && (
								<Button
									type="text"
									htmlType="button"
									aria-label={`Limpar campo: ${label}`}
									onMouseDown={(event) => event.preventDefault()}
									onClick={() => {
										onClear();
										input.current?.focus();
									}}
									className="size-11! shrink-0! rounded-lg! p-0! text-(--muted)! hover:bg-(--surface-raised)! hover:text-(--ink)! focus-visible:outline-2! focus-visible:outline-offset-[-4px]! focus-visible:outline-(--accent)!"
								>
									<svg
										aria-hidden="true"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.5"
										strokeLinecap="round"
										className="size-4"
									>
										<path d="m6 6 12 12M18 6 6 18" />
									</svg>
								</Button>
							)}
						</span>
					}
					className={`min-h-11! min-w-0! py-0! pr-0! [&_input]:min-w-0! [&_input]:text-base! ${appearanceClasses}`}
				/>
			)}
		</RpgField>
	);
}
