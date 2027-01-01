const commitments = [
  { title: 'Health and Safety', text: 'Plan work from hazard identification outward. Stop-work authority and field verification are practical responsibilities for every role.' },
  { title: 'Quality', text: 'Requirements, inspection points and turnover records are traceable through construction and commissioning.' },
  { title: 'Environment', text: 'Assess local impacts early, manage resources responsibly and document mitigations through the delivery cycle.' },
  { title: 'Information Security', text: 'Limit access to project information, verify handoffs and protect personal and operational data by role.' },
]

export default function Safety() {
  return (
    <section id="safety" className="omorson__band" aria-labelledby="omorson-safety-title">
      <div className="omorson__container">
        <p className="omorson__sectionIndex">04 / Safety and quality</p>
        <h2 id="omorson-safety-title">Controls that travel from office to field</h2>
        <div className="omorson__accordions">
          {commitments.map((item) => (
            <details key={item.title}>
              <summary>{item.title}<span aria-hidden="true">+</span></summary>
              <p>{item.text}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
