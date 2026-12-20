interface Props {
  title: string
}

export function SellerPlaceholder({ title }: Props) {
  return (
    <div>
      <div className="mb-6">
        <h1 className="font-serif text-4xl text-[#2c2723]">{title}</h1>
        <p className="text-sm text-[#92877c] mt-1">Page en cours de developpement.</p>
      </div>
      <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl p-10 text-center text-sm text-[#9a9085]">
        Cette section arrive a l'etape suivante.
      </div>
    </div>
  )
}