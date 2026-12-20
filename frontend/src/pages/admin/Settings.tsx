import { PageHeader } from '../../components/admin/PageHeader'

export function AdminSettings() {
  return (
    <div>
      <PageHeader title="Paramètres" subtitle="Configuration de la plateforme." />
      <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl p-8 text-center text-sm text-[#92877c]">
        <div className="text-4xl mb-3">⚙️</div>
        <p className="font-semibold text-[#433c35] mb-2">Paramètres de la plateforme</p>
        <p>Section à venir : configuration des règles, TVA, expédition, notifications.</p>
        <p className="text-xs mt-4 text-[#a69c91]">
          En attendant : <a href="http://127.0.0.1:8000/admin/" target="_blank" rel="noreferrer" className="text-[#87735c] underline">Django Admin</a>
        </p>
      </div>
    </div>
  )
}