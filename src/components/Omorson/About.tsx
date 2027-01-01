export default function About() {
  return (
    <section id="about" className="omorson__section" aria-labelledby="omorson-about-title">
      <div className="omorson__container omorson__aboutGrid">
        <div>
          <p className="omorson__sectionIndex">01 / About</p>
          <h2 id="omorson-about-title">Built around clear interfaces</h2>
        </div>
        <div className="omorson__aboutCopy">
          <p>Omorson is a fictional Philippine EPC company focused on disciplined delivery for industrial facilities. Our approach joins engineering decisions to procurement realities and field execution.</p>
          <p>One accountable team follows scope, interfaces and risk across the project lifecycle, with practical reporting for owners and partners.</p>
          <figure className="omorson__worksImage">
            <img
              src="/omorson/industrial-works.svg"
              alt="Illustration of pipe racks, vessels and a construction crane"
              width="900"
              height="600"
              loading="lazy"
            />
            <figcaption>Original concept illustration of sample industrial works</figcaption>
          </figure>
          <div className="omorson__imagePair">
            <figure>
              <img
                src="/omorson/images/pipe-stock.png"
                alt="Bundles of blue industrial pipe prepared for installation"
                width="1024"
                height="1365"
                loading="lazy"
              />
              <figcaption>Material preparation</figcaption>
            </figure>
            <figure>
              <img
                src="/omorson/images/piping-design.png"
                alt="Technical piping drawing beside a three-dimensional installation view"
                width="1475"
                height="826"
                loading="lazy"
              />
              <figcaption>Engineering to 3D coordination</figcaption>
            </figure>
          </div>
          <div className="omorson__figures" aria-label="Fictional sample figures">
            <div><strong>18</strong><span>sample projects</span></div>
            <div><strong>6</strong><span>delivery disciplines</span></div>
            <div><strong>12</strong><span>years of experience</span></div>
          </div>
          <p className="omorson__sampleNote">Figures above are sample data.</p>
        </div>
      </div>
    </section>
  )
}
