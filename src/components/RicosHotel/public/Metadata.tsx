import { useEffect } from 'react'

interface MetadataProps {
  title: string
  description: string
  roomName?: string
  image?: string
}

export default function Metadata({ title, description, roomName, image }: MetadataProps) {
  useEffect(() => {
    document.title = `${title} | Rico's Hotel`
    const descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]')
      ?? document.head.appendChild(document.createElement('meta'))
    descriptionTag.setAttribute('name', 'description')
    descriptionTag.setAttribute('content', description)

    const existing = document.getElementById('hotel-jsonld')
    const jsonLd = existing ?? document.createElement('script')
    jsonLd.id = 'hotel-jsonld'
    jsonLd.setAttribute('type', 'application/ld+json')
    jsonLd.textContent = JSON.stringify(roomName
      ? {
          '@context': 'https://schema.org',
          '@type': 'HotelRoom',
          name: roomName,
          description,
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'Hotel',
          name: "Rico's Hotel",
          description,
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'Cebu',
            addressCountry: 'PH',
          },
        })
    if (!existing) document.head.appendChild(jsonLd)

    if (image) {
      const ogImage = document.querySelector<HTMLMetaElement>('meta[property="og:image"]')
        ?? document.head.appendChild(document.createElement('meta'))
      ogImage.setAttribute('property', 'og:image')
      ogImage.setAttribute('content', image)
    }

    return () => {
      jsonLd.remove()
    }
  }, [description, image, roomName, title])

  return null
}
