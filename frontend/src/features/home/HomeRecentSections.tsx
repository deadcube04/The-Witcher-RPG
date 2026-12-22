import { can } from "@/shared/api/access";
import { Portrait } from "@/components/media/RpgImage";
import { Link } from "@tanstack/react-router";

type RecentItem = {
	id: string;
	name: string;
	updatedAt: string;
	imageUrl?: string;
	coverImageUrl?: string;
};

const updatedAtFormatter = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit",
	month: "short",
});

function formatUpdatedAt(value: string): string {
	return updatedAtFormatter.format(new Date(value)).replace(" de ", " ");
}

function EmptyRecent({ kind }: { kind: "campaigns" | "characters" }) {
	const isCampaign = kind === "campaigns";
	return (
		<div className="mt-5 border-l border-(--edge) py-3 pl-4 text-sm opacity-70">
			<p>
				{isCampaign ? "Nenhuma campanha criada." : "Nenhum personagem criado."}
			</p>
			{(isCampaign || can("sheets")) && (
				<Link
					to={`/${kind}/new`}
					className="mt-2 inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4"
				>
					{isCampaign ? "Criar campanha" : "Criar personagem"}
				</Link>
			)}
		</div>
	);
}

type RecentProps = { items: readonly RecentItem[] };

function RecentIndex({
	items,
	kind,
}: RecentProps & { kind: "campaigns" | "characters" }) {
	const campaigns = kind === "campaigns";
	return (
		<section className="min-w-0" aria-labelledby={kind}>
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--edge) pb-2">
				<h2 id={kind} className="font-serif text-2xl font-semibold">
					{campaigns ? "Campanhas recentes" : "Personagens"}
				</h2>
				<Link
					to={`/${kind}`}
					className="py-2 text-sm text-(--accent) hover:underline"
				>
					{campaigns ? "Ver campanhas" : "Ver fichas"}
				</Link>
			</div>
			{items.length === 0 ? (
				<EmptyRecent kind={kind} />
			) : (
				<ul className="divide-y divide-(--edge)/60">
					{items.map((item) => {
						const image = item.imageUrl || item.coverImageUrl;
						return (
							<li key={item.id}>
								<Link
									to={`/${kind}/${item.id}`}
									className="flex items-center gap-3 py-3 hover:text-(--accent) focus-visible:outline-2"
								>
									<Portrait
										src={image}
										name={item.name}
										className={
											campaigns
												? "h-10 w-16 rounded-md text-xl"
												: "size-10 rounded-full text-xl"
										}
									/>
									<span className="truncate font-semibold">{item.name}</span>
									<time
										dateTime={item.updatedAt}
										className="ml-auto shrink-0 text-xs text-(--muted) tabular-nums"
									>
										{formatUpdatedAt(item.updatedAt)}
									</time>
								</Link>
							</li>
						);
					})}
				</ul>
			)}
		</section>
	);
}

export function RecentCampaigns(props: RecentProps) {
	return <RecentIndex {...props} kind="campaigns" />;
}

export function RecentCharacters(props: RecentProps) {
	return <RecentIndex {...props} kind="characters" />;
}
