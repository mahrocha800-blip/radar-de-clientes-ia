import Link from "next/link";
import { Shell, PageTitle, ProspectCard, EmptyState } from "@/components/ui";
import { MessageStudio } from "@/components/forms";
import { getProspects } from "@/lib/data";
import { aiConfigured } from "@/lib/search";


export default async function MensagensPage({
  searchParams,
}: {
  searchParams: Promise<{ prospect?: string }>;
}) {
  const { prospect: selectedId } = await searchParams;
  const real = (await getProspects()).filter((p) => !p.is_demo);
  const selected = selectedId ? real.find((p) => p.id === selectedId) : undefined;
  const list = selected ? [selected] : real;

  return (
    <Shell>
      <PageTitle
        titulo="Gerador de mensagens"
        desc={
          aiConfigured()
            ? "Abordagem personalizada com IA a partir dos dados reais da oportunidade. Você revisa, aprova e envia pelo canal do cliente — nada sai sozinho."
            : "Abordagem personalizada a partir dos dados reais da oportunidade e do seu negócio. Você revisa, aprova e envia pelo canal do cliente — nada sai sozinho."
        }
      />
      {selected && (
        <p className="mb-4 text-sm">
          <Link href="/mensagens" className="font-semibold text-cyan-300">← Ver todas as oportunidades</Link>
        </p>
      )}
      {real.length === 0 ? (
        <EmptyState titulo="Nenhuma oportunidade ainda" desc="Rode uma varredura no Radar para gerar mensagens personalizadas para compradores reais." />
      ) : (
        <section className="grid gap-4">
          {list.map((p) => (
            <ProspectCard key={p.id} prospect={p}>
              <MessageStudio prospect={p} />
            </ProspectCard>
          ))}
        </section>
      )}
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
