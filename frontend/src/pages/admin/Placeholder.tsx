interface Props {
  title: string
}

export function AdminPlaceholder({ title }: Props) {
  return (
    <div>
      <div className="mb-6">
        <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#2c2723]">{title}</h1>
        <p className="text-sm text-[#92877c] mt-1">Page en cours de développement.</p>
      </div>
      <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl p-10 text-center text-sm text-[#9a9085]">
        🚧 Cette section arrive à l'étape suivante.
      </div>
    </div>
  )
}