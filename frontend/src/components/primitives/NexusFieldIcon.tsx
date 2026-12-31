import type { SVGProps } from "react";

type IconName =
	| "inicio"
	| "campanhas"
	| "fichas"
	| "enciclopedia"
	| "bestiario"
	| "configuracoes"
	| "poderes"
	| "ataques"
	| "rituais"
	| "dados";
type IconProps = Pick<SVGProps<SVGSVGElement>, "className" | "aria-hidden"> & {
	size?: number | string;
};

export function NexusFieldIcon({
	name,
	size = "1em",
	className,
}: IconProps & { name: IconName }) {
	return (
		<svg
			viewBox="0 0 48 48"
			width={size}
			height={size}
			aria-hidden="true"
			focusable="false"
			className={`inline-block shrink-0 [--nexus-icon-accent:var(--accent,currentColor)] [[aria-current=page]_&]:[--nexus-icon-accent:currentColor] [.ant-tabs-tab-active_&]:[--nexus-icon-accent:currentColor] ${className ?? ""}`}
		>
			<use href={`${import.meta.env.BASE_URL}icons/nexus/${name}.svg#icon`} />
		</svg>
	);
}

export function NexusHomeIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="inicio" />;
}
export function NexusCampaignIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="campanhas" />;
}
export function NexusSheetIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="fichas" />;
}
export function NexusEncyclopediaIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="enciclopedia" />;
}
export function NexusBestiaryIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="bestiario" />;
}
export function NexusSettingsIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="configuracoes" />;
}
export function NexusPowerIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="poderes" />;
}
export function NexusAttackIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="ataques" />;
}
export function NexusRitualIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="rituais" />;
}
export function NexusDiceIcon(props: IconProps) {
	return <NexusFieldIcon {...props} name="dados" />;
}
