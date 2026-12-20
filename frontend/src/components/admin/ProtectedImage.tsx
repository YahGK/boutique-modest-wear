import { useEffect, useState } from 'react'
import api from '../../lib/api'

interface Props {
  src: string
  alt: string
  className?: string
}

export function ProtectedImage({ src, alt, className }: Props) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let objectUrl: string | null = null
    setUrl(null)
    setError(false)
    api
      .get(src, { responseType: 'blob' })
      .then((res) => {
        objectUrl = URL.createObjectURL(res.data)
        setUrl(objectUrl)
      })
      .catch(() => setError(true))
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src])

  if (error) {
    return (
      <div
        className={`${className ?? ''} bg-[#f8efed] text-[#a46a62] grid place-items-center text-xs`}
      >
        Image indisponible
      </div>
    )
  }
  if (!url) {
    return (
      <div
        className={`${className ?? ''} bg-[#f5f0e8] text-[#a69c91] grid place-items-center text-xs`}
      >
        Chargement…
      </div>
    )
  }
  return <img src={url} alt={alt} className={className} />
}