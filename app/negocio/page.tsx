import { Shell, PageTitle } from "@/components/ui";
import { BusinessForm, ProductForm, DeleteProductButton } from "@/components/forms";
import { getBusiness, getProducts } from "@/lib/data";
import { brl } from "@/lib/types";


export default async function NegocioPage() {
  const business = await getBusiness();
  const products = business ? await getProducts(business.id) : [];
  return (
    <Shell>
      <PageTitle titulo="Meu negócio" desc="Cadastre o que você vende para o radar procurar o comprador certo. Tudo salvo no banco, só você enxerga." />
      <BusinessForm business={business} />
      <h2 className="mb-3 mt-8 text-lg font-bold text-white">Produtos e serviços</h2>
      {business ? (
        <>
          {products.length > 0 && (
            <section className="card mb-4 p-5">
              <ul className="divide-y divide-cyan-400/10">
                {products.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-semibold text-white">{p.name}</p>
                      {p.description && <p className="text-xs text-cyan-100/60">{p.description}</p>}
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-mono font-bold text-cyan-200">
                        {p.price_cents > 0 ? `a partir de ${brl(p.price_cents)}` : "preço a combinar"}
                      </span>
                      <DeleteProductButton product={p} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ProductForm />
        </>
      ) : (
        <p className="text-sm text-cyan-100/70">Salve o negócio primeiro para adicionar produtos e serviços.</p>
      )}
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
