import { ArchiveImage } from "@/components/media/ArchiveImage";
import {
	PiArrowLeftThin,
	PiCheckCircleThin,
	PiCircleDashedThin,
} from "react-icons/pi";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { Campaign } from "@/shared/contracts/campaign";
import { archiveArt } from "@/shared/lib/system-art";

export function CampaignStatus({ status }: { status: Campaign["status"] }) {
	const active = status === "active";
	const Icon = active ? PiCircleDashedThin : PiCheckCircleThin;
	return (
		<span className="inline-flex min-w-0 items-center gap-1.5 border border-(--edge)/70 bg-(--surface-raised) px-2 py-0.5 font-serif text-base italic text-(--ink)">
			<Icon aria-hidden="true" className="size-5 shrink-0 text-(--muted)" />
			{active ? "Em andamento" : "Arquivada"}
		</span>
	);
}

export function CampaignMasthead({
	title,
	description,
	children,
}: {
	title: string;
	description: string;
	children?: ReactNode;
}) {
	return (
		<header className="relative isolate overflow-hidden border-b-2 border-(--edge) py-3 sm:py-4">
			<ArchiveImage
				src="/textures/nexus-archive-header.webp"
				onError={(event) => {
					if (!event.currentTarget.src.endsWith(archiveArt.home))
						event.currentTarget.src = archiveArt.home;
				}}
				alt=""
				aria-hidden="true"
				className="absolute inset-y-0 right-0 -z-20 h-full w-3/5 object-cover object-[right_35%] opacity-95"
			/>
			<span
				aria-hidden="true"
				className="absolute inset-0 -z-10 bg-linear-to-r from-(--canvas) from-35% via-(--canvas)/75 via-55% to-transparent"
			/>
			<div className="min-w-0">
				{children}
				<h1 className="font-serif text-4xl font-semibold leading-none tracking-tight md:text-[3.75rem]">
					{title}
				</h1>
				<p className="mt-1 max-w-[56ch] font-serif text-xl leading-tight italic text-(--ink)">
					{description}
				</p>
			</div>
		</header>
	);
}

export function CampaignBackLink() {
	return (
		<Link
			to="/campaigns"
			className="inline-flex min-h-11 items-center gap-2 font-serif text-lg text-(--muted) hover:text-(--accent) focus-visible:outline-2"
		>
			<PiArrowLeftThin aria-hidden="true" className="size-5" />
			Todas as campanhas
		</Link>
	);
}
