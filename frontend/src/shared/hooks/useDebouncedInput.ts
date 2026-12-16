import { useDebouncer } from "@tanstack/react-pacer";
import { useEffect, useState } from "react";

export function useDebouncedInput(
	value: string,
	onChange: (value: string) => void,
	disabled = false,
): { value: string; onChange: (value: string) => void; clear: () => void } {
	const [draft, setDraft] = useState({ source: value, value });
	const debouncer = useDebouncer(onChange, { wait: 300, enabled: !disabled });

	if (draft.source !== value) setDraft({ source: value, value });

	useEffect(() => {
		debouncer.cancel();
	}, [debouncer, value, disabled]);
	const clear = () => {
		if (disabled) return;
		debouncer.cancel();
		setDraft({ source: value, value: "" });
		onChange("");
	};

	return {
		value: draft.source === value ? draft.value : value,
		onChange: (nextValue: string) => {
			if (nextValue === "") {
				clear();
				return;
			}
			setDraft({ source: value, value: nextValue });
			debouncer.maybeExecute(nextValue);
		},
		clear,
	};
}
