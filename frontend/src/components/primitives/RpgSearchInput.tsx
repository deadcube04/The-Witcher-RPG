import type { ComponentProps } from "react";
import type {
	RpgInput,
	RpgTextNumber,
} from "@/components/primitives/RpgControls";
import { RpgClearableInput } from "@/components/primitives/RpgClearableInput";
import { useDebouncedInput } from "@/shared/hooks/useDebouncedInput";

type SearchInputProps = Pick<
	ComponentProps<typeof RpgInput>,
	"label" | "value" | "onChange" | "disabled" | "appearance"
> & { archiveSearch?: boolean };

export function RpgSearchInput({
	value,
	onChange,
	disabled,
	...props
}: SearchInputProps) {
	const { clear, ...input } = useDebouncedInput(value, onChange, disabled);
	return (
		<RpgClearableInput
			{...props}
			{...input}
			onClear={clear}
			disabled={disabled}
		/>
	);
}

export function RpgSearchRangeInput({
	value,
	onChange,
	...props
}: ComponentProps<typeof RpgTextNumber>) {
	const { clear, ...input } = useDebouncedInput(value, onChange);
	return (
		<RpgClearableInput {...props} {...input} type="number" onClear={clear} />
	);
}
