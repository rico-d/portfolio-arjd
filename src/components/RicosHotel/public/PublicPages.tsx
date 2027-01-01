import { Link } from 'react-router-dom'
import { HOTEL_CONFIG } from '../config'
import { publicPages } from '../seed'
import EnquiryForms from './EnquiryForms'
import Metadata from './Metadata'
import RoomSearch from './RoomSearch'
import type { HotelPage, PublicPageContent } from '../types'

interface PublicPageProps {
  page: HotelPage
}

export default function PublicPages({ page }: PublicPageProps) {
  if (page === 'rooms') {
    return (
      <>
        <Metadata title="Rooms and Suites" description="Fictional Philippine rooms and suites." />
        <PageHero content={{
          title: 'Rooms and Suites',
          description: 'Fictional Philippine rooms and suites.',
          eyebrow: 'Rest well',
          heading: 'Rooms with coastal calm',
          intro: 'Each room category pairs generous comfort with warm wood, woven textures and Filipino details.',
          sections: [],
          image: 'hero',
        }} />
        <p className="hotel-image-note">Room images are AI-generated concepts; layouts and furnishings are illustrative.</p>
        <RoomSearch />
      </>
    )
  }

  const content = publicPages[page]
  if (!content) return <NotFoundPage />
  const image = content.image ? HOTEL_CONFIG.images[content.image] : HOTEL_CONFIG.images.hero

  if (page === 'contact' || page === 'meetings') {
    return (
      <>
        <Metadata title={content.title} description={content.description} image={image.src} />
        <PageHero content={content} />
        <section className="hotel-content-grid">
          <div className="hotel-section-list">
            {content.sections.map((section) => (
              <article key={section.title}>
                <h2>{section.title}</h2>
                <p>{section.text}</p>
              </article>
            ))}
          </div>
          <EnquiryForms mode={page === 'meetings' ? 'event' : 'contact'} />
        </section>
      </>
    )
  }

  if (page === 'location') {
    return (
      <>
        <Metadata title={content.title} description={content.description} image={image.src} />
        <PageHero content={content} />
        <section className="hotel-location-grid">
          <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" />
          <div className="hotel-section-list">
            {content.sections.map((section) => (
              <article key={section.title}>
                <h2>{section.title}</h2>
                <p>{section.text}</p>
              </article>
            ))}
            <a className="hotel-button hotel-button--outline" href="tel:+630000000000">Placeholder phone</a>
          </div>
        </section>
      </>
    )
  }

  return (
    <>
      <Metadata title={content.title} description={content.description} image={image.src} />
      <PageHero content={content} />
      {page === 'gallery' && (
        <section className="hotel-gallery" aria-label="Hotel gallery">
          {(['facade', 'lobby', 'pool', 'hero', 'deluxe', 'family', 'suite', 'dining', 'events'] as const).map((key) => {
            const galleryImage = HOTEL_CONFIG.images[key]
            return (
              <figure key={key}>
                <img
                  src={galleryImage.src}
                  alt={galleryImage.alt}
                  width={galleryImage.width}
                  height={galleryImage.height}
                  loading="lazy"
                />
                <figcaption>{key === 'dining' || key === 'events' ? 'Illustration' : 'AI-generated concept'}</figcaption>
              </figure>
            )
          })}
        </section>
      )}
      <section className="hotel-section-grid" aria-label={`${content.title} details`}>
        {content.sections.map((section) => (
          <article key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.text}</p>
          </article>
        ))}
      </section>
    </>
  )
}

function PageHero({ content }: { content: PublicPageContent }) {
  const image = content.image ? HOTEL_CONFIG.images[content.image] : HOTEL_CONFIG.images.hero
  return (
    <section className="hotel-hero">
      <div className="hotel-hero__copy">
        <p className="hotel-kicker">{content.eyebrow}</p>
        <h1>{content.heading}</h1>
        <p>{content.intro}</p>
        {content.title === 'A warm welcome' && (
          <Link className="hotel-button" to="/ricos-hotel/rooms">Explore rooms</Link>
        )}
      </div>
      <img
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        fetchPriority={content.image === 'hero' ? 'high' : 'auto'}
      />
    </section>
  )
}

export function NotFoundPage() {
  return (
    <section className="hotel-page hotel-page--empty">
      <Metadata title="Page not found" description="The requested Rico's Hotel page could not be found." />
      <p className="hotel-kicker">404</p>
      <h1>We could not find that page</h1>
      <Link className="hotel-button" to="/ricos-hotel">Return home</Link>
    </section>
  )
}
