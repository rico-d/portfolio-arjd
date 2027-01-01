import { services } from './data'

export default function Services() {
  return (
    <section id="services" className="omorson__section" aria-labelledby="omorson-services-title">
      <div className="omorson__container">
        <p className="omorson__sectionIndex">02 / Services</p>
        <h2 id="omorson-services-title">One lifecycle. Four connected practices.</h2>
        <div className="omorson__serviceRows">
          {services.map((service, index) => (
            <article className="omorson__serviceRow" key={service.name}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{service.name}</h3>
              <p>{service.text}</p>
            </article>
          ))}
        </div>
        <figure className="omorson__serviceImage">
          <img
            src="/omorson/images/site-work.png"
            alt="Worker finishing a wall inside an industrial construction site"
            width="720"
            height="1080"
            loading="lazy"
          />
          <figcaption>Representative field execution and quality work</figcaption>
        </figure>
      </div>
    </section>
  )
}
